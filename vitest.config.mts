import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

// configuracion de las pruebas (npm test). el alias '@' replica el de
// tsconfig.json ("@/*": ["./*"]) para que los imports del codigo funcionen igual
export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./', import.meta.url)) },
  },
  test: {
    // las pruebas viven junto al codigo que prueban, en carpetas __tests__
    include: ['**/__tests__/**/*.test.ts'],
    exclude: ['node_modules/**', '.next/**'],
  },
})
