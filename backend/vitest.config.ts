import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    testTimeout: 20000,
    fileParallelism: false,
    environment: 'node',
    env: { NODE_ENV: 'test', LOG_LEVEL: 'error' },
  },
});
