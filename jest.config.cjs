const minimumCoverage = {
  statements: 50,
  branches: 50,
  functions: 50,
  lines: 50,
}

/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: 'node',
  testMatch: ['<rootDir>/tests/**/*.test.{ts,tsx,cjs}'],
  transform: {
    '^.+\\.[jt]sx?$': [
      'babel-jest',
      {
        babelrc: false,
        configFile: false,
        presets: [
          ['@babel/preset-env', { targets: { node: 'current' } }],
          '@babel/preset-typescript',
          '@babel/preset-react',
        ],
      },
    ],
  },
  moduleNameMapper: {
    '\\.(svg|png|jpe?g|woff2?)(\\?url)?$': '<rootDir>/tests/fixtures/asset.cjs',
  },
  restoreMocks: true,
  coverageReporters: ['text', 'json-summary', 'html', 'lcov'],
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    'server/**/*.js',
    'packages/*/src/**/*.ts',
    'scripts/**/*.{mjs,cjs}',
    '!**/*.d.ts',
    '!**/types.ts',
  ],
  coverageThreshold: {
    global: minimumCoverage,
    './src/': minimumCoverage,
  },
}
