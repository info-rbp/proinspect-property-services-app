import { defineConfig } from 'vite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { reactRouter } from '@react-router/dev/vite';
import tailwindcss from '@tailwindcss/vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Non-destructive Vite build configuration targeting Node 22 / Google Cloud Run.
 * Leaves apps/platform/vite.config.ts (Cloudflare preview/dev) untouched.
 */
export default defineConfig({
  plugins: [tailwindcss(), reactRouter()],
  resolve: {
    alias: {
      'cloudflare:workers': path.resolve(__dirname, 'server/cloudflare-workers-shim.ts'),
    },
  },
  ssr: {
    target: 'node',
    noExternal: ['react-router'],
  },
  build: {
    outDir: 'build',
    emptyOutDir: true,
  },
});
