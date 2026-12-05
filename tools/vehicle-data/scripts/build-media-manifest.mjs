#!/usr/bin/env node
/**
 * Builds data/media/manifest.json for originals copied into data/media/raw.
 * Honest mappingStatus: this model cannot view images and cannot prove which photo belongs to
 * which car. We preserve originals + checksums; per-car assignment needs human review.
 */
import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const RAW = path.join(ROOT, 'data', 'media', 'raw');
const OUT = path.join(ROOT, 'data', 'media', 'manifest.json');

async function main() {
  await mkdir(RAW, { recursive: true });
  let names;
  try {
    names = (await readdir(RAW)).filter((n) => /\.(jpe?g|png|webp)$/i.test(n)).sort();
  } catch {
    names = [];
  }
  const images = [];
  for (const name of names) {
    const bytes = await readFile(path.join(RAW, name));
    images.push({
      file: `raw/${name}`,
      originalName: name,
      bytes: bytes.length,
      sha256: createHash('sha256').update(bytes).digest('hex'),
      type: 'image',
      source: 'User-supplied originals (car shopping folder); provenance/license NOT verified',
      license: null,
      mappingStatus: 'unmapped',
      carId: null,
      angle: null,
      note: 'Model cannot view images; per-car mapping + quality review required before publishing.',
    });
  }
  await writeFile(OUT, `${JSON.stringify({ generatedAt: new Date().toISOString(), count: images.length, images }, null, 2)}\n`, 'utf8');
  console.log(`media-manifest: ${images.length} originals listed`);
}

main().catch((e) => { console.error(e); process.exit(1); });
