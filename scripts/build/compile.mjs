import { writeFile } from 'node:fs/promises'
// @ts-expect-error BroJS does not publish types for its compile command.
import { compile } from '@brojs/cli/lib/compile.js'

const { stats } = await compile()
/** @type {import('webpack').Stats} */
const result = stats
const entry = result.compilation.entrypoints.get('index')
if (!entry) throw new Error('BroJS SPA entry is missing')

const files = entry.getFiles()
// BroJS includes async chunks in its manifest. Leave those to Webpack.
await writeFile(
  'dist/spa/assets.json',
  JSON.stringify({
    scripts: files.filter((file) => /\.js(?:\?|$)/.test(file)),
    styles: files.filter((file) => /\.css(?:\?|$)/.test(file)),
  }),
)
