import { createReadStream, existsSync, statSync } from 'node:fs';
import { copyFile, mkdir, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const here = path.dirname(fileURLToPath(import.meta.url));
const mediaRoot = path.resolve(here, '../../../data/media');

const imageExtensions = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif']);
const sourceExtensions = ['.jpg', '.jpeg', '.png', '.webp', '.avif'];
const optimizedWidths = [320, 640, 1080] as const;
const optimizedImagePattern = /^optimized\/(320|640|1080)\/(.+)\.webp$/;
const WEBP_QUALITY = 78;

const contentType: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.avif': 'image/avif'
};

function resolveInsideMedia(relative: string): string | null {
  const target = path.resolve(mediaRoot, relative);
  if (!target.startsWith(mediaRoot + path.sep)) return null;
  if (!existsSync(target) || !statSync(target).isFile()) return null;
  return target;
}

async function renderOptimized(source: string, width: number): Promise<Buffer> {
  return sharp(source)
    .rotate()
    .resize({ width, withoutEnlargement: true })
    .webp({ quality: WEBP_QUALITY, effort: 4 })
    .toBuffer();
}

async function listImages(dir: string, prefix = ''): Promise<{ from: string; relative: string }[]> {
  const images: { from: string; relative: string }[] = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const from = path.join(dir, entry.name);
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      images.push(...(await listImages(from, relative)));
    } else if (imageExtensions.has(path.extname(entry.name).toLowerCase())) {
      images.push({ from, relative });
    }
  }
  return images;
}

/**
 * Emits original media plus resized WebP variants (`/media/optimized/{width}/{raw|curated}/file.webp`)
 * so the app can ship responsive `srcset` for referenced seed media. Uploaded media keeps its
 * own quarantine/process pipeline (ADR-028); this only derives display variants for static
 * referenced files. Build-time work is cached by the browser via immutable asset paths.
 */
async function emitMedia(outDir: string): Promise<void> {
  if (!existsSync(mediaRoot)) return;

  const images = await listImages(mediaRoot);
  const destination = path.join(outDir, 'media');
  await mkdir(destination, { recursive: true });

  let cursor = 0;
  const worker = async (): Promise<void> => {
    for (;;) {
      const index = cursor;
      cursor += 1;
      const image = images[index];
      if (!image) return;

      const original = path.join(destination, image.relative);
      await mkdir(path.dirname(original), { recursive: true });
      await copyFile(image.from, original);

      const stem = image.relative.replace(/\.[^.]+$/, '');
      await Promise.all(
        optimizedWidths.map(async (width) => {
          const output = path.join(destination, 'optimized', String(width), `${stem}.webp`);
          await mkdir(path.dirname(output), { recursive: true });
          await sharp(image.from)
            .rotate()
            .resize({ width, withoutEnlargement: true })
            .webp({ quality: WEBP_QUALITY, effort: 4 })
            .toFile(output);
        })
      );
    }
  };

  await Promise.all(Array.from({ length: Math.min(4, images.length) }, () => worker()));
}

/**
 * Serves the VELOXIA media library in dev (including on-demand optimized variants) and copies
 * images plus derived variants into `dist/media` on build. Manifests stay out of the bundle:
 * they contain internal mapping notes that are not part of the public asset set.
 */
function mediaPlugin(): Plugin {
  const optimizedCache = new Map<string, Buffer>();
  let isSsrBuild = false;

  return {
    name: 'velora-media',
    configResolved(config) {
      isSsrBuild = Boolean(config.build.ssr);
    },
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const url = request.url ?? '';
        if (!url.startsWith('/media/')) {
          next();
          return;
        }

        const handle = async (): Promise<void> => {
          const relative = decodeURIComponent(url.slice('/media/'.length).split('?')[0] ?? '');

          const optimized = optimizedImagePattern.exec(relative);
          if (optimized) {
            const width = Number(optimized[1]);
            const stem = optimized[2] ?? '';
            let source: string | null = null;
            for (const extension of sourceExtensions) {
              source = resolveInsideMedia(`${stem}${extension}`);
              if (source) break;
            }
            if (!source) {
              response.statusCode = 404;
              response.end('Not found');
              return;
            }

            const key = `${width}:${stem}`;
            let body = optimizedCache.get(key);
            if (!body) {
              body = await renderOptimized(source, width);
              optimizedCache.set(key, body);
            }
            response.statusCode = 200;
            response.setHeader('Content-Type', 'image/webp');
            response.setHeader('Cache-Control', 'public, max-age=3600');
            response.end(body);
            return;
          }

          const target = resolveInsideMedia(relative);
          if (!target) {
            response.statusCode = 404;
            response.end('Not found');
            return;
          }

          const extension = path.extname(target).toLowerCase();
          response.statusCode = 200;
          response.setHeader('Content-Type', contentType[extension] ?? 'application/octet-stream');
          response.setHeader('Cache-Control', 'public, max-age=3600');
          createReadStream(target).pipe(response);
        };

        void handle().catch((error: unknown) => {
          response.statusCode = 500;
          response.end(error instanceof Error ? error.message : 'Media processing failed');
        });
      });
    },
    async writeBundle(options) {
      if (isSsrBuild) return;
      const outDir = options.dir ? path.resolve(options.dir) : path.resolve(here, 'dist');
      await emitMedia(outDir);
    }
  };
}

export default defineConfig({
  plugins: [react(), mediaPlugin()],
  server: {
    port: 5173,
    watch: {
      // Build outputs are written while the dev server may be running; watching them
      // can crash the watcher with EBUSY on Windows.
      ignored: ['**/dist/**', '**/dist-server/**', '**/storybook-static/**', '**/test-results/**', '**/playwright-report/**']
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
    target: 'es2022',
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (
            id.includes('react-router') ||
            id.includes('/react/') ||
            id.includes('/react-dom/') ||
            id.includes('/scheduler/')
          ) {
            return 'vendor-react';
          }
          if (id.includes('qrcode-generator')) return 'vendor-qr';
          return 'vendor';
        }
      }
    }
  }
});
