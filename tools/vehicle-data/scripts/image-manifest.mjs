#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');

/**
 * Builds an accurate image manifest (real UTF-8 filenames, dimensions, SHA-256).
 * The previous manifest showed `?` instead of Persian digits, so it could not be
 * used to map files.
 *
 * Usage: node scripts/image-manifest.mjs <image-dir> [--out data/image-manifest.csv]
 */
async function main() {
  const args = process.argv.slice(2);
  const dir = args.find((arg) => !arg.startsWith('--'));
  if (!dir) {
    console.error('Usage: node scripts/image-manifest.mjs <image-dir> [--out <file>]');
    process.exitCode = 1;
    return;
  }

  const outIndex = args.indexOf('--out');
  const outFile = outIndex >= 0 ? args[outIndex + 1] : path.join(ROOT, 'data', 'image-manifest.csv');

  const entries = (await readdir(path.resolve(dir), { withFileTypes: true }))
    .filter((entry) => entry.isFile() && /\.(jpe?g|png|webp)$/i.test(entry.name))
    .sort((a, b) => a.name.localeCompare(b.name, 'fa'));

  const rows = [];
  for (const entry of entries) {
    const file = path.join(path.resolve(dir), entry.name);
    const buffer = await readFile(file);
    const hash = createHash('sha256').update(buffer).digest('hex').toUpperCase();
    const size = entry.name.toLowerCase().endsWith('.jpg') || entry.name.toLowerCase().endsWith('.jpeg')
      ? readJpegSize(buffer)
      : null;

    rows.push({
      file: entry.name,
      width: size?.width ?? '',
      height: size?.height ?? '',
      kb: Math.round(buffer.length / 1024),
      sha256: hash
    });
  }

  const duplicates = new Map();
  for (const row of rows) {
    duplicates.set(row.sha256, [...(duplicates.get(row.sha256) ?? []), row.file]);
  }
  const duplicateGroups = [...duplicates.values()].filter((files) => files.length > 1);

  const csv = [
    'File,Width,Height,KB,SHA256',
    ...rows.map((row) => `"${row.file}",${row.width},${row.height},${row.kb},"${row.sha256}"`)
  ].join('\n');

  await writeFile(outFile, `\uFEFF${csv}\n`, 'utf8');

  const widths = rows.map((row) => Number(row.width)).filter(Boolean);
  console.log(`Wrote ${rows.length} files to ${path.relative(ROOT, outFile)}`);
  if (widths.length > 0) {
    console.log(`Width range: ${Math.min(...widths)}–${Math.max(...widths)} px`);
  }
  if (duplicateGroups.length > 0) {
    console.warn(`Duplicate images: ${duplicateGroups.length} group(s)`);
    for (const group of duplicateGroups) {
      console.warn(`  ${group.join(' | ')}`);
    }
  }
  const small = rows.filter((row) => Number(row.width) < 1600);
  if (small.length > 0) {
    console.warn(`${small.length} image(s) are narrower than 1600px; not suitable for Hero/Retina.`);
  }
}

/** Minimal JPEG SOFn parser — enough to read width/height without dependencies. */
function readJpegSize(buffer) {
  if (buffer.length < 4 || buffer[0] !== 0xff || buffer[1] !== 0xd8) {
    return null;
  }

  let offset = 2;
  while (offset + 9 < buffer.length) {
    if (buffer[offset] !== 0xff) {
      offset += 1;
      continue;
    }

    const marker = buffer[offset + 1];
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }

    const length = buffer.readUInt16BE(offset + 2);
    const isStartOfFrame = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
    if (isStartOfFrame) {
      return {
        height: buffer.readUInt16BE(offset + 5),
        width: buffer.readUInt16BE(offset + 7)
      };
    }

    offset += 2 + length;
  }

  return null;
}

await main();
