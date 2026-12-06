#!/usr/bin/env node
/** Writes artifacts/db-apply.json ONLY after migrations + seed succeeded (called by apply-migrations.*). */
import { mkdir, writeFile } from 'node:fs/promises';

const marker = {
  applied: true,
  appliedAt: new Date().toISOString(),
  catalog: process.argv.includes('--no-catalog') ? false : true,
  commerce: process.argv.includes('--no-commerce') ? false : true,
  inventory: process.argv.includes('--no-inventory') ? false : true,
  identity: process.argv.includes('--no-identity') ? false : true,
  note: 'Written after successful `dotnet ef database update` (order Catalog→Commerce→Inventory→Identity) + runtime seed.',
};

await mkdir('artifacts', { recursive: true });
await writeFile('artifacts/db-apply.json', `${JSON.stringify(marker, null, 2)}\n`, 'utf8');
console.log(`db-apply: wrote artifacts/db-apply.json appliedAt=${marker.appliedAt}`);
