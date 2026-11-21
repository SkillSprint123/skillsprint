const webpack = require('webpack')
const { mkdtemp, writeFile, rm } = require('node:fs/promises')
const { tmpdir } = require('node:os')
const { resolve } = require('node:path')
const { expect, test } = require('@jest/globals')

const FailOnWebpackErrors = require('../../scripts/build/webpack-plugin.cjs')

test('compilation errors return a nonzero exit code even if BroJS reports success', async () => {
  const directory = await mkdtemp(
    resolve(tmpdir(), 'skillsprint-webpack-test-'),
  )
  const previous = process.exitCode
  try {
    await writeFile(
      resolve(directory, 'index.js'),
      'import "./missing-module.js"',
    )
    const compiler = webpack({
      mode: 'production',
      entry: resolve(directory, 'index.js'),
      output: { path: resolve(directory, 'dist') },
      plugins: [new FailOnWebpackErrors()],
    })
    const stats = await new Promise((accept, reject) => {
      compiler.run((error, result) =>
        compiler.close((closeError) => {
          if (error || closeError) reject(error || closeError)
          else accept(result)
        }),
      )
    })
    expect(stats.hasErrors()).toBe(true)
    expect(process.exitCode).toBe(1)
  } finally {
    process.exitCode = previous
    await rm(directory, { recursive: true, force: true })
  }
})
