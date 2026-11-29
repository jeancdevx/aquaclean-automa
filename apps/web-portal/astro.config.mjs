import { resolve } from 'node:path'

import node from '@astrojs/node'
import svelte from '@astrojs/svelte'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'astro/config'
import { sveltePhosphorOptimize } from 'phosphor-svelte/vite'

export default defineConfig({
  output: 'server',
  adapter: node({
    mode: 'standalone'
  }),
  integrations: [svelte()],
  vite: {
    plugins: [sveltePhosphorOptimize(), tailwindcss()],
    resolve: {
      alias: {
        '@': resolve('./src')
      }
    }
  }
})
