import { readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { showcase } from './tools/showcase'
import { buildVersion } from './tools/version'

const exportsFromStudio = showcase()

const release: Plugin = {
  name: 'ngputt-distribution',
  apply: 'build',
  generateBundle(_, bundle) {
    const licensed = new Set(['react', 'react-dom', 'scheduler', 'three', 'vite', 'uqr'])
    for (const entry of Object.values(bundle)) {
      if (entry.type !== 'chunk') continue
      for (const module of Object.keys(entry.modules)) {
        const name = module.split('/node_modules/').pop()?.split('/')[0]
        if (module.includes('/node_modules/') && name && !licensed.has(name))
          this.error('Unreviewed bundled package ' + name)
      }
    }
    for (const { file, source } of exportsFromStudio)
      this.emitFile({ type: 'asset', fileName: 'examples/' + file, source })
    for (const file of ['LICENSE', 'THIRD_PARTY_NOTICES.md', 'docs/ngputt.schema.json']) {
      this.emitFile({ type: 'asset', fileName: file.split('/').pop()!, source: readFileSync(file) })
    }
  },
}

export default defineConfig({
  base: process.env.BASE_PATH || '/',
  define: {
    __STUDIO_EXPORTS__: JSON.stringify(exportsFromStudio.map(({ info }) => info)),
    __SOURCE_REF__: JSON.stringify(process.env.GITHUB_SHA?.match(/^[a-f0-9]{40}$/)?.[0] ?? 'main'),
  },
  optimizeDeps: { include: ['uqr'] },
  plugins: [react(), release, buildVersion()],
  server: { watch: { ignored: ['**/.artifacts/**'] } },
  // Preserve entry signatures and upstream licence notices during minification.
  esbuild: { legalComments: 'inline' },
  build: {
    target: 'es2022',
    rollupOptions: {
      input: { welcome: 'index.html', play: 'play/index.html' },
      output: {
        banner: (chunk) =>
          chunk.isEntry ? '/*! NEXTGEN PUTT · Created by Johan Caripson · GPL-3.0-only */' : '',
        manualChunks(id) {
          if (id.includes('/node_modules/uqr/')) return 'qr'
          if (id.includes('/node_modules/three/')) return 'three'
          if (id.includes('/node_modules/')) return 'react'
        },
      },
    },
  },
  worker: { format: 'es' },
})
