import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [vue()],
  test: {
    environment: 'node',
    environmentMatchGlobs: [
      ['apps/web/**/*.test.ts', 'happy-dom'],
      ['tests/component/**/*.test.ts', 'happy-dom']
    ],
    include: ['apps/**/*.test.ts', 'packages/**/*.test.ts', 'tests/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary', 'html'],
      include: ['apps/*/src/**/*.{ts,vue}', 'packages/contracts/src/**/*.ts'],
      exclude: ['**/*.d.ts', '**/main.ts', '**/server.ts'],
      thresholds: {
        lines: 80,
        branches: 75,
        functions: 80,
        statements: 80
      }
    }
  }
});

