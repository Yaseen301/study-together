import { defineConfig } from 'vite'
export default defineConfig({
  server: {
    proxy: { '/socket.io': { target: 'http://localhost:3001', ws: true } },
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.data/**'] },
  },
  build: {
    chunkSizeWarningLimit: 800,
    rolldownOptions: {
      output: { codeSplitting: { groups: [{ name: 'three', test: /node_modules[\\/]three[\\/]/ }] } },
    },
  },
})
