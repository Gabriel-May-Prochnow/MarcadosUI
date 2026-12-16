// Empacota o código compartilhado dos scripts do backup num arquivo só (npm run pixel:build).
// Tudo vai dentro (zod, age-encryption, código do site), menos os módulos do Node: o Pixel só instala o firebase-admin.
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const aqui = fileURLToPath(new URL('.', import.meta.url))

export default defineConfig({
  root: aqui,
  logLevel: 'warn',
  ssr: { noExternal: true, target: 'node' },
  build: {
    ssr: 'fonte/compartilhado.ts',
    outDir: 'gerado',
    emptyOutDir: true,
    target: 'node22',
    minify: false,
    rollupOptions: { output: { entryFileNames: 'compartilhado.mjs', format: 'es' } },
  },
})
