// ESLint 9 (flat config)։ Գործարկում՝ npm run lint / npm run lint:fix
const js = require('@eslint/js');
const globals = require('globals');
const react = require('eslint-plugin-react');
const reactHooks = require('eslint-plugin-react-hooks');

module.exports = [
  { ignores: ['**/node_modules/**', 'client/dist/**'] },

  js.configs.recommended,
  {
    rules: {
      // `const { confirm, ...body } = form`՝ դաշտը միտումնավոր հանում ենք օբյեկտից
      'no-unused-vars': ['error', { ignoreRestSiblings: true }],
    },
  },

  // սերվեր՝ Node.js, CommonJS
  {
    files: ['server/**/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'commonjs',
      globals: globals.node,
    },
  },

  // թեստեր՝ ES modules + vitest-ի globals
  {
    files: ['server/tests/**/*.js'],
    languageOptions: {
      sourceType: 'module',
      globals: { ...globals.node, ...globals.vitest },
    },
  },

  // client՝ browser, ES modules, JSX
  {
    files: ['client/src/**/*.{js,jsx}'],
    plugins: { react, 'react-hooks': reactHooks },
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    // React-ը տեղադրված է client/node_modules-ում, ուստի տարբերակը նշում ենք ձեռքով
    settings: { react: { version: '18.3' } },
    rules: {
      ...react.configs.flat.recommended.rules,
      ...react.configs.flat['jsx-runtime'].rules, // Vite-ի JSX runtime. `import React` պետք չէ
      'react/prop-types': 'off', // նախագիծը PropTypes չի օգտագործում
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
    },
  },

  // կոնֆիգուրացիոն ֆայլեր
  {
    files: ['eslint.config.js'],
    languageOptions: { sourceType: 'commonjs', globals: globals.node },
  },
  {
    files: ['vitest.config.mjs', 'client/vite.config.js'],
    languageOptions: { sourceType: 'module', globals: globals.node },
  },
];
