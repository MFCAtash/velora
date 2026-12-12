import { createReadStream, existsSync, statSync } from 'node:fs';
import { copyFile, mkdir, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const here = path.dirname(fileURLToPath(import.meta.url));
const mediaRoot = path.resolve(here, '../../../data/media');

const imageExtensions = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif']);

const contentType: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.avif': 'image/avif'
};

/**
 * Serves the VELOXIA media library in dev and copies only image files into
 * `dist/media` on build. Manifests stay out of the bundle: they contain internal
 * mapping notes that are not part of the public asset set.
 */
function mediaPlugin(): Plugin {
  return {
    name: 'velora-media',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const url = request.url ?? '';
        if (!url.startsWith('/media/')) {
          next();
          return;
        }

        const relative = decodeURIComponent(url.slice('/media/'.length).split('?')[0] ?? '');
        const target = path.resolve(mediaRoot, relative);

        if (!target.startsWith(mediaRoot) || !existsSync(target) || !statSync(target).isFile()) {
          response.statusCode = 404;
          response.end('Not found');
          return;
        }

        const extension = path.extname(target).toLowerCase();
        response.setHeader('Content-Type', contentType[extension] ?? 'application/octet-stream');
        response.setHeader('Cache-Control', 'public, max-age=3600');
        createReadStream(target).pipe(response);
      });
    },
    async writeBundle(options) {
      const outDir = options.dir ? path.resolve(options.dir) : path.resolve(here, 'dist');
      const destination = path.join(outDir, 'media');
      await copyImages(mediaRoot, destination);
    }
  };
}

async function copyImages(source: string, destination: string): Promise<void> {
  if (!existsSync(source)) {
    return;
  }

  await mkdir(destination, { recursive: true });
  for (const entry of await readdir(source, { withFileTypes: true })) {
    const from = path.join(source, entry.name);
    const to = path.join(destination, entry.name);

    if (entry.isDirectory()) {
      await copyImages(from, to);
      continue;
    }

    if (imageExtensions.has(path.extname(entry.name).toLowerCase())) {
      await copyFile(from, to);
    }
  }
}

export default defineConfig({
  plugins: [react(), mediaPlugin()],
  server: {
    port: 5173,
    watch: {
      // Build outputs are written while the dev server may be running; watching them
      // can crash the watcher with EBUSY on Windows.
      ignored: ['**/dist/**', '**/dist-server/**']
    },
    proxy: {
      // Used only when MSW is disabled (VITE_ENABLE_MOCKS=false).
      '/api': {
        target: 'http://localhost:5080',
        changeOrigin: true
      }
    }
  },
  preview: {
    port: 4173,
    proxy: {
      '/api': {
        target: 'http://localhost:5080',
        changeOrigin: true
      }
    }
  },
  build: {
    sourcemap: true,
    target: 'es2022'
  }
});
