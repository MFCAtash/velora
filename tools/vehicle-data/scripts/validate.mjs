#!/usr/bin/env node
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const DATA = path.join(ROOT, 'data');

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

async function main() {
  const schema = JSON.parse(await readFile(path.join(DATA, 'vehicle-intake.schema.json'), 'utf8'));
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  addFormats(ajv);
  const validate = ajv.compile(schema);

  const files = process.argv.slice(2).length > 0
    ? process.argv.slice(2).map((file) => path.resolve(file))
    : await collectJson(path.join(DATA, 'seed'));

  if (files.length === 0) {
    console.error('No intake files found. Pass paths explicitly or add files under data/seed/.');
    process.exitCode = 1;
    return;
  }

  const problems = [];
  const warnings = [];
  let checked = 0;

  for (const file of files) {
    const docs = await loadDocuments(file);
    for (const [index, doc] of docs.entries()) {
      const label = `${path.relative(ROOT, file)}[${index}]`;
      checked += 1;

      if (!validate(doc)) {
        for (const error of validate.errors ?? []) {
          problems.push(`${label} ${error.instancePath || '/'} ${error.message}`);
        }
        continue;
      }

      const vehicle = doc.vehicle;
      checkSemantics(vehicle, label, problems, warnings);
    }
  }

  printSummary({ checked, problems, warnings });
  if (problems.length > 0) {
    process.exitCode = 1;
  }
}

function checkSemantics(vehicle, label, problems, warnings) {
  if (!SLUG.test(vehicle.brand.slug)) {
    problems.push(`${label} brand.slug is not a valid slug: ${vehicle.brand.slug}`);
  }
  if (!SLUG.test(vehicle.model.slug)) {
    problems.push(`${label} model.slug is not a valid slug: ${vehicle.model.slug}`);
  }

  if (vehicle.generation?.year_from && vehicle.model_year < vehicle.generation.year_from) {
    problems.push(`${label} model_year ${vehicle.model_year} precedes generation year_from ${vehicle.generation.year_from}`);
  }

  const market = vehicle.market;
  if (market.base_price != null && market.final_price != null && market.final_price < market.base_price) {
    warnings.push(`${label} final_price is lower than base_price.`);
  }

  if (vehicle.provenance.verification_status === 'Verified' && !vehicle.provenance.verified_at) {
    problems.push(`${label} is Verified but has no verified_at timestamp.`);
  }

  if (vehicle.provenance.verification_status === 'Verified' && market.price_source?.startsWith('SAMPLE')) {
    problems.push(`${label} is Verified but still uses SAMPLE price_source.`);
  }

  for (const [i, media] of (vehicle.media ?? []).entries()) {
    if (!media.license) {
      const sink = vehicle.provenance.verification_status === 'Verified' ? problems : warnings;
      sink.push(`${label} media[${i}] has no license.`);
    }
    if (!media.credit) {
      warnings.push(`${label} media[${i}] has no credit.`);
    }
    if (!media.alt || media.alt.trim().length < 8) {
      warnings.push(`${label} media[${i}] alt text is missing or too short.`);
    }
  }

  if (vehicle.availability.vin && !/^[A-HJ-NPR-Z0-9]{17}$/.test(vehicle.availability.vin)) {
    problems.push(`${label} VIN does not match ISO 3779 (17 chars, no I/O/Q).`);
  }
}

async function loadDocuments(file) {
  const raw = JSON.parse(await readFile(file, 'utf8'));
  if (Array.isArray(raw)) {
    return raw;
  }
  if (raw && typeof raw === 'object' && 'vehicle' in raw) {
    return [raw];
  }
  throw new Error(`Unsupported intake document shape in ${file}`);
}

async function collectJson(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collectJson(full)));
    } else if (entry.name.endsWith('.json') && entry.name !== 'brands.json' && entry.name !== 'models.json') {
      files.push(full);
    }
  }
  return files;
}

function printSummary({ checked, problems, warnings }) {
  console.log(`\nChecked ${checked} intake document(s).`);
  if (warnings.length > 0) {
    console.log(`\nWarnings (${warnings.length}):`);
    for (const warning of warnings) {
      console.log(`  ! ${warning}`);
    }
  }
  if (problems.length > 0) {
    console.error(`\nErrors (${problems.length}):`);
    for (const problem of problems) {
      console.error(`  x ${problem}`);
    }
    console.error('\nValidation FAILED.');
    return;
  }
  console.log('\nValidation passed.');
}

await main();
