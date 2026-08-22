import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [vue()],
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'node',
          environment: 'node',
          include: [
            'apps/api/**/*.test.ts',
            'packages/**/*.test.ts',
            'tests/api/**/*.test.ts',
            'tests/contracts/**/*.test.ts'
          ]
        }
      },
      {
        extends: true,
        test: {
          name: 'web',
          environment: 'happy-dom',
          include: ['apps/web/**/*.test.ts', 'tests/component/**/*.test.ts']
        }
      }
    ],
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
