import js from '@eslint/js'
import globals from 'globals'
export default [
  { ignores: ['dist/**', 'public/**', 'test-results/**'] },
  {
    files: ['src/**/*.js'],
    languageOptions: { globals: { ...globals.browser, ...globals.worker } },
    rules: {
      ...js.configs.recommended.rules,
      'no-empty': ['error', { allowEmptyCatch: true }],
      'no-control-regex': 'off',
      'no-unused-vars': ['error', { caughtErrors: 'none' }],
    },
  },
]
