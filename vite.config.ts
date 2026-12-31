/// <reference types="vitest/config" />
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig, type Plugin } from 'vite'

/** Monta o `sw.js`, que deixa o site abrir sem internet, com a lista dos arquivos desta versão. */
function semInternet(): Plugin {
  return {
    name: 'sem-internet',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, arquivos) {
      // Letras de outros alfabetos e o formato antigo delas não são usados aqui: não vale baixar para todos.
      const lista = Object.keys(arquivos)
        // Os dados 3D, os conversores de mapa e de música e o leitor de PDF só são baixados (e guardados) por quem usa.
        .filter((a) => a.startsWith('assets/') && !/\.woff$|\.map$|-(cyrillic|vietnamese)|\/(palco3d|leve|pdf|trecho|midia)[-.]/.test(a))
        .sort()
        .map((a) => `/${a}`)
      const pagina = readFileSync('index.html', 'utf8')
      const modelo = readFileSync('src/semInternet.sw.js', 'utf8')
      const versao = createHash('sha256').update(lista.join() + pagina + modelo).digest('hex').slice(0, 12)
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: modelo.replace("'__VERSAO__'", JSON.stringify(versao)).replace("['__ARQUIVOS__']", JSON.stringify([...lista, '/favicon.svg'])),
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [svelte(), semInternet()],
  build: {
    rolldownOptions: {
      output: {
        // O que quase nunca muda fica em arquivos próprios: uma versão nova do site não faz baixar tudo de novo.
        codeSplitting: {
          groups: [
            { name: 'conta', test: /node_modules[\\/](@?firebase|re2js)[\\/]/ },
            { name: 'base', test: /node_modules[\\/](svelte|zod|idb|esm-env|clsx)[\\/]/ },
            { name: 'midia', test: /node_modules[\\/]mediabunny[\\/]/ },
            { name: 'simbolos', test: /src[\\/]lib[\\/]simbolos\.ts/ },
          ],
        },
      },
    },
  },
  test: {
    // Só os testes deste checkout: as cópias em .claude/worktrees (sessões paralelas) ficam de fora.
    include: ['src/**/*.test.ts', 'ferramentas/**/*.test.ts'],
  },
})
