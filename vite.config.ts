/// <reference types="vitest/config" />
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [svelte()],
  test: {
    // Só os testes deste checkout: as cópias em .claude/worktrees (sessões paralelas) ficam de fora.
    include: ['src/**/*.test.ts', 'ferramentas/**/*.test.ts'],
  },
})
