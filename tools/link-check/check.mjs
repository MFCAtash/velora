#!/usr/bin/env node
/**
 * Local Markdown link checker (§43.7: link-check in CI).
 * Verifies that relative links to local files resolve. Skips http(s), mailto, anchors-only,
 * and links inside code fences. No network. Exit 1 on broken local links.
 */
import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';

const IGNORE = [/^https?:\/\//i, /^mailto:/i, /^tel:/i, /^#/, /^\s*$/];

async function collectMd(dir) {
  const out = [];
  let entries;
  try { entries = await readdir(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of entries) {
    if (e.name === 'node_modules' || e.name === '.git' || e.name === 'obj' || e.name === 'bin' || e.name === 'dist') continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...await collectMd(full));
    else if (e.name.endsWith('.md')) out.push(full);
  }
  return out;
}

function stripCode(text) {
  return text.replace(/```[\s\S]*?```/g, '').replace(/`[^`]*`/g, '');
}

const LINK_RE = /\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;

async function main() {
  const root = path.resolve(process.argv[2] ?? '.');
  const files = await collectMd(root);
  const broken = [];

  for (const file of files) {
    const raw = await readFile(file, 'utf8');
    const text = stripCode(raw);
    let m;
    while ((m = LINK_RE.exec(text)) !== null) {
      let link = m[1].trim();
      if (IGNORE.some((re) => re.test(link))) continue;
      // strip anchor
      const [target, anchor] = link.split('#');
      if (!target) continue; // pure anchor
      const resolved = target.startsWith('/')
        ? path.join(root, target.slice(1))
        : path.resolve(path.dirname(file), decodeURIComponent(target));
      try {
        await stat(resolved);
      } catch {
        broken.push(`${path.relative(root, file)} -> ${m[1]}`);
      }
      void anchor;
    }
  }

  if (broken.length === 0) {
    console.log(`link-check: OK (${files.length} markdown files, no broken local links)`);
    return;
  }
  console.error(`link-check: ${broken.length} broken local link(s):`);
  for (const b of broken) console.error('  x ' + b);
  process.exitCode = 1;
}

await main();
