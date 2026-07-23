import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['electron/main/**/*.spec.ts'],
    environment: 'node',
    passWithNoTests: true,
  },
});
