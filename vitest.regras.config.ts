import { defineConfig } from 'vitest/config'

// Testes das regras de segurança: rodam contra os emuladores do Firebase (npm run test:regras).
export default defineConfig({
  test: {
    include: ['regras/**/*.test.ts'],
    environment: 'node',
    testTimeout: 20_000,
    hookTimeout: 30_000,
    fileParallelism: false,
  },
})
