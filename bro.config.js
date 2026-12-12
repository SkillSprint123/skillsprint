const pkg = require('./package.json')
const FailOnWebpackErrors = require('./scripts/build/webpack-plugin.cjs')

const serverApiBaseUrl =
  process.env.SKILLSPRINT_API_MODE === 'stub'
    ? ''
    : process.env.SKILLSPRINT_API_URL?.trim() ||
      (process.env.GO_API_URL ? '/api/go' : '')

module.exports = {
  apiPath: 'server/api',
  htmlTemplatePath: 'scripts/dev/preview.html',
  navigations: {
    'skillsprint.main': '/skillsprint',
  },
  features: {
    skillsprint: {
      'learning-plan': { value: true },
      trainer: { value: true },
      'ai-interview': { value: true },
      progress: { value: true },
    },
  },
  config: {
    'skillsprint.api': serverApiBaseUrl || '/api',
    'skillsprint.server-auth': serverApiBaseUrl ? 'true' : 'false',
    'skillsprint.ai-interview': '',
    'skillsprint.module.learning-plan': process.env.LEARNING_PLAN_URL || '',
    'skillsprint.module.trainer': process.env.TRAINER_URL || '',
    'skillsprint.module.interview': process.env.INTERVIEW_URL || '',
    'skillsprint.module.progress': process.env.PROGRESS_URL || '',
  },
  webpackConfig: {
    plugins: [new FailOnWebpackErrors()],
    module: {
      rules: [
        {
          // BroJS re-exports optional i18next helpers alongside its config API.
          test: /[\\\\/]@brojs[\\\\/]i18nextreactconfig[\\\\/]index\.js$/,
          sideEffects: false,
        },
      ],
    },
    output: {
      filename:
        process.env.BROJS_OUTPUT_FILENAME || '[name].js?[contenthash:8]',
      chunkFilename:
        process.env.BROJS_OUTPUT_CHUNK_FILENAME ||
        '[name].chunk.js?[contenthash:8]',
      publicPath: `/static/${pkg.name}/${process.env.VERSION || pkg.version}/`,
    },
  },
}
