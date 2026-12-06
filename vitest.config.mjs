import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['server/tests/**/*.test.js'],
    setupFiles: ['server/tests/setup.js'],
    // առաջին գործարկման ժամանակ mongodb-memory-server-ը ներբեռնում է mongod-ը
    hookTimeout: 120000,
    testTimeout: 30000,
  },
});
