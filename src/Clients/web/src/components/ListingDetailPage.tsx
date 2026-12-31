import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { fetchListing, mapListing, type ListingCard } from '../api/listings';
import { fetchVehicle, type VehicleDetail } from '../api/catalog';
import { specNumber } from '../api/specs';
import { vehicleTitle } from '../api/vehicleTitle';
import { useCart } from '../cart/useCart';
import { MAX_COMPARE, trackEngagement, useDiscovery } from '../discovery/discoveryStore';
import { toggleCompareWithToast, toggleFavoriteWithToast } from '../discovery/discoveryToasts';
import { enumLabel } from '../i18n/enumLabels';
import { Link } from '../i18n/LocalizedLink';
import { useI18n } from '../i18n/useI18n';
import { useLocalizedNavigate } from '../i18n/useLocalizedNavigate';
import type { MessageKey } from '../i18n/messages';
import { mediaUrl, responsiveImage } from '../media/media';
import { applySeoHead } from '../ssr/clientHead';
import { buildListingSeoHead } from '../ssr/seo';
import { useServerData } from '../ssr/serverData';
import { GlowButton } from './ui/GlowButton';
import { MoneyText } from './ui/MoneyText';
import { Skeleton } from './ui/Skeleton';
import { useActionButton } from './ui/useActionButton';

type State =
  | { key: string; kind: 'loading' }
  | { key: string; kind: 'error'; message: string }
  | { key: string; kind: 'notfound' }
  | { key: string; kind: 'ready'; listing: ListingCard };

const statusKeys: Record<string, MessageKey> = {
  reference: 'listing.status.reference',
  active: 'listing.status.active',
  draft: 'listing.status.draft',
  paused: 'listing.status.paused',
  archived: 'listing.status.archived',
};

const typeKeys: Record<string, MessageKey> = {
  Sale: 'listing.type.sale',
  Concept: 'listing.type.concept',
};

const angleKeys: Record<string, MessageKey> = {
  side: 'listing.angle.side',
  front: 'listing.angle.front',
  rear: 'listing.angle.rear',
  interior: 'listing.angle.interior',
  'front-three-quarter': 'listing.angle.frontThreeQuarter',
  'rear-three-quarter': 'listing.angle.rearThreeQuarter',
  collage: 'listing.angle.collage',
  'front-rear-collage': 'listing.angle.frontRearCollage',
  unreviewed: 'listing.angle.unreviewed',
};

function vehicleLabel(listing: ListingCard, vehicle: VehicleDetail | null): string {
  return vehicleTitle([listing.brandName, listing.modelName, vehicle?.card.trimName, vehicle?.card.generation]);
}

function ListingDetailSkeleton({ label }: { label: string }) {
  return (
    <Skeleton label={label} className="listing-skeleton">
      <Skeleton decorative className="listing-ad">
        <Skeleton decorative className="listing-media" preset="gallery" count={4} />
        <Skeleton decorative className="listing-panel">
          <Skeleton decorative preset="text" count={2} className="listing-skeleton-chips" />
          <Skeleton decorative preset="text" count={1} className="listing-skeleton-title" />
          <Skeleton decorative preset="text" count={1} className="listing-skeleton-sub" />
          <Skeleton decorative preset="text" count={2} className="listing-skeleton-price" />
          <Skeleton decorative preset="text" count={1} className="listing-skeleton-note" />
          <Skeleton decorative preset="card" variant="kpi" count={3} className="listing-skeleton-specs" />
          <Skeleton decorative preset="text" count={1} className="listing-skeleton-trust" />
          <Skeleton decorative preset="text" count={1} className="listing-skeleton-primary" />
          <Skeleton decorative preset="text" count={3} className="listing-skeleton-tools" />
          <Skeleton decorative preset="text" count={1} className="listing-skeleton-note-small" />
          <Skeleton decorative preset="text" count={1} className="listing-skeleton-link" />
        </Skeleton>
      </Skeleton>
      <Skeleton decorative className="listing-facts">
        <Skeleton decorative preset="text" count={1} className="listing-skeleton-facts-title" />
        <Skeleton decorative preset="text" count={6} className="listing-skeleton-facts-grid" />
      </Skeleton>
    </Skeleton>
  );
}

export function ListingDetailPage() {
  const { reference = '' } = useParams();
  const { t, language } = useI18n();
  const serverListing = useServerData()?.listing;
  const servedFromHtml = Boolean(serverListing && serverListing.dto.reference === reference);
  const initialListing = servedFromHtml && serverListing ? mapListing(serverListing.dto) : null;
  const initialVehicle = servedFromHtml && serverListing?.vehicle ? serverListing.vehicle : null;
  // A prerendered listing (ADR-003) already carries data and vehicle specs; skip the
  // first client fetch until the route changes (SPA navigation).
  const skipInitialListingFetch = useRef(servedFromHtml);
  const skipInitialVehicleFetch = useRef(Boolean(initialVehicle));
  const [reloadKey, setReloadKey] = useState(0);
  const [state, setState] = useState<State>(() =>
    servedFromHtml && initialListing
      ? { key: `${reference}#0`, kind: 'ready', listing: initialListing }
      : { key: '', kind: 'loading' },
  );
  const [vehicleState, setVehicleState] = useState<{ id: string; detail: VehicleDetail } | null>(() =>
    initialListing && initialVehicle ? { id: initialListing.vehicleId, detail: initialVehicle } : null,
  );

  const requestKey = `${reference}#${reloadKey}`;
  // Derive loading instead of resetting state inside the effect (avoids cascading renders).
  const current: State = useMemo(
    () => (state.key === requestKey ? state : { key: requestKey, kind: 'loading' }),
    [state, requestKey],
  );

  useEffect(() => {
    if (skipInitialListingFetch.current) {
      skipInitialListingFetch.current = false;
      return;
    }

    const controller = new AbortController();

    fetchListing(reference, controller.signal)
      .then((listing) => {
        if (controller.signal.aborted) return;
        if (listing) setState({ key: requestKey, kind: 'ready', listing });
        else setState({ key: requestKey, kind: 'notfound' });
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setState({ key: requestKey, kind: 'error', message: cause instanceof Error ? cause.message : '' });
      });

    return () => controller.abort();
  }, [reference, requestKey]);

  const vehicleId = current.kind === 'ready' ? current.listing.vehicleId : null;
  const vehicle = vehicleState && vehicleState.id === vehicleId ? vehicleState.detail : null;

  useEffect(() => {
    if (!vehicleId) return;
    if (skipInitialVehicleFetch.current) {
      skipInitialVehicleFetch.current = false;
      return;
    }
    const controller = new AbortController();

    fetchVehicle(vehicleId, controller.signal)
      .then((detail) => {
        if (!controller.signal.aborted) setVehicleState({ id: vehicleId, detail });
      })
      .catch(() => {
        /* Specs are an enhancement; the listing still renders without them. */
      });

    return () => controller.abort();
  }, [vehicleId]);

  useEffect(() => {
    if (current.kind !== 'ready') return;
    // Client-side navigation/language switch: rebuild the same head the prerender injects
    // for this listing. The prerendered document already carries it, so hydration is a no-op.
    const origin = window.__VELORA_DATA__?.origin ?? window.location.origin;
    const head = buildListingSeoHead(origin, language, current.listing);
    const canonical = document.querySelector('link[rel="canonical"]')?.getAttribute('href') ?? null;
    if (document.documentElement.lang === language && canonical === head.canonical) return;
    applySeoHead(head);
  }, [current, language]);

  return (
    <main id="main-content" tabIndex={-1} className="shell listing-detail">
      <p>
        <Link className="listing-back" to="/catalog">← {t('detail.back')}</Link>
      </p>

      {current.kind === 'loading' ? (
        <ListingDetailSkeleton label={t('listing.loading')} />
      ) : current.kind === 'notfound' ? (
        <div className="state-box" role="alert">
          <p>{t('listing.notFound')}</p>
          <Link className="button button-primary" to="/catalog">{t('hero.cta.catalog')}</Link>
        </div>
      ) : current.kind === 'error' ? (
        <div className="state-box" role="alert">
          <p>{t('listing.error')}</p>
          {current.message ? <p className="muted-note">{current.message}</p> : null}
          <button type="button" className="button" onClick={() => setReloadKey((key) => key + 1)}>{t('listing.retry')}</button>
        </div>
      ) : (
        <ListingView key={current.listing.reference} listing={current.listing} vehicle={vehicle} />
      )}
    </main>
  );
}

function ListingView({ listing, vehicle }: { listing: ListingCard; vehicle: VehicleDetail | null }) {
  const { t, formatNumber } = useI18n();
  const navigate = useLocalizedNavigate();
  const { add, has, pendingId } = useCart();
  const addAction = useActionButton({ resetKey: listing.vehicleId });
  const discovery = useDiscovery();
  const [active, setActive] = useState(0);
  const [quoteFailed, setQuoteFailed] = useState(false);

  const images = listing.images.map((image) => ({ ...image, src: mediaUrl(image.file) }));
  const index = images.length === 0 ? 0 : Math.min(active, images.length - 1);
  const hero = images[index];
const heroImage = hero ? responsiveImage(hero.src) : null;

  const title = vehicleLabel(listing, vehicle);
  const priceAmount = listing.price.amount == null ? null : Number(listing.price.amount);
  const priceCurrency = listing.currency || listing.price.currency;

  const statusKey = statusKeys[listing.status];
  const statusText = statusKey ? t(statusKey) : listing.status;
  const typeKey = typeKeys[listing.type];
  const typeText = typeKey ? t(typeKey) : listing.type;
  const angleKey = hero && hero.angle !== 'unreviewed' ? angleKeys[hero.angle] : undefined;
  const angleText = angleKey ? t(angleKey) : null;

  const power = vehicle?.card.powerHp ?? (vehicle ? specNumber(vehicle, 'performance.power_hp') : null);
  const acceleration = vehicle ? specNumber(vehicle, 'performance.acceleration_0_100_s') : null;
  const fuel = vehicle ? enumLabel(vehicle.card.fuelType, t) : null;
  const hasSpecs = power != null || acceleration != null || fuel != null;

  const inCart = has(listing.vehicleId);
  const favoriteActive = discovery.favoriteIds.includes(listing.vehicleId);
  const compareActive = discovery.compareIds.includes(listing.vehicleId);
  const compareFull = discovery.compareIds.length >= MAX_COMPARE && !compareActive;

  function toggleFavoriteHere(): void {
    const addingFavorite = !favoriteActive;
    toggleFavoriteWithToast(listing.vehicleId, title);
    trackEngagement(addingFavorite ? 'Favorite' : 'Unfavorite', listing.vehicleId);
  }

  function toggleCompareHere(): void {
    toggleCompareWithToast(listing.vehicleId, title);
    trackEngagement('Compare', listing.vehicleId);
  }

  async function askPrice(): Promise<void> {
    if (inCart) {
      navigate('/cart');
      return;
    }
    setQuoteFailed(false);
    const ok = await add(listing.vehicleId);
    if (ok) navigate('/cart');
    else setQuoteFailed(true);
  }

  return (
    <>
      <article className="listing-ad">
        <section className="listing-media" aria-label={t('listing.gallery.label')}>
          <div className="listing-hero">
            {hero && heroImage ? (
              <img
                src={heroImage.src}
                srcSet={heroImage.srcSet}
                sizes="(max-width: 900px) 100vw, 720px"
                alt={hero.originalName || title}
                width={960}
                height={600}
                fetchPriority="high"
                decoding="async"
              />
            ) : (
              <div className="listing-hero-empty">{t('listing.noImage')}</div>
            )}
            {images.length > 1 ? (
              <>
                <span className="listing-counter">
                  {formatNumber(index + 1)} / {formatNumber(images.length)}
                </span>
                <button
                  type="button"
                  className="listing-nav is-prev"
                  aria-label={t('listing.gallery.prev')}
                  onClick={() => setActive((value) => (value - 1 + images.length) % images.length)}
                >‹</button>
                <button
                  type="button"
                  className="listing-nav is-next"
                  aria-label={t('listing.gallery.next')}
                  onClick={() => setActive((value) => (value + 1) % images.length)}
                >›</button>
              </>
            ) : null}
          </div>

          {hero ? (
            <p className="listing-caption">
              {angleText ? <span>{angleText}</span> : null}
              <span className={hero.verified ? 'listing-pill is-verified' : 'listing-pill is-unverified'}>
                {hero.verified ? t('listing.image.verified') : t('listing.image.unverified')}
              </span>
            </p>
          ) : null}

          {images.length > 1 ? (
            <div className="listing-thumbs" role="group" aria-label={t('listing.gallery.thumbs')}>
              {images.map((image, position) => {
                const thumb = responsiveImage(image.src, [320]);
                return (
                  <button
                    key={`${image.file}-${position}`}
                    type="button"
                    className={position === index ? 'listing-thumb is-active' : 'listing-thumb'}
                    aria-label={`${t('listing.gallery.thumbs')} ${formatNumber(position + 1)}`}
                    aria-pressed={position === index}
                    onClick={() => setActive(position)}
                  >
                    <img src={thumb.src} alt="" width={120} height={80} loading="lazy" decoding="async" />
                  </button>
                );
              })}
            </div>
          ) : null}
        </section>

        <section className="listing-panel" aria-labelledby="listing-title">
          <div className="listing-chips">
            <span className="listing-chip is-status">{statusText}</span>
            {listing.price.verified ? (
              <span className="listing-chip is-verified">{t('listing.priceVerified')}</span>
            ) : (
              <>
                <span className="listing-chip is-reference">{t('vehicle.priceLabel')}</span>
                <span className="listing-chip is-unverified">{t('vehicle.priceUnverified')}</span>
              </>
            )}
          </div>

          <h1 id="listing-title">{title}</h1>
          <p className="listing-sub">
            <span>{listing.reference}</span>
            {listing.modelYear != null ? <span>{formatNumber(listing.modelYear)}</span> : null}
            <span>{typeText}</span>
          </p>

          <div className="listing-price">
            <strong>
              <MoneyText
                amount={Number.isFinite(priceAmount) ? priceAmount : null}
                currency={priceCurrency}
                fallback={t('listing.priceOnRequest')}
              />
            </strong>
            <small>{listing.price.verified ? t('listing.priceVerified') : t('vehicle.priceLabel')}</small>
          </div>
          <p className="listing-note">{t('listing.priceNote')}</p>

          {hasSpecs ? (
            <dl className="listing-key-specs">
              {power != null ? (
                <div>
                  <dt>{t('listing.key.power')}</dt>
                  <dd>{formatNumber(power)} <small>{t('vehicle.powerUnit')}</small></dd>
                </div>
              ) : null}
              {acceleration != null ? (
                <div>
                  <dt>{t('listing.key.acceleration')}</dt>
                  <dd>{formatNumber(acceleration)} <small>{t('detail.unit.accel')}</small></dd>
                </div>
              ) : null}
              {fuel ? (
                <div>
                  <dt>{t('listing.key.fuel')}</dt>
                  <dd>{fuel}</dd>
                </div>
              ) : null}
            </dl>
          ) : null}

          <ul className="listing-trust">
            <li className={images.length > 0 ? 'is-yes' : 'is-no'}>
              {images.length > 0
                ? `${formatNumber(images.length)} ${images.length === 1 ? t('listing.trust.image') : t('listing.trust.images')}`
                : t('listing.trust.noImages')}
            </li>
            <li className={hasSpecs ? 'is-yes' : 'is-no'}>
              {hasSpecs ? t('listing.trust.specs') : t('listing.trust.specsMissing')}
            </li>
            <li className={listing.price.source ? 'is-yes' : 'is-no'}>
              {listing.price.source ? t('listing.trust.source') : t('listing.trust.sourceMissing')}
            </li>
          </ul>

          <div className="listing-cta">
            {listing.concept ? (
              <button type="button" className="button button-primary" disabled>{t('listing.conceptBlocked')}</button>
            ) : (
              <GlowButton
                type="button"
                appearance="classic"
                className={inCart ? 'is-added' : undefined}
                disabled={inCart && addAction.status === 'idle'}
                status={addAction.status}
                labels={{
                  loading: t('button.cart.loading'),
                  success: t('button.cart.success'),
                  error: t('button.cart.error')
                }}
                onClick={() => void addAction.run(() => add(listing.vehicleId))}
              >
                <span aria-hidden="true">{inCart ? '✓' : '+'}</span>
                {inCart ? t('cart.inCart') : t('cart.add')}
              </GlowButton>
            )}

            <div className="listing-tools">
              {listing.concept ? null : (
                <button
                  type="button"
                  className="button button-ghost"
                  disabled={pendingId === listing.vehicleId}
                  onClick={() => void askPrice()}
                >
                  {t('listing.quote')}
                </button>
              )}
              <button
                type="button"
                className={compareActive ? 'button button-ghost is-pressed' : 'button button-ghost'}
                aria-pressed={compareActive}
                disabled={compareFull}
                title={compareFull ? t('listing.compareMax') : undefined}
                onClick={toggleCompareHere}
              >
                <span aria-hidden="true">↔</span>
                {compareActive ? t('listing.compareRemove') : t('listing.compare')}
              </button>
              <button
                type="button"
                className={favoriteActive ? 'button button-ghost is-pressed' : 'button button-ghost'}
                aria-pressed={favoriteActive}
                onClick={toggleFavoriteHere}
              >
                <span aria-hidden="true">{favoriteActive ? '★' : '☆'}</span>
                {favoriteActive ? t('listing.favoriteRemove') : t('listing.favorite')}
              </button>
            </div>

            {quoteFailed ? (
              <p className="field-error" role="alert">{t('button.cart.error')}</p>
            ) : null}
            <p className="listing-note">{t('listing.quoteHint')}</p>
            {vehicle ? (
              <Link className="listing-vehicle-link" to={`/vehicles/${vehicle.card.seo.slug}`}>
                {t('listing.viewVehicle')} ←
              </Link>
            ) : null}
          </div>
        </section>
      </article>

      <section className="listing-facts" aria-labelledby="listing-facts-title">
        <h2 id="listing-facts-title">{t('listing.facts.title')}</h2>
        <dl>
          <div>
            <dt>{t('listing.fact.reference')}</dt>
            <dd className="listing-reference">{listing.reference}</dd>
          </div>
          <div>
            <dt>{t('listing.fact.type')}</dt>
            <dd>{typeText}</dd>
          </div>
          <div>
            <dt>{t('listing.fact.status')}</dt>
            <dd>{statusText}</dd>
          </div>
          {listing.modelYear != null ? (
            <div>
              <dt>{t('listing.fact.year')}</dt>
              <dd>{formatNumber(listing.modelYear)}</dd>
            </div>
          ) : null}
          {listing.markets.length > 0 ? (
            <div>
              <dt>{t('listing.fact.markets')}</dt>
              <dd>{listing.markets.join(' · ')}</dd>
            </div>
          ) : null}
          <div>
            <dt>{t('listing.fact.priceVerified')}</dt>
            <dd>{listing.price.verified ? t('listing.yes') : t('listing.no')}</dd>
          </div>
          {listing.price.verifiedBy ? (
            <div>
              <dt>{t('listing.fact.verifiedBy')}</dt>
              <dd>{listing.price.verifiedBy}</dd>
            </div>
          ) : null}
          {listing.price.source ? (
            <div className="is-wide">
              <dt>{t('listing.fact.source')}</dt>
              <dd className="listing-source" title={listing.price.source}>{listing.price.source}</dd>
            </div>
          ) : null}
        </dl>
      </section>
    </>
  );
}
