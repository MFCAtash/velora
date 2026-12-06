#!/usr/bin/env node
/**
 * Ingests `data/listings/price-input.csv` into the listing + price-book data.
 *
 * Honesty rules enforced here:
 *   - A price is `verified` only when base, market, landed (or every cost
 *     component), source, update date and verifier are all present.
 *   - China-converted references stay references; they are never labelled US MSRP.
 *   - The listing status is NOT promoted here. `readiness.mjs --activate` owns
 *     that decision and requires every gate (spec, price, images, provenance,
 *     DB, legal) to pass.
 *
 * The script is transactional: any validation error aborts before writing.
 */
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { paths, readJson, writeJson, slugKey } from './lib/files.mjs';
import { parseCsv, parseOptionalAmount, parseOptionalBoolean } from './lib/csv.mjs';

const CURRENCY = 'USD';
const ISO_COUNTRY = /^[A-Z]{2}$/;
const ISO_CURRENCY = /^[A-Z]{3}$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;

const args = process.argv.slice(2);
const fileIndex = args.indexOf('--file');
const inputFile = fileIndex >= 0 && args[fileIndex + 1] ? path.resolve(args[fileIndex + 1]) : paths.priceInput;
const dryRun = args.includes('--dry-run');

const csvText = await readFile(inputFile, 'utf8');
const { records } = parseCsv(csvText);
const seed = await readJson(paths.vehicles);
const vehicles = new Map(seed.map((doc) => [doc.vehicle.vehicle_id, doc.vehicle]));
const listings = await readJson(paths.listingsFile);
const listingByVehicle = new Map(listings.map((listing) => [listing.vehicle_id, listing]));

const errors = [];
const warnings = [];
const rowsByVehicle = new Map();
const seen = new Set();

for (const [index, record] of records.entries()) {
  const line = index + 2; // header is line 1
  const vehicleId = record.vehicle_id;
  if (!vehicleId) {
    errors.push(`line ${line}: vehicle_id is required`);
    continue;
  }
  if (!vehicles.has(vehicleId)) {
    errors.push(`line ${line}: unknown vehicle_id "${vehicleId}"`);
    continue;
  }

  const variant = record.variant ?? '';
  const key = `${vehicleId}::${variant}`;
  if (seen.has(key)) {
    errors.push(`line ${line}: duplicate row for ${vehicleId} / "${variant}"`);
    continue;
  }
  seen.add(key);

  try {
    const row = parseRow(record, line);
    if (row.priced) {
      const list = rowsByVehicle.get(vehicleId) ?? [];
      list.push(row);
      rowsByVehicle.set(vehicleId, list);
    }
  } catch (error) {
    errors.push(`line ${line}: ${error.message}`);
  }
}

if (errors.length > 0) {
  const report = {
    generatedAt: new Date().toISOString(),
    ok: false,
    dryRun,
    input: pathRelative(inputFile),
    rows: records.length,
    errors,
    warnings,
    note: 'No files were modified because the price input is invalid.',
  };
  await writeJson(paths.priceReport, report);
  console.error(`price-ingest: FAILED with ${errors.length} error(s); see ${pathRelative(paths.priceReport)}`);
  for (const error of errors.slice(0, 25)) {
    console.error(`  - ${error}`);
  }
  process.exitCode = 1;
} else if (dryRun) {
  const priced = [...rowsByVehicle.values()].flat();
  const report = {
    generatedAt: new Date().toISOString(),
    ok: true,
    dryRun: true,
    input: pathRelative(inputFile),
    rows: records.length,
    pricedRows: priced.length,
    verifiedRows: priced.filter((row) => row.verified).length,
    errors,
    warnings,
    note: 'Dry run only; no data files were modified.',
  };
  await writeJson(paths.priceReport, report);
  console.log(
    `price-ingest: dry-run ok rows=${records.length} priced=${priced.length} verified=${priced.filter((row) => row.verified).length}`
  );
} else {
  await applyPrices();
}

function parseRow(record, line) {
  const variant = record.variant ?? '';
  const currency = (record.currency || CURRENCY).toUpperCase();
  if (currency !== CURRENCY) {
    throw new Error(`currency must be ${CURRENCY} (received "${currency}")`);
  }

  const base = parseOptionalAmount(record.base_usd, 'base_usd');
  const market = parseOptionalAmount(record.market_usd, 'market_usd');
  const landedInput = parseOptionalAmount(record.estimated_landed_usd, 'estimated_landed_usd');
  const costs = {
    tax: parseOptionalAmount(record.tax_usd, 'tax_usd'),
    shipping: parseOptionalAmount(record.shipping_usd, 'shipping_usd'),
    duty: parseOptionalAmount(record.duty_usd, 'duty_usd'),
    delivery: parseOptionalAmount(record.delivery_usd, 'delivery_usd'),
    registration: parseOptionalAmount(record.registration_usd, 'registration_usd'),
  };

  const costValues = Object.values(costs);
  const hasAnyCost = costValues.some((value) => value != null);
  const hasAllCosts = costValues.every((value) => value != null);
  if (hasAnyCost && !hasAllCosts) {
    warnings.push(`line ${line}: partial cost breakdown ignored for landed derivation (all five costs are required).`);
  }

  const derivedLanded =
    base != null && hasAllCosts
      ? base + costs.tax + costs.shipping + costs.duty + costs.delivery + costs.registration
      : null;
  const landed = landedInput ?? derivedLanded;

  const source = (record.price_source ?? '').trim();
  const updatedAt = normalizeDate(record.price_updated_at, line);
  const verifiedBy = (record.verified_by ?? '').trim();
  const isEstimated = parseOptionalBoolean(record.is_estimated) ?? (derivedLanded != null && landedInput == null);
  const sellable = parseOptionalBoolean(record.sellable) ?? false;

  const destination = (record.destination_country ?? '').trim().toUpperCase();
  if (destination && !ISO_COUNTRY.test(destination)) {
    throw new Error(`destination_country must be a 2-letter ISO code (received "${destination}")`);
  }

  const fx = parseFx(record, line);
  const priced = base != null || market != null || landed != null;

  if (!priced) {
    return { vehicleId: record.vehicle_id, variant, priced: false, isEstimated, sellable };
  }

  if (base == null) {
    throw new Error('base_usd is required once any price is supplied');
  }
  if (!source) {
    throw new Error('price_source is required once any price is supplied');
  }
  if (!updatedAt) {
    throw new Error('price_updated_at is required once any price is supplied (ISO date)');
  }

  const complete = base != null && market != null && landed != null;
  const verified = complete && Boolean(verifiedBy) && Boolean(source) && Boolean(updatedAt);
  if (!complete) {
    warnings.push(
      `line ${line}: ${record.vehicle_id} / "${variant || 'default'}" is incomplete (base/market/landed); verified=false.`
    );
  }
  if (complete && !verifiedBy) {
    warnings.push(`line ${line}: ${record.vehicle_id} / "${variant || 'default'}" has no verified_by; verified=false.`);
  }

  return {
    vehicleId: record.vehicle_id,
    variant,
    priced: true,
    base,
    market,
    estimatedLanded: landed,
    derivedLanded: landedInput == null && derivedLanded != null,
    finalPrice: landed ?? market ?? base,
    destinationCountry: destination || null,
    costs: hasAllCosts
      ? Object.entries(costs).map(([type, amount]) => ({
          type,
          amount,
          currency: CURRENCY,
          is_estimated: isEstimated,
          source,
          updated_at: updatedAt,
        }))
      : [],
    fx,
    source,
    updatedAt,
    isEstimated,
    sellable,
    verifiedBy: verifiedBy || null,
    verified,
    complete,
    notes: (record.notes ?? '').trim(),
  };
}

function parseFx(record, line) {
  const rate = parseOptionalAmount(record.fx_rate, 'fx_rate');
  const from = (record.fx_from ?? '').trim().toUpperCase();
  const to = (record.fx_to ?? '').trim().toUpperCase();
  const date = (record.fx_date ?? '').trim();

  if (rate == null && !from && !to && !date) {
    return null;
  }
  if (rate == null || !ISO_CURRENCY.test(from) || !ISO_CURRENCY.test(to) || !date) {
    throw new Error('fx_rate, fx_from, fx_to and fx_date must be supplied together');
  }
  return { rate, from, to, date: normalizeDate(date, line) };
}

function normalizeDate(value, line) {
  const text = (value ?? '').trim();
  if (!text) {
    return null;
  }
  if (ISO_DATE.test(text)) {
    return `${text}T00:00:00Z`;
  }
  if (ISO_DATE_TIME.test(text)) {
    return new Date(text).toISOString();
  }
  throw new Error(`invalid ISO date "${text}" on line ${line}`);
}

async function applyPrices() {
  const priceBook = await readJson(paths.priceBook, {
    description: 'Append-only price history owned by the Commerce/Pricing module (ADR-006).',
    entries: [],
  });
  const knownSignatures = new Set(priceBook.entries.map((entry) => entry.signature));
  const now = new Date().toISOString();
  let verifiedVehicles = 0;
  let pricedVehicles = 0;
  let appended = 0;

  for (const listing of listings) {
    const rows = rowsByVehicle.get(listing.vehicle_id) ?? [];
    if (rows.length === 0) {
      listing.price = {
        ...listing.price,
        verified: false,
        verification: { verified: false, verifiedBy: null, verifiedAt: null, reasons: ['no price rows supplied'] },
      };
      continue;
    }

    pricedVehicles += 1;
    const completeRows = rows.filter((row) => row.complete);
    const verified = rows.every((row) => row.verified) && rows.length > 0;
    if (verified) {
      verifiedVehicles += 1;
    }

    const pick = (field) => {
      const values = completeRows.map((row) => row[field]).filter((value) => value != null);
      return values.length > 0 ? Math.min(...values) : null;
    };

    const sources = [...new Set(rows.map((row) => row.source).filter(Boolean))];
    const verifiers = [...new Set(rows.map((row) => row.verifiedBy).filter(Boolean))];
    const updatedAt = rows.map((row) => row.updatedAt).filter(Boolean).sort().at(-1) ?? null;
    const base = pick('base');
    const market = pick('market');
    const landed = pick('estimatedLanded');
    const finalPrice = pick('finalPrice');

    listing.currency = CURRENCY;
    listing.price = {
      amount: finalPrice ?? landed ?? market ?? base,
      type: verified ? 'verified' : 'reference',
      currency: CURRENCY,
      verified,
      base_price: base,
      market_price: market,
      estimated_landed_price: landed,
      final_price_usd: finalPrice,
      source: sources.join(' | ') || listing.price?.source || null,
      updated_at: updatedAt,
      is_estimated: rows.some((row) => row.isEstimated),
      sellable: rows.every((row) => row.sellable),
      verified_by: verifiers.join(', ') || null,
      verified_at: verified ? now : null,
      destination_country: rows.find((row) => row.destinationCountry)?.destinationCountry ?? null,
      fx: rows.find((row) => row.fx)?.fx ?? null,
      variants: rows.map((row) => ({
        variant: row.variant || null,
        base_usd: row.base,
        market_usd: row.market,
        estimated_landed_usd: row.estimatedLanded,
        final_price_usd: row.finalPrice,
        is_estimated: row.isEstimated,
        sellable: row.sellable,
        verified: row.verified,
        verified_by: row.verifiedBy,
        price_source: row.source,
        price_updated_at: row.updatedAt,
        fx: row.fx,
        notes: row.notes || null,
      })),
      verification: {
        verified,
        verifiedBy: verifiers.join(', ') || null,
        verifiedAt: verified ? now : null,
        reasons: verified
          ? []
          : [
              ...(rows.some((row) => !row.complete) ? ['base/market/landed incomplete'] : []),
              ...(rows.some((row) => !row.verifiedBy) ? ['verified_by missing'] : []),
              ...(rows.some((row) => !row.source) ? ['price_source missing'] : []),
              ...(rows.some((row) => !row.updatedAt) ? ['price_updated_at missing'] : []),
            ],
      },
    };

    // Seed market snapshot (Catalog stores the reference price only; ADR-006).
    const vehicle = vehicles.get(listing.vehicle_id);
    if (vehicle) {
      vehicle.market = {
        ...vehicle.market,
        base_price: base,
        final_price: finalPrice,
        price_source: sources.join(' | ') || vehicle.market?.price_source || null,
        price_updated_at: updatedAt,
        estimated_costs: rows.find((row) => row.costs.length > 0)?.costs ?? vehicle.market?.estimated_costs ?? [],
      };
    }

    for (const row of rows) {
      const signature = JSON.stringify([
        listing.vehicle_id,
        row.variant,
        row.base,
        row.market,
        row.estimatedLanded,
        row.source,
        row.updatedAt,
        row.verified,
      ]);
      if (knownSignatures.has(signature)) {
        continue;
      }
      knownSignatures.add(signature);
      appended += 1;
      priceBook.entries.push({
        price_id: `pb_${slugKey(listing.vehicle_id)}_${slugKey(row.variant || 'default')}_${appended}`,
        signature,
        vehicle_id: listing.vehicle_id,
        listing_id: listing.listing_id,
        variant: row.variant || null,
        currency: CURRENCY,
        base_usd: row.base,
        market_usd: row.market,
        estimated_landed_usd: row.estimatedLanded,
        final_price_usd: row.finalPrice,
        destination_country: row.destinationCountry,
        costs: row.costs,
        fx: row.fx,
        is_estimated: row.isEstimated,
        sellable: row.sellable,
        verified: row.verified,
        verified_by: row.verifiedBy,
        price_source: row.source,
        price_updated_at: row.updatedAt,
        recorded_at: now,
      });
    }
  }

  await writeJson(paths.vehicles, seed);
  await writeJson(paths.listingsFile, listings);
  await writeJson(paths.priceBook, priceBook);

  const report = {
    generatedAt: now,
    ok: true,
    rows: records.length,
    pricedVehicles,
    verifiedVehicles,
    priceBookEntries: priceBook.entries.length,
    appendedEntries: appended,
    errors,
    warnings,
    note: 'verified=true requires base+market+landed+cost/source/date/verifier. Listing status is owned by readiness.mjs --activate.',
  };
  await writeJson(paths.priceReport, report);

  console.log(
    `price-ingest: ok rows=${records.length} priced=${pricedVehicles} verified=${verifiedVehicles} priceBook=${priceBook.entries.length} (+${appended})`
  );
  if (warnings.length > 0) {
    console.warn(`price-ingest: ${warnings.length} warning(s); see ${pathRelative(paths.priceReport)}`);
  }
}

function pathRelative(file) {
  return file.replace(`${paths.root}\\`, '').replace(`${paths.root}/`, '');
}
