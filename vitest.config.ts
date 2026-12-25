import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    setupFiles: ['tests/setup.ts'],
    restoreMocks: true,
    clearMocks: true,
    reporters: ['default'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary'],
      reportsDirectory: 'coverage',
      include: ['api/**/*.ts', 'src/lib/cloud.ts', 'src/lib/archive.ts', 'src/lib/researcher.ts'],
      exclude: ['api/_lib/types.ts'],
      thresholds: {
        lines: 88,
        functions: 88,
        branches: 72,
        statements: 85,
      },
    },
  },
});
