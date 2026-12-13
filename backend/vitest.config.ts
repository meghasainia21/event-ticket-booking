import { defineConfig } from 'vitest/config';
import { TEST_DATABASE_URL } from './src/tests/testEnv';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/tests/**/*.test.ts'],
    globalSetup: ['./src/tests/globalSetup.ts'],
    // All suites share one real PostgreSQL database, so run files sequentially.
    fileParallelism: false,
    testTimeout: 30000,
    hookTimeout: 30000,
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: TEST_DATABASE_URL,
      JWT_SECRET: 'test-secret-test-secret-test-secret-1234',
      JWT_EXPIRES_IN: '1h',
      BCRYPT_ROUNDS: '4',
      CORS_ORIGIN: 'http://localhost:5173',
    },
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/tests/**', 'src/server.ts'],
      reporter: ['text', 'text-summary'],
    },
  },
});
