import { expect, test } from '@jest/globals'
import {
  mkdtemp,
  mkdir,
  readFile,
  writeFile,
  rm,
  symlink,
} from 'node:fs/promises'
import { resolve, relative } from 'node:path'
import { spawnSync } from 'node:child_process'

import schemas from '../../config/schemas.js'
import { assemble, checkArtifact } from '../../scripts/release/assemble.mjs'
import {
  projectRoot,
  requireAll,
  within,
} from '../../scripts/release/common.mjs'
import { createSources } from './fixtures.mjs'

test('release configuration requires four entries, a pinned ref, and safe paths', () => {
  const config = createSources()
  expect(schemas.nanoSourcesSchema.safeParse(config).success).toBeTruthy()
  expect(() => requireAll(config)).toThrow(
    /learning-plan.*trainer.*interview.*progress/,
  )
  delete config.nanos.trainer
  expect(schemas.nanoSourcesSchema.safeParse(config).success).toBe(false)
  for (const ref of ['main', 'latest', '--upload-pack=bad']) {
    const changed = createSources()
    changed.nanos.trainer.source = {
      kind: 'git',
      url: 'git@bitbucket.org:team/trainer.git',
      ref,
    }
    expect(schemas.nanoSourcesSchema.safeParse(changed).success).toBe(false)
  }
  for (const output of ['../src', '/etc', 'dist/../../src']) {
    const changed = createSources()
    changed.nanos.trainer.output = output
    expect(schemas.nanoSourcesSchema.safeParse(changed).success).toBe(false)
  }
  expect(() => within('/tmp/a', '../b')).toThrow()
})

test('Git sources and source locks accept SSH and HTTPS without embedded credentials', () => {
  const commit = 'a'.repeat(40)
  for (const url of [
    'git@github.com:SkillSprint123/skillsprint-Interview.git',
    'https://github.com/SkillSprint123/skillsprint-Interview.git',
    'http://github.com/SkillSprint123/skillsprint-Interview.git',
    'https://user:token@github.com/team/interview.git',
    'https://github.com/team/interview.git?token=secret',
    'file:///tmp/interview.git',
    '--upload-pack=bad',
  ]) {
    const config = createSources()
    config.nanos.interview.source = { kind: 'git', url, ref: commit }
    const expected =
      url.startsWith('git@') ||
      url === 'https://github.com/SkillSprint123/skillsprint-Interview.git'
    expect(schemas.nanoSourcesSchema.safeParse(config).success).toBe(expected)
    expect(
      schemas.sourceLockSchema.safeParse({
        interview: { version: '0.1.0', url, ref: commit, commit },
      }).success,
    ).toBe(expected)
  }
})

test('full releases report only missing Git sources and accept fully configured sources', () => {
  const config = createSources()
  config.nanos.interview.source = {
    kind: 'git',
    url: 'git@bitbucket.org:team/interview.git',
    ref: 'refs/tags/v0.1.0',
  }
  expect(() => requireAll(config)).toThrow(
    new Error(
      'A full release requires Git sources: learning-plan, trainer, progress',
    ),
  )
  for (const id of ['learning-plan', 'trainer', 'progress']) {
    config.nanos[id].source = {
      kind: 'git',
      url: `git@bitbucket.org:team/${id}.git`,
      ref: 'a'.repeat(40),
    }
  }
  expect(() =>
    requireAll(schemas.nanoSourcesSchema.parse(config)),
  ).not.toThrow()
})

test('assembly preserves the root, copies chunks, and produces a valid registry', async () => {
  await mkdir(resolve(projectRoot, '.nano-work'), { recursive: true })
  await mkdir(resolve(projectRoot, 'dist'), { recursive: true })
  const source = await mkdtemp(
    resolve(projectRoot, '.nano-work/assembly-test-'),
  )
  const output = await mkdtemp(resolve(projectRoot, 'dist/assembly-test-'))
  try {
    await writeFile(resolve(output, 'index.js'), 'root bundle')
    await writeFile(
      resolve(source, 'index.js'),
      'export const contractVersion = 1',
    )
    await mkdir(resolve(source, 'assets'))
    await writeFile(
      resolve(source, 'assets/chunk.js'),
      'export const answer = 42',
    )
    const config = createSources()
    config.nanos.trainer.source = {
      kind: 'local',
      directory: relative(projectRoot, source),
    }
    config.nanos.trainer.output = '.'
    const registry = await assemble(
      schemas.nanoSourcesSchema.parse(config),
      relative(projectRoot, output),
    )
    expect(await readFile(resolve(output, 'index.js'), 'utf8')).toBe(
      'root bundle',
    )
    expect(registry.nanos.trainer.entry).toBe('./nanos/trainer/0.1.0/index.js')
    expect(
      await readFile(
        resolve(output, 'nanos/trainer/0.1.0/assets/chunk.js'),
        'utf8',
      ),
    ).toBe('export const answer = 42')
    expect(
      JSON.parse(await readFile(resolve(output, 'nanos.json'), 'utf8')),
    ).toStrictEqual(registry)
    await writeFile(resolve(source, '.env.production'), 'secret=example')
    await expect(
      assemble(config, relative(projectRoot, output)),
    ).rejects.toThrow(/Non-publishable/)
    await expect(readFile(resolve(output, 'nanos.json'))).rejects.toThrow(
      /ENOENT/,
    )
    await expect(readFile(resolve(output, 'release.json'))).rejects.toThrow(
      /ENOENT/,
    )
    await rm(resolve(source, '.env.production'))
    await symlink(resolve(source, 'index.js'), resolve(source, 'linked.js'))
    await expect(checkArtifact(source)).rejects.toThrow(/Symbolic link/)
  } finally {
    await rm(source, { recursive: true, force: true })
    await rm(output, { recursive: true, force: true })
  }
})

test('full release mode fails when sources are not configured', async () => {
  await mkdir(resolve(projectRoot, '.nano-work'), { recursive: true })
  const workspace = await mkdtemp(resolve(projectRoot, '.nano-work/full-test-'))
  try {
    const configFile = resolve(workspace, 'sources.json')
    await writeFile(configFile, JSON.stringify(createSources()))
    const result = spawnSync(
      process.execPath,
      ['scripts/release/prepare.mjs', '--require-all', '--config', configFile],
      { cwd: projectRoot, encoding: 'utf8' },
    )
    expect(result.status).toBe(1)
    expect(result.stderr).toMatch(/A full release requires Git sources/)
  } finally {
    await rm(workspace, { recursive: true, force: true })
  }
})

test('root-only mode does not require checkouts of configured Git sources', async () => {
  await mkdir(resolve(projectRoot, '.nano-work'), { recursive: true })
  await mkdir(resolve(projectRoot, 'dist'), { recursive: true })
  const workspace = await mkdtemp(resolve(projectRoot, '.nano-work/root-test-'))
  const output = await mkdtemp(resolve(projectRoot, 'dist/root-test-'))
  try {
    const config = createSources()
    config.nanos.trainer.source = {
      kind: 'git',
      url: 'git@bitbucket.org:team/trainer.git',
      ref: 'a'.repeat(40),
    }
    const configFile = resolve(workspace, 'sources.json')
    await writeFile(configFile, JSON.stringify(config))
    const result = spawnSync(
      process.execPath,
      [
        'scripts/release/assemble.mjs',
        '--root-only',
        '--config',
        configFile,
        '--out',
        relative(projectRoot, output),
      ],
      { cwd: projectRoot, encoding: 'utf8' },
    )
    expect(result.status).toBe(0)
    expect(
      JSON.parse(await readFile(resolve(output, 'nanos.json'), 'utf8')),
    ).toStrictEqual({ schemaVersion: 1, nanos: {} })
    const conflicting = spawnSync(
      process.execPath,
      [
        'scripts/release/assemble.mjs',
        '--root-only',
        '--require-all',
        '--config',
        configFile,
        '--out',
        relative(projectRoot, output),
      ],
      { cwd: projectRoot, encoding: 'utf8' },
    )
    expect(conflicting.status).toBe(1)
    expect(conflicting.stderr).toMatch(/cannot be used together/)
  } finally {
    await rm(workspace, { recursive: true, force: true })
    await rm(output, { recursive: true, force: true })
  }
})
