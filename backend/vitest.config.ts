import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
    // Integration tests that need a live database are skipped unless
    // TEST_DATABASE_URL is provided (see src/__tests__/database.test.ts).
    testTimeout: 15000,
  },
});
