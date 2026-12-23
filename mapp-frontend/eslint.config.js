// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'dist-android/*', '.expo/*'],
  },
  {
    rules: {
      // Animacije koriste standardni RN obrazac `useRef(new Animated.Value(x)).current`.
      // Ovo pravilo važi samo uz React Compiler, koji ova aplikacija ne koristi.
      'react-hooks/refs': 'off',
    },
  },
]);
