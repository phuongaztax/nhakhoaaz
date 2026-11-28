import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    // Các file e2e dùng chung một database test → chạy tuần tự
    fileParallelism: false,
    testTimeout: 30000,
    hookTimeout: 60000,
  },
});
