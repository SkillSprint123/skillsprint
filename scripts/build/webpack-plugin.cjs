// BroJS 2.0.1 build prints success without checking stats.hasErrors().
class FailOnWebpackErrors {
  /** @param {import('webpack').Compiler} compiler */
  apply(compiler) {
    compiler.hooks.done.tap('FailOnWebpackErrors', (stats) => {
      if (stats.hasErrors()) process.exitCode = 1
    })
  }
}

module.exports = FailOnWebpackErrors
