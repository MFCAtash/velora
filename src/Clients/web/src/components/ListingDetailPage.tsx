import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { fetchListing, type ListingCard } from '../api/listings';
import { Header } from './Header';

type State =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'notfound' }
  | { kind: 'ready'; listing: ListingCard };

export function ListingDetailPage() {
  const { reference = '' } = useParams();
  const [state, setState] = useState<State>({ kind: 'loading' });

  useEffect(() => {
    const controller = new AbortController();

    fetchListing(reference, controller.signal)
      .then((listing) => setState(listing ? { kind: 'ready', listing } : { kind: 'notfound' }))
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setState({ kind: 'error', message: cause instanceof Error ? cause.message : 'Unknown error' });
      });

    return () => controller.abort();
  }, [reference]);

  useEffect(() => {
    if (state.kind === 'ready') document.title = `${state.listing.reference} | VELORA`;
  }, [state]);

  return (
    <>
      <Header />
      <main className="shell vehicle-detail">
        <p><Link to="/">← Back</Link></p>

        {state.kind === 'loading' ? (
          <div className="state-box" role="status">Loading…</div>
        ) : state.kind === 'notfound' ? (
          <div className="state-box" role="alert">
            <p>Listing not found.</p>
            <Link className="button" to="/">Back</Link>
          </div>
        ) : state.kind === 'error' ? (
          <div className="state-box" role="alert"><p>Could not load listing. {state.message}</p></div>
        ) : (
          <ListingView listing={state.listing} />
        )}
      </main>
    </>
  );
}

function ListingView({ listing }: { listing: ListingCard }) {
  return (
    <article>
      <h1>{listing.brandName} {listing.modelName}</h1>
      <p className="muted">{listing.reference} · {listing.modelYear ?? ''} · {listing.currency}</p>
      <p>
        <strong>Status:</strong> {listing.status} · <strong>Type:</strong> {listing.type} ·{' '}
        <strong>Sellable:</strong> {String(listing.sellable)}
        {listing.concept ? ' · Concept' : ''}
      </p>

      <h2>Price (reference)</h2>
      <p>{listing.price.amount == null ? 'Price on request' : `${listing.price.amount} ${listing.price.currency}`}</p>
      <p className="muted">
        verified={String(listing.price.verified)} · isEstimated={String(listing.price.isEstimated)} ·{' '}
        sellable={String(listing.price.sellable)} · source={listing.price.source ?? '—'}
      </p>

      <h2>Readiness</h2>
      <p>{listing.readinessStatus} · canActivate={String(listing.activation.canActivate)}</p>
      {listing.activation.reasons.length > 0 ? (
        <ul>{listing.activation.reasons.map((r, i) => <li key={i}>{r}</li>)}</ul>
      ) : null}

      <h2>Images</h2>
      {listing.images.length > 0 ? (
        <div className="vehicle-gallery">
          {listing.images.map((img, i) => (
            <figure key={i}>
              <img src={img.file} alt={listing.brandName + ' ' + listing.modelName} loading="lazy" width={640} height={420} />
              <figcaption>{img.verified ? 'human-verified' : 'not verified'} · {img.angle}</figcaption>
            </figure>
          ))}
        </div>
      ) : (
        <p className="state-box">No image available.</p>
      )}

      <p><Link className="button" to={`/vehicles/${listing.vehicleId}`}>View vehicle</Link></p>
    </article>
  );
}
