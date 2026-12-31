import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  fetchVehicle,
  fetchVehicleBySlug,
  fetchVehicleSeo,
  type SeoAlternate,
  type VehicleDetail
} from '../api/catalog';
import { vehicleTitle } from '../api/vehicleTitle';
import { useCart } from '../cart/useCart';
import { MAX_COMPARE, markViewed, trackEngagement, useDiscovery } from '../discovery/discoveryStore';
import { toggleCompareWithToast, toggleFavoriteWithToast } from '../discovery/discoveryToasts';
import { hasRotationSet } from '../discovery/rotationSets';
import { useFeatureFlag } from '../flags/featureFlags';
import { enumLabel } from '../i18n/enumLabels';
import { Link } from '../i18n/LocalizedLink';
import { localizePath } from '../i18n/locale';
import { vehicleTransitionNames } from '../navigation/viewTransition';
import type { MessageKey } from '../i18n/messages';
import { useI18n } from '../i18n/useI18n';
import { responsiveImage } from '../media/media';
import { useReferencePrice } from '../reference/useReferencePrice';
import { useServerData } from '../ssr/serverData';
import { BrochureSection } from './BrochureSection';
import { VehicleLabelSection } from './print/VehicleLabel';
import { ColorStudio } from './ColorStudio';
import { EvidencePassport } from './decision/EvidencePassport';
import { TcoExplorer } from './decision/TcoExplorer';
import { DiscoveryRails } from './DiscoveryRails';
import { InspectionReport } from './InspectionReport';
import { GlowButton } from './ui/GlowButton';
import { MoneyText } from './ui/MoneyText';
import { useActionButton } from './ui/useActionButton';
import { ProvenanceBadge } from './ui/ProvenanceBadge';
import { Viewer360 } from './Viewer360';

type State =
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'notfound' }
  | { kind: 'ready'; detail: VehicleDetail };

/** Stored vehicle ids arrive as UUIDs from alerts, notifications, orders and cart fallbacks. */
const VEHICLE_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface DetailMedia {
  src: string;
  alt: string;
  verified?: boolean;
}

interface DetailSpecs {
  trim?: { name?: string | null } | null;
  brand?: { name?: string | null } | null;
  model?: { name?: string | null } | null;
  generation?: { name?: string | null; year_from?: number | null } | null;
  model_year?: number | null;
  body_type?: string | null;
  fuel_type?: string | null;
  transmission?: string | null;
  drivetrain?: string | null;
  engine?: { description?: string | null; displacement_cc?: number | null } | null;
  performance?: {
    power_hp?: number | null;
    torque_nm?: number | null;
    acceleration_0_100_s?: number | null;
    top_speed_kph?: number | null;
  } | null;
  dimensions?: {
    length_mm?: number | null;
    width_mm?: number | null;
    height_mm?: number | null;
    wheelbase_mm?: number | null;
    weight_kg?: number | null;
  } | null;
  capacity?: { seats?: number | null; doors?: number | null; cargo_l?: number | null } | null;
  efficiency?: {
    consumption_l_100km?: number | null;
    consumption_kwh_100km?: number | null;
    co2_g_km?: number | null;
    battery_kwh?: number | null;
    range_km?: number | null;
    charging_time_min?: number | null;
  } | null;
  features?: string[];
  options?: string[];
  packages?: string[];
  warranty?: string | null;
  provenance?: {
    notes?: string | null;
    source_name?: string | null;
    source_url?: string | null;
    verification_status?: string | null;
  } | null;
}

const availabilityKeys: Record<string, MessageKey> = {
  InStock: 'vehicle.availability.InStock',
  Available: 'vehicle.availability.Available',
  Reserved: 'vehicle.availability.Reserved',
  OutOfStock: 'vehicle.availability.OutOfStock',
  OnRequest: 'vehicle.availability.OnRequest',
  Discontinued: 'vehicle.availability.Discontinued'
};

export function VehicleDetailPage() {
  const { slug = '' } = useParams();
  const { t, language } = useI18n();
  const serverVehicle = useServerData()?.vehicle;
  const servedFromHtml = Boolean(serverVehicle && serverVehicle.detail.card.seo.slug === slug);
  const skipInitialFetch = useRef(servedFromHtml);
  // The prerendered page already carries canonical, hreflang and JSON-LD in <head>.
  const serverHeadPending = useRef(servedFromHtml);
  const [state, setState] = useState<State>(
    servedFromHtml && serverVehicle ? { kind: 'ready', detail: serverVehicle.detail } : { kind: 'loading' },
  );

  useEffect(() => {
    if (skipInitialFetch.current) {
      skipInitialFetch.current = false;
      return;
    }

    const controller = new AbortController();

    fetchVehicleBySlug(slug, controller.signal)
      .catch((cause: unknown) => {
        // Resolve UUID links by id; the SEO payload below then sets the canonical slug URL.
        if (VEHICLE_UUID.test(slug)) return fetchVehicle(slug, controller.signal);
        throw cause;
      })
      .then((detail) => {
        if (controller.signal.aborted) return;
        setState({ kind: 'ready', detail });
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        const message = cause instanceof Error ? cause.message : '';
        setState(message.includes('404') ? { kind: 'notfound' } : { kind: 'error' });
      });

    return () => controller.abort();
  }, [slug]);

  useEffect(() => {
    if (state.kind !== 'ready') return;
    const detail = state.detail;
    const { card } = detail;
    // Remember the visit locally (public id only) and record an anonymous view event.
    markViewed(card.id);
    trackEngagement('View', card.id);

    const origin = window.__VELORA_DATA__?.origin ?? window.location.origin;
    const canonicalUrl = `${origin}${localizePath(`/vehicles/${card.seo.slug}`, language)}`;
    if (serverHeadPending.current) {
      serverHeadPending.current = false;
      const currentCanonical = document.querySelector('link[rel="canonical"]')?.getAttribute('href') ?? null;
      if (document.documentElement.lang === language && currentCanonical === canonicalUrl) {
        return;
      }
    }

    document.title = `${card.seo.title} | VELORA`;
    setMeta('description', card.seo.description);
    setCanonicalUrl(canonicalUrl);
    setOg('title', `${card.seo.title} | VELORA`);
    setOg('description', card.seo.description);
    setOg('url', canonicalUrl);
    setOg('locale', language === 'fa' ? 'fa_IR' : 'en_US');

    // Client-side navigation: fetch the same B-08 artifacts the prerender injects.
    let cancelled = false;
    fetchVehicleSeo(card.id, language)
      .then((seo) => {
        if (cancelled) return;
        applyAlternates(seo.alternates);
        setJsonLdScript('vehicle-jsonld', seo.jsonLd);
        setJsonLdScript('vehicle-breadcrumb-jsonld', seo.breadcrumbJsonLd);
        setCanonicalUrl(seo.canonicalUrl);
        setOg('url', seo.canonicalUrl);
        const image = detail.media[0]?.src ?? card.image?.src ?? null;
        if (image) setOg('image', absoluteUrl(image));
      })
      .catch((cause: unknown) => {
        console.warn('Vehicle SEO data could not be loaded', cause);
      });

    return () => {
      cancelled = true;
    };
  }, [state, language]);

  return (
    <>
      <main id="main-content" tabIndex={-1} className="shell vehicle-detail">
        {state.kind === 'loading' ? (
          <div className="state-box" role="status">{t('detail.loading')}</div>
        ) : state.kind === 'notfound' ? (
          <div className="state-box" role="alert">
            <p>{t('detail.notFound.title')}</p>
            <Link className="button button-primary" to="/#catalog">{t('detail.notFound.cta')}</Link>
          </div>
        ) : state.kind === 'error' ? (
          <div className="state-box" role="alert">
            <p>{t('detail.error')}</p>
            <Link className="button" to="/#catalog">{t('detail.notFound.cta')}</Link>
          </div>
        ) : (
          <VehicleDetailView detail={state.detail} />
        )}
      </main>
    </>
  );
}

function VehicleDetailView({ detail }: { detail: VehicleDetail }) {
  const { t, formatNumber, language } = useI18n();
  const serverVehicle = useServerData()?.vehicle;
  const { card } = detail;
  const specs = detail.specs as unknown as DetailSpecs;
  const showEvidence = useFeatureFlag('decision.evidence');
  const showTco = useFeatureFlag('decision.tco');

  const media = useMemo<DetailMedia[]>(() => {
    const gallery = (detail.media ?? []).filter((item) => item?.src);
    if (gallery.length > 0) return gallery;
    return card.image
      ? [{ src: card.image.src, alt: card.image.alt, verified: card.image.verified ?? false }]
      : [];
  }, [detail.media, card.image]);

  const availabilityKey = availabilityKeys[card.availability];
  const reference = useReferencePrice(card.id);
  const trimName = card.trimName?.trim();
  const showTrim = Boolean(trimName) && trimName?.toLowerCase() !== card.modelName.toLowerCase();
  const amount = reference?.amount ?? card.price.amount;
  const currency = reference?.currency ?? card.price.currency;
  const priceIsReference = reference != null && amount != null && !reference.verified;
  const price =
    amount == null ? t('vehicle.priceOnRequest') : `${formatNumber(amount)} ${currency}`;

  const transitionNames = vehicleTransitionNames(card.seo.slug);
  const brochureTitle = `${vehicleTitle([card.brandName, card.modelName, card.trimName])} ${formatNumber(card.modelYear)}`.trim();
  const brochureImage = media[0]?.src ?? card.image?.src ?? null;
  const sharePath = localizePath(`/vehicles/${card.seo.slug}`, language);
  // During prerender/hydration use the same canonical URL the server emitted so the first
  // client render matches the server markup; SPA navigations fall back to the live origin.
  const shareUrl =
    serverVehicle && serverVehicle.detail.card.seo.slug === card.seo.slug
      ? serverVehicle.seo.canonicalUrl
      : typeof window === 'undefined'
        ? sharePath
        : `${window.location.origin}${sharePath}`;
  const brochureSpecs = [
    { label: 'vehicle.spec.power' as const, value: card.powerHp ? `${formatNumber(card.powerHp)} ${t('vehicle.powerUnit')}` : null },
    {
      label: 'detail.spec.accel' as const,
      value: specs.performance?.acceleration_0_100_s
        ? `${formatNumber(specs.performance.acceleration_0_100_s)} ${t('detail.unit.accel')}`
        : null,
    },
    { label: 'vehicle.spec.fuel' as const, value: enumLabel(card.fuelType, t) },
  ];

  return (
    <article className="detail-article">
      <nav className="detail-crumbs" aria-label={t('detail.back')}>
        <Link to="/#catalog">
          <span aria-hidden="true">→</span>
          {t('detail.back')}
        </Link>
      </nav>

      <div className="detail-layout">
        <Gallery media={media} viewTransitionName={transitionNames.media} />

        <aside className="detail-summary">
          <p className="detail-eyebrow">
            <b>{card.brandName}</b>
            <span aria-hidden="true">·</span>
            {card.bodyType}
          </p>
          <h1 className="detail-title" style={{ viewTransitionName: transitionNames.title }}>
            {card.modelName}
            {showTrim ? <span>{trimName}</span> : null}
          </h1>
          <p className="detail-subline">
            {formatNumber(card.modelYear)}
            {card.generation ? ` · ${card.generation}` : ''}
            {card.drivetrain ? ` · ${card.drivetrain}` : ''}
            {card.transmission ? ` · ${card.transmission}` : ''}
          </p>

          <div className="detail-price">
            <small>
              {t('vehicle.priceLabel')}
              {priceIsReference ? <span className="price-badge is-reference">{t('vehicle.priceUnverified')}</span> : null}
            </small>
            <strong>
              <MoneyText amount={amount} currency={currency} fallback={price} />
            </strong>
          </div>

          <dl className="detail-key-specs">
            <KeySpec label={t('vehicle.spec.power')} value={card.powerHp ? `${formatNumber(card.powerHp)} ${t('vehicle.powerUnit')}` : null} />
            <KeySpec
              label={t('detail.spec.torque')}
              value={specs.performance?.torque_nm ? `${formatNumber(specs.performance.torque_nm)} ${t('detail.unit.torque')}` : null}
            />
            <KeySpec
              label={t('detail.spec.accel')}
              value={specs.performance?.acceleration_0_100_s ? `${formatNumber(specs.performance.acceleration_0_100_s)} ${t('detail.unit.accel')}` : null}
            />
            <KeySpec label={t('vehicle.spec.fuel')} value={enumLabel(card.fuelType, t)} />
          </dl>

          <DetailActions detail={detail} availabilityKey={availabilityKey} />
        </aside>
      </div>

      <SpecsSection specs={specs} />

      <TagLists specs={specs} />

      <ProvenanceSection specs={specs} />

      {showEvidence ? <EvidencePassport detail={detail} /> : null}

      {showTco ? <TcoExplorer detail={detail} /> : null}

      <InspectionReport key={card.id} vehicleId={card.id} shareUrl={shareUrl} />

      {hasRotationSet(card.id) && media.length >= 4 ? (
        <Viewer360 frames={media.slice(0, 8).map((item) => ({ src: item.src, alt: item.alt || card.seo.title }))} />
      ) : null}

      {media[0] ? <ColorStudio image={media[0].src} alt={media[0].alt || card.seo.title} /> : null}

      <BrochureSection
        title={brochureTitle}
        image={brochureImage}
        specs={brochureSpecs}
        priceText={price}
        priceIsReference={priceIsReference}
        shareUrl={shareUrl}
      />

      <VehicleLabelSection
        title={brochureTitle}
        specs={brochureSpecs}
        priceText={price}
        priceIsReference={priceIsReference}
        shareUrl={shareUrl}
      />

      <DiscoveryRails currentVehicleId={card.id} bodyType={card.bodyType} priceAmount={amount} />
    </article>
  );
}

function Gallery({ media, viewTransitionName }: { media: DetailMedia[]; viewTransitionName?: string }) {
  const { t, formatNumber } = useI18n();
  const [index, setIndex] = useState(0);

  const count = media.length;
  const go = useCallback(
    (step: number) => setIndex((current) => (count === 0 ? 0 : (current + step + count) % count)),
    [count]
  );

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'ArrowRight') go(1);
      if (event.key === 'ArrowLeft') go(-1);
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [go]);

  if (count === 0) {
    return <div className="detail-gallery state-box">{t('detail.noImage')}</div>;
  }

  const active = media[Math.min(index, count - 1)] as DetailMedia;
  const stage = responsiveImage(active.src);

  return (
    <section className="detail-gallery" aria-label={t('detail.gallery.label')}>
      <div className="gallery-stage" style={viewTransitionName ? { viewTransitionName } : undefined}>
        <img
          src={stage.src}
          srcSet={stage.srcSet}
          sizes="(max-width: 720px) calc(100vw - 32px), 701px"
          alt={active.alt}
          width={1280}
          height={800}
          fetchPriority="high"
          decoding="async"
        />
        {count > 1 ? (
          <>
            <button type="button" className="gallery-arrow gallery-arrow-prev" onClick={() => go(-1)} aria-label={t('detail.gallery.prev')}>
              <span aria-hidden="true">‹</span>
            </button>
            <button type="button" className="gallery-arrow gallery-arrow-next" onClick={() => go(1)} aria-label={t('detail.gallery.next')}>
              <span aria-hidden="true">›</span>
            </button>
          </>
        ) : null}
        <span className="gallery-counter">
          {formatNumber(index + 1)} {t('detail.gallery.of')} {formatNumber(count)}
        </span>
      </div>

      {count > 1 ? (
        <ol className="gallery-thumbs" aria-label={t('detail.gallery.label')}>
          {media.map((item, position) => {
            const thumb = responsiveImage(item.src, [320]);
            return (
              <li key={`${item.src}-${position}`}>
                <button
                  type="button"
                  className={position === index ? 'gallery-thumb is-active' : 'gallery-thumb'}
                  onClick={() => setIndex(position)}
                  aria-label={`${t('detail.gallery.label')} ${formatNumber(position + 1)}`}
                  aria-current={position === index}
                >
                  <img
                    src={thumb.src}
                    alt=""
                    width={160}
                    height={100}
                    loading="lazy"
                    decoding="async"
                    fetchPriority="low"
                  />
                </button>
              </li>
            );
          })}
        </ol>
      ) : null}
    </section>
  );
}

function DetailActions({ detail, availabilityKey }: { detail: VehicleDetail; availabilityKey: MessageKey | undefined }) {
  const { t } = useI18n();
  const { card } = detail;
  const cardName = vehicleTitle([card.brandName, card.modelName, card.trimName]);
  const discovery = useDiscovery();
  const { add, has } = useCart();
  const addAction = useActionButton({ resetKey: card.id });
  const [shared, setShared] = useState(false);

  const inCart = has(card.id);
  const favoriteActive = discovery.favoriteIds.includes(card.id);
  const compareActive = discovery.compareIds.includes(card.id);
  const compareFull = discovery.compareIds.length >= MAX_COMPARE && !compareActive;

  async function share(): Promise<void> {
    const url = window.location.href;
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({ title: card.seo.title, url });
        return;
      }
      if (navigator.clipboard) await navigator.clipboard.writeText(url);
      setShared(true);
      window.setTimeout(() => setShared(false), 2400);
    } catch {
      /* dismissed by the user — nothing to report */
    }
  }

  return (
    <div className="detail-actions">
      <div className="detail-chips">
        <span className="availability-pill detail-availability">
          {availabilityKey ? t(availabilityKey) : card.availability}
        </span>
        {card.verificationStatus ? (
          <ProvenanceBadge
            status={card.verificationStatus}
            compact
            className="detail-verify-chip"
          />
        ) : null}
      </div>

      <GlowButton
        type="button"
        appearance="classic"
        className={inCart ? 'detail-add is-added' : 'detail-add'}
        disabled={inCart && addAction.status === 'idle'}
        status={addAction.status}
        labels={{
          loading: t('button.cart.loading'),
          success: t('button.cart.success'),
          error: t('button.cart.error')
        }}
        onClick={() => void addAction.run(() => add(card.id))}
      >
        <span aria-hidden="true">{inCart ? '✓' : '+'}</span>
        {inCart ? t('cart.inCart') : t('cart.add')}
      </GlowButton>

      <div className="detail-tools">
        <button
          type="button"
          className={favoriteActive ? 'icon-chip is-pressed' : 'icon-chip'}
          aria-pressed={favoriteActive}
          onClick={() => {
            const adding = !favoriteActive;
            toggleFavoriteWithToast(card.id, cardName);
            trackEngagement(adding ? 'Favorite' : 'Unfavorite', card.id);
          }}
        >
          <span aria-hidden="true">{favoriteActive ? '★' : '☆'}</span>
          <span className="visually-hidden">{favoriteActive ? t('discovery.favoriteRemove') : t('discovery.favorite')}</span>
        </button>
        <button
          type="button"
          className={compareActive ? 'icon-chip is-pressed' : 'icon-chip'}
          aria-pressed={compareActive}
          disabled={compareFull}
          title={compareFull ? t('discovery.compareMax') : t('discovery.compare')}
          onClick={() => {
            toggleCompareWithToast(card.id, cardName);
            trackEngagement('Compare', card.id);
          }}
        >
          <span aria-hidden="true">↔</span>
          <span className="visually-hidden">{t('discovery.compare')}</span>
        </button>
        <button type="button" className="icon-chip" onClick={() => void share()} title={t('detail.share')}>
          <span aria-hidden="true">⇪</span>
          <span className="visually-hidden">{t('detail.share')}</span>
        </button>
      </div>

      <p className="cart-note" role="status">{shared ? t('detail.share.copied') : t('detail.priceNote')}</p>
    </div>
  );
}

function KeySpec({ label, value }: { label: string; value: string | null }) {
  if (!value) return null;
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function SpecItem({ label, value }: { label: string; value: string | null }) {
  if (!value) return null;
  return (
    <div className="spec-item">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function SpecsSection({ specs }: { specs: DetailSpecs }) {
  const { t, formatNumber } = useI18n();
  const n = (value: number | null | undefined): string | null => (value == null ? null : formatNumber(value));
  const unit = (value: number | null | undefined, suffix: MessageKey): string | null => {
    const formatted = n(value);
    return formatted == null ? null : `${formatted} ${t(suffix)}`;
  };

  const groups: { title: MessageKey; items: { label: MessageKey; value: string | null }[] }[] = [
    {
      title: 'detail.group.identity',
      items: [
        { label: 'detail.spec.generation', value: specs.generation?.name ?? null },
        { label: 'detail.spec.modelYear', value: n(specs.model_year ?? undefined) },
        { label: 'detail.spec.bodyType', value: specs.body_type ?? null },
        { label: 'detail.spec.fuelType', value: specs.fuel_type ?? null }
      ]
    },
    {
      title: 'detail.group.engine',
      items: [
        { label: 'detail.spec.engine', value: specs.engine?.description ?? null },
        { label: 'detail.spec.displacement', value: unit(specs.engine?.displacement_cc, 'detail.unit.displacement') }
      ]
    },
    {
      title: 'detail.group.performance',
      items: [
        { label: 'vehicle.spec.power', value: unit(specs.performance?.power_hp, 'vehicle.powerUnit') },
        { label: 'detail.spec.torque', value: unit(specs.performance?.torque_nm, 'detail.unit.torque') },
        { label: 'detail.spec.accel', value: unit(specs.performance?.acceleration_0_100_s, 'detail.unit.accel') },
        { label: 'detail.spec.topSpeed', value: unit(specs.performance?.top_speed_kph, 'detail.unit.speed') }
      ]
    },
    {
      title: 'detail.group.dimensions',
      items: [
        { label: 'detail.spec.length', value: unit(specs.dimensions?.length_mm, 'detail.unit.dimension') },
        { label: 'detail.spec.width', value: unit(specs.dimensions?.width_mm, 'detail.unit.dimension') },
        { label: 'detail.spec.height', value: unit(specs.dimensions?.height_mm, 'detail.unit.dimension') },
        { label: 'detail.spec.wheelbase', value: unit(specs.dimensions?.wheelbase_mm, 'detail.unit.dimension') },
        { label: 'detail.spec.weight', value: unit(specs.dimensions?.weight_kg, 'detail.unit.weight') }
      ]
    },
    {
      title: 'detail.group.capacity',
      items: [
        { label: 'detail.spec.seats', value: n(specs.capacity?.seats) },
        { label: 'detail.spec.doors', value: n(specs.capacity?.doors) },
        { label: 'detail.spec.cargo', value: unit(specs.capacity?.cargo_l, 'detail.unit.cargo') }
      ]
    },
    {
      title: 'detail.group.efficiency',
      items: [
        { label: 'detail.spec.consumption', value: unit(specs.efficiency?.consumption_l_100km, 'detail.unit.consumption') },
        { label: 'detail.spec.battery', value: unit(specs.efficiency?.battery_kwh, 'detail.unit.battery') },
        { label: 'detail.spec.range', value: unit(specs.efficiency?.range_km, 'detail.unit.range') },
        { label: 'detail.spec.co2', value: unit(specs.efficiency?.co2_g_km, 'detail.unit.co2') },
        { label: 'detail.spec.charging', value: unit(specs.efficiency?.charging_time_min, 'detail.unit.charging') }
      ]
    }
  ];

  const populated = groups
    .map((group) => ({ ...group, items: group.items.filter((item) => item.value != null) }))
    .filter((group) => group.items.length > 0);

  if (populated.length === 0) return null;

  return (
    <section className="detail-section" aria-labelledby="detail-specs-title">
      <h2 id="detail-specs-title">{t('detail.specs.title')}</h2>
      <div className="spec-groups">
        {populated.map((group) => (
          <div className="spec-group" key={group.title}>
            <h3>{t(group.title)}</h3>
            <dl className="spec-list">
              {group.items.map((item) => (
                <SpecItem key={item.label} label={t(item.label)} value={item.value} />
              ))}
            </dl>
          </div>
        ))}
      </div>
    </section>
  );
}

function TagLists({ specs }: { specs: DetailSpecs }) {
  const { t } = useI18n();
  const allLists: { title: MessageKey; items: string[] }[] = [
    { title: 'detail.features.title', items: specs.features ?? [] },
    { title: 'detail.options.title', items: specs.options ?? [] },
    { title: 'detail.packages.title', items: specs.packages ?? [] }
  ];
  const lists = allLists.filter((list) => list.items.length > 0);

  if (lists.length === 0) return null;

  return (
    <section className="detail-section" aria-labelledby="detail-lists-title">
      <h2 id="detail-lists-title" className="visually-hidden">{t('detail.features.title')}</h2>
      <div className="tag-columns">
        {lists.map((list) => (
          <div className="tag-block" key={list.title}>
            <h3>{t(list.title)}</h3>
            <ul className="tag-list">
              {list.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

function ProvenanceSection({ specs }: { specs: DetailSpecs }) {
  const { t } = useI18n();
  const provenance = specs.provenance;
  if (!provenance) return null;

  const notes = (provenance.notes ?? '')
    .split('|')
    .map((note) => note.trim())
    .filter(Boolean);

  return (
    <section className="detail-section detail-provenance" aria-labelledby="detail-provenance-title">
      <h2 id="detail-provenance-title">{t('detail.provenance.title')}</h2>
      <dl className="spec-list">
        <SpecItem
          label={t('detail.provenance.status')}
          value={provenance.verification_status === 'Verified' ? t('detail.provenance.verified') : t('detail.provenance.unverified')}
        />
        <SpecItem label={t('detail.provenance.source')} value={provenance.source_name ?? null} />
      </dl>
      {notes.length > 0 ? (
        <>
          <h3>{t('detail.provenance.note')}</h3>
          <ul className="provenance-notes">
            {notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}

function setMeta(name: string, content: string) {
  let el = document.querySelector(`meta[name="${name}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute('name', name);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setCanonicalUrl(url: string) {
  let el = document.querySelector('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', url);
}

function setOg(property: string, content: string) {
  const selector = `meta[property="og:${property}"]`;
  let el = document.querySelector(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute('property', `og:${property}`);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function applyAlternates(alternates: SeoAlternate[]) {
  document.querySelectorAll('link[rel="alternate"][hreflang]').forEach((node) => node.remove());
  for (const alternate of alternates) {
    const link = document.createElement('link');
    link.setAttribute('rel', 'alternate');
    link.setAttribute('hreflang', alternate.lang);
    link.setAttribute('href', alternate.url);
    document.head.appendChild(link);
  }
}

function setJsonLdScript(id: string, value: unknown) {
  let el = document.getElementById(id);
  if (!el) {
    el = document.createElement('script');
    el.setAttribute('type', 'application/ld+json');
    el.setAttribute('id', id);
    document.head.appendChild(el);
  }
  el.textContent = JSON.stringify(value);
}

function absoluteUrl(path: string): string {
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return `${window.location.origin}/${path.replace(/^\/+/, '')}`;
}
