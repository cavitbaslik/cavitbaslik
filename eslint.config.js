const expo = require('eslint-config-expo/flat');
const prettier = require('eslint-config-prettier/flat');

module.exports = [
  ...expo,
  prettier,
  { ignores: ['node_modules/', 'dist/', '.expo/', 'coverage/', 'supabase/'] },
];
