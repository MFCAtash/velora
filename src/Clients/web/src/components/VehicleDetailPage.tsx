import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { fetchVehicleBySlug, type VehicleDetail } from '../api/catalog';
import { Header } from './Header';

type State =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'notfound' }
  | { kind: 'ready'; detail: VehicleDetail };

export function VehicleDetailPage() {
  const { slug = '' } = useParams();
  const [state, setState] = useState<State>({ kind: 'loading' });

  useEffect(() => {
    const controller = new AbortController();

    fetchVehicleBySlug(slug, controller.signal)
      .then((detail) => setState({ kind: 'ready', detail }))
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        const message = cause instanceof Error ? cause.message : 'Unknown error';
        if (message.includes('404')) setState({ kind: 'notfound' });
        else setState({ kind: 'error', message });
      });

    return () => controller.abort();
  }, [slug]);

  // SEO (honest reference-only data).
  useEffect(() => {
    if (state.kind !== 'ready') return;
    const { card } = state.detail;
    document.title = `${card.seo.title} | VELORA`;
    setMeta('description', card.seo.description);
    setCanonical(`/vehicles/${card.seo.slug}`);
  }, [state]);

  return (
    <>
      <Header />
      <main className="shell vehicle-detail">
        <p>
          <Link to="/">← Back</Link>
        </p>

        {state.kind === 'loading' ? (
          <div className="state-box" role="status">Loading…</div>
        ) : state.kind === 'notfound' ? (
          <div className="state-box" role="alert">
            <p>Vehicle not found.</p>
            <Link className="button" to="/">Back to catalog</Link>
          </div>
        ) : state.kind === 'error' ? (
          <div className="state-box" role="alert">
            <p>Could not load this vehicle. {state.message}</p>
          </div>
        ) : (
          <VehicleDetailView detail={state.detail} />
        )}
      </main>
    </>
  );
}

function VehicleDetailView({ detail }: { detail: VehicleDetail }) {
  const { card, specs, provenance, media } = detail;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Vehicle',
    name: card.seo.title,
    brand: { '@type': 'Brand', name: card.brandName },
    model: card.modelName,
    vehicleModelDate: String(card.modelYear),
    bodyType: card.bodyType,
    fuelType: card.fuelType,
    image: media.map((m) => m.src),
  };

  return (
    <article>
      <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>

      <h1>{card.brandName} {card.modelName}{card.trimName ? ` ${card.trimName}` : ''}</h1>
      <p className="muted">
        {card.modelYear} · {card.bodyType} · {card.fuelType} · {card.drivetrain} · {card.transmission}
        {card.generation ? ` · ${card.generation}` : ''}
      </p>
      <p><strong>Verification:</strong> {card.verificationStatus}{card.isConcept ? ' · Concept (not sellable)' : ''}</p>

      {media.length > 0 ? (
        <div className="vehicle-gallery">
          {media.map((m, i) => (
            <figure key={i}>
              <img src={m.src} alt={m.alt} loading="lazy" width={640} height={420} />
              <figcaption>{m.verified ? 'human-verified' : 'not verified'}</figcaption>
            </figure>
          ))}
        </div>
      ) : (
        <p className="state-box">No verified image available.</p>
      )}

      <h2>Reference price</h2>
      <p>{card.price.amount == null ? 'Price on request' : `${card.price.amount} ${card.price.currency}`}</p>
      <p className="muted">
        Catalog has no price (ADR-006); reference-only, not a verified sale price. See Commerce listings.
        {' '}<Link to={`/listings/${card.id}`}>View listing</Link>
      </p>

      <h2>Specifications (reference)</h2>
      <pre className="spec-json">{JSON.stringify(specs, null, 2)}</pre>

      <h2>Provenance</h2>
      <pre className="spec-json">{JSON.stringify(provenance, null, 2)}</pre>
    </article>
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

function setCanonical(path: string) {
  let el = document.querySelector('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', `${window.location.origin}${path}`);
}
