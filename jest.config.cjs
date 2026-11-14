const transform = (modules) => ({
  '^.+\\.[cm]?[jt]sx?$': [
    'babel-jest',
    {
      babelrc: false,
      configFile: false,
      presets: [
        ['@babel/preset-env', { targets: { node: 'current' }, modules }],
        '@babel/preset-typescript',
        '@babel/preset-react',
      ],
    },
  ],
})

/** @type {import('jest').Config} */
module.exports = {
  coverageProvider: 'babel',
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'json-summary', 'html', 'lcov'],
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    'server/**/*.js',
    'packages/*/src/**/*.ts',
    'config/**/*.js',
    'scripts/**/*.{mjs,cjs}',
    '!**/*.d.ts',
    '!**/types.ts',
  ],
  coverageThreshold: {
    global: { statements: 50, branches: 50, functions: 50, lines: 50 },
    './src/': { statements: 50, branches: 50, functions: 50, lines: 50 },
  },
  projects: [
    {
      displayName: 'unit',
      testEnvironment: 'node',
      testMatch: ['<rootDir>/tests/unit/**/*.test.{ts,tsx}'],
      transform: transform('commonjs'),
      moduleNameMapper: {
        '\\.(svg|png|jpe?g|woff2?)(\\?url)?$':
          '<rootDir>/tests/fixtures/asset.cjs',
      },
      restoreMocks: true,
    },
    {
      displayName: 'release',
      testEnvironment: 'node',
      testMatch: ['<rootDir>/tests/release/*.test.mjs'],
      transform: transform(false),
      restoreMocks: true,
    },
  ],
}
