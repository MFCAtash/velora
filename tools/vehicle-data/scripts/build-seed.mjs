#!/usr/bin/env node
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const NORMALIZED = path.join(ROOT, 'dist', 'normalized');
const OUT = path.join(ROOT, 'dist');
const WEB_FIXTURES = path.join(ROOT, 'src', 'Clients', 'web', 'src', 'mocks', 'fixtures');

const readJson = async (file) => JSON.parse(await readFile(file, 'utf8'));
const readOptionalJson = async (file, fallback) => {
  try {
    return await readJson(file);
  } catch (error) {
    if (error.code === 'ENOENT') {
      return fallback;
    }
    throw error;
  }
};
const writeJson = async (file, value) =>
  writeFile(file, `${JSON.stringify(value, null, 2)}\n`, 'utf8');

async function main() {
  const [brands, models, vehicles] = await Promise.all([
    readJson(path.join(NORMALIZED, 'brands.json')),
    readJson(path.join(NORMALIZED, 'models.json')),
    readJson(path.join(NORMALIZED, 'vehicles.json'))
  ]);

  await Promise.all([
    mkdir(OUT, { recursive: true }),
    mkdir(WEB_FIXTURES, { recursive: true })
  ]);
  const brandIndex = new Map(brands.map((brand) => [brand.slug, brand]));
  const modelIndex = new Map();

  const catalogModels = [];
  for (const model of models) {
    const brand = brandIndex.get(model.brandSlug);
    if (!brand) {
      continue;
    }

    for (const generation of model.generations ?? []) {
      for (const trim of generation.trims ?? []) {
        const id = `trm_${model.brandSlug}_${model.slug}_${generation.name}_${trim.slug}`
          .toLowerCase()
          .replace(/[^a-z0-9_]+/g, '-');

        const entry = {
          id,
          brandSlug: brand.slug,
          brandName: brand.name,
          modelSlug: model.slug,
          modelName: model.name,
          generation: generation.name,
          yearFrom: generation.yearFrom,
          yearTo: generation.yearTo,
          trimSlug: trim.slug,
          trimName: trim.name,
          bodyType: model.bodyType,
          fuelType: trim.fuelType,
          transmission: trim.transmission,
          drivetrain: trim.drivetrain,
          engine: trim.engine,
          powerHp: trim.powerHp ?? null,
          acceleration0To100: trim.acceleration0To100 ?? null
        };

        catalogModels.push(entry);
        modelIndex.set(`${brand.slug}/${model.slug}`, entry);
      }
    }
  }

  const vehicleCards = vehicles.map((doc) => {
    const vehicle = doc.vehicle;
    const trim = modelIndex.get(`${vehicle.brand.slug}/${vehicle.model.slug}`);
    const primaryImage = (vehicle.media ?? []).find((media) => media.type === 'image') ?? null;

    return {
      id: vehicle.vehicle_id,
      brandSlug: vehicle.brand.slug,
      brandName: vehicle.brand.name,
      modelSlug: vehicle.model.slug,
      modelName: vehicle.model.name,
      generation: vehicle.generation?.name ?? null,
      trimName: vehicle.trim?.name ?? null,
      modelYear: vehicle.model_year,
      bodyType: vehicle.body_type,
      fuelType: vehicle.fuel_type,
      transmission: vehicle.transmission,
      drivetrain: vehicle.drivetrain,
      powerHp: vehicle.performance?.power_hp ?? trim?.powerHp ?? null,
      price: {
        amount: vehicle.market.final_price ?? vehicle.market.base_price ?? null,
        currency: vehicle.market.display_currency
      },
      availability: vehicle.availability.status,
      location: vehicle.availability.location,
      image: primaryImage
        ? { src: primaryImage.file, alt: primaryImage.alt }
        : null,
      seo: {
        title: `${vehicle.brand.name} ${vehicle.model.name} ${vehicle.model_year} | VELORA`,
        description: `${vehicle.brand.name} ${vehicle.model.name} ${vehicle.trim?.name ?? ''} ${vehicle.model_year} — ${vehicle.body_type}, ${vehicle.fuel_type}.`
          .replace(/\s+/g, ' ')
          .trim(),
        slug: `${vehicle.brand.slug}-${vehicle.model.slug}-${vehicle.model_year}`
      },
      verificationStatus: vehicle.provenance.verification_status
    };
  });

  const facetCount = (key) => {
    const map = new Map();
    for (const card of vehicleCards) {
      const value = card[key] ?? 'Unknown';
      map.set(value, (map.get(value) ?? 0) + 1);
    }
    return [...map.entries()].map(([value, count]) => ({ value, count })).sort((a, b) => b.count - a.count);
  };

  const facets = {
    brands: facetCount('brandSlug'),
    bodyTypes: facetCount('bodyType'),
    fuelTypes: facetCount('fuelType'),
    availability: facetCount('availability')
  };

  const seed = {
    generatedAt: new Date().toISOString(),
    brands: brands.map((brand) => ({
      id: `brd_${brand.slug}`,
      slug: brand.slug,
      name: brand.name,
      logoUrl: brand.logoUrl ?? null,
      status: brand.status ?? 'Published',
      translations: brand.translations ?? []
    })),
    models: catalogModels,
    vehicles: vehicleCards
  };

  // Commerce listing cards for the MSW marketplace. The shape mirrors the
  // Commerce API DTO, but ids are deterministic so the fixture is stable.
  const listingsRaw = await readOptionalJson(path.join(ROOT, 'data', 'listings', 'veloxia-30.listings.json'), []);
  const readinessRaw = await readOptionalJson(path.join(ROOT, 'data', 'readiness.json'), { vehicles: [] });
  const readinessByVehicle = new Map((readinessRaw.vehicles ?? []).map((entry) => [entry.vehicle_id, entry]));
  const vehicleById = new Map(vehicleCards.map((card) => [card.id, card]));

  const listingCards = listingsRaw.map((listing, index) => {
    const vehicle = vehicleById.get(listing.vehicle_id);
    const readiness = readinessByVehicle.get(listing.vehicle_id);
    const price = listing.price ?? {};
    const images = (listing.images ?? []).map((image) => ({
      file: image.file?.startsWith('/media/') ? image.file : `/media/${image.file ?? ''}`,
      originalName: image.originalName ?? '',
      angle: image.angle ?? 'unreviewed',
      source: image.source ?? 'user-supplied',
      license: image.license ?? 'not-required',
      verified: image.verified === true,
      verifiedBy: image.verifiedBy ?? null
    }));

    return {
      id: `00000000-0000-0000-0000-${String(index + 1).padStart(12, '0')}`,
      reference: listing.listing_id,
      vehicleId: listing.vehicle_id,
      brandName: vehicle?.brandName ?? '',
      modelName: vehicle?.modelName ?? '',
      modelYear: vehicle?.modelYear ?? null,
      type: listing.concept ? 'Concept' : 'Sale',
      status: listing.status ?? 'draft',
      concept: listing.concept === true,
      sellable: listing.sellable === true && listing.concept !== true,
      currency: listing.currency ?? 'USD',
      markets: listing.markets ?? [],
      price: {
        amount: price.amount ?? null,
        basePrice: price.base_price ?? null,
        marketPrice: price.market_price ?? null,
        estimatedLandedPrice: price.estimated_landed_price ?? null,
        finalPriceUsd: price.final_price_usd ?? null,
        currency: price.currency ?? 'USD',
        verified: price.verified === true,
        verifiedBy: price.verified_by ?? null,
        verifiedAt: price.verified_at ?? null,
        source: price.source ?? null,
        updatedAt: price.updated_at ?? null,
        isEstimated: price.is_estimated === true,
        sellable: price.sellable === true,
        destinationCountry: price.destination_country ?? null,
        costs: price.variants ? [] : [],
        variants: price.variants ?? []
      },
      images,
      image: images[0] ? { src: images[0].file, alt: `${vehicle?.brandName ?? ''} ${vehicle?.modelName ?? ''}` } : null,
      legalApproved: false,
      activation: {
        canActivate: readiness?.ready === true,
        reasons: readiness?.blocking ?? []
      },
      readinessStatus: readiness?.status ?? 'blocked',
      createdAt: '2026-12-06T00:00:00Z',
      updatedAt: '2026-12-06T00:00:00Z'
    };
  });

  const brandDtos = seed.brands.map((brand) => ({
    id: brand.id,
    name: brand.name,
    slug: brand.slug,
    logoUrl: brand.logoUrl,
    status: brand.status,
    createdAt: '2026-12-05T00:00:00Z',
    updatedAt: '2026-12-05T00:00:00Z'
  }));

  const coverage = {
    brands: seed.brands.length,
    models: new Set(catalogModels.map((model) => `${model.brandSlug}/${model.modelSlug}`)).size,
    trims: catalogModels.length,
    vehicles: vehicleCards.length,
    vehiclesWithImage: vehicleCards.filter((card) => card.image).length,
    vehiclesWithPrice: vehicleCards.filter((card) => card.price.amount != null).length,
    verifiedVehicles: vehicleCards.filter((card) => card.verificationStatus === 'Verified').length,
    brandsWithoutModels: seed.brands
      .filter((brand) => !catalogModels.some((model) => model.brandSlug === brand.slug))
      .map((brand) => brand.slug)
  };

  await Promise.all([
    writeJson(path.join(OUT, 'seed.json'), seed),
    writeJson(path.join(OUT, 'report.json'), coverage),
    writeJson(path.join(WEB_FIXTURES, 'brands.json'), brandDtos),
    writeJson(path.join(WEB_FIXTURES, 'vehicles.json'), vehicleCards),
    writeJson(path.join(WEB_FIXTURES, 'facets.json'), facets),
    writeJson(path.join(WEB_FIXTURES, 'listings.json'), listingCards)
  ]);

  console.log('Seed built:');
  console.table(coverage);
  console.log(`Output: ${path.relative(ROOT, OUT)}`);
}

await main();
