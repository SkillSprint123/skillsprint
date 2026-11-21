import { execFileSync } from 'node:child_process'
import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const output = fileURLToPath(new URL('../../.artifacts/', import.meta.url))
await mkdir(output, { recursive: true })
execFileSync(
  'npm',
  [
    'pack',
    './packages/contracts',
    '--pack-destination',
    output,
    '--cache',
    `${output}npm-cache`,
  ],
  { cwd: new URL('../../', import.meta.url), stdio: 'inherit' },
)
