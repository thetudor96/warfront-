import { defineConfig } from 'vite';

const server = process.env.WARFRONT_SERVER ?? 'http://localhost:3000';

export default defineConfig({
  server: {
    port: 5173,
    proxy: { '/socket.io': { target: server, ws: true } },
  },
  build: { chunkSizeWarningLimit: 2000 },
});
