export default [
  {
    files: ['js/**/*.js', 'sw.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'script'
    },
    rules: {
      'no-dupe-args': 'error',
      'no-dupe-keys': 'error',
      'no-duplicate-case': 'error',
      'no-ex-assign': 'error',
      'no-func-assign': 'error',
      'no-invalid-regexp': 'error',
      'no-obj-calls': 'error',
      'no-setter-return': 'error',
      'no-unsafe-negation': 'error',
      'use-isnan': 'error',
      'valid-typeof': 'error',
      'no-unreachable': 'warn',
      'no-cond-assign': 'warn'
    }
  },
  {
    // Temporary scoped override until P1 Part 3 replaces stacked Admin monkey-patches with AdminHooks
    files: ['js/6-admin.js'],
    rules: {
      'no-func-assign': 'warn'
    }
  }
];