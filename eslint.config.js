export default [{
  files: ['**/*.js'],
  ignores: ['dist/**', 'node_modules/**'],
  languageOptions: { ecmaVersion: 'latest', sourceType: 'module' },
  rules: {
    'no-dupe-args': 'error',
    'no-duplicate-case': 'error',
    'no-unreachable': 'error',
    'valid-typeof': 'error'
  }
}];
