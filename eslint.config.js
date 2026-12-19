import eslint from '@eslint/js'
import globals from 'globals'

export default [
  { ignores: ['node_modules/**', 'references/**', 'output/**'] },
  eslint.configs.recommended,
  {
    files: ['src/*.js'],
    languageOptions: {
      globals: { ...globals.browser, __ATLAS__: 'readonly', __SPRITES__: 'readonly', __TEST__: 'readonly' },
    },
  },
  {
    files: ['tools/*', 'tests/*'],
    languageOptions: { globals: { ...globals.node, ...globals.browser, testGame: 'readonly' } },
  },
  {
    rules: {
      'no-unused-vars': ['error', { args: 'all', argsIgnorePattern: '^_', caughtErrors: 'none' }],
      'no-constant-binary-expression': 'error',
      'no-duplicate-imports': 'error',
      'no-useless-assignment': 'error',
      'prefer-const': 'error',
    },
  },
]
