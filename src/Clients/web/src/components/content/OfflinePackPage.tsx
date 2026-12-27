import { useEffect, useRef, useState } from 'react';
import { api, type OfflinePackDto } from '../../api/sdk';
import { useI18n } from '../../i18n/useI18n';
import type { MessageKey } from '../../i18n/messages';
import {
  deleteSavedOfflinePack,
  ensureOfflinePackLoaded,
  isOfflinePackSupported,
  isPackExpired,
  packSizeBytes,
  refreshOfflinePackMeta,
  saveOfflinePack,
  useOfflinePack,
} from '../../offline/offlinePackStore';
import { useHydrated } from '../../ssr/useHydrated';
import { useServerData } from '../../ssr/serverData';
import { useStaticSeoHead } from '../../ssr/useStaticSeoHead';

type PackState =
  | { kind: 'loading' }
  | { kind: 'failed' }
  | { kind: 'ready'; pack: OfflinePackDto | null };

/**
 * Explicit opt-in Offline Public Pack manager (C3, ADR-035, `content.offline-pack`).
 *
 * The page previews the current public pack, and only after the visitor presses the opt-in
 * button is the payload stored in the dedicated `velora-offline-pack-*` Cache Storage bucket.
 * Nothing here touches Web Storage/IndexedDB, and `/api/*` responses are never cached.
 */
export function OfflinePackPage() {
  const { t, language, formatDate, formatDateTime, formatNumber } = useI18n();
  useStaticSeoHead();
  const saved = useOfflinePack();
  const serverPack = useServerData()?.offlinePack?.pack;
  const seededPack = serverPack && serverPack.locale === language ? serverPack : null;
  const skipInitialFetch = useRef(Boolean(seededPack));
  const [state, setState] = useState<PackState>(
    seededPack ? { kind: 'ready', pack: seededPack } : { kind: 'loading' }
  );
  const [reloadKey, setReloadKey] = useState(0);
  const [busy, setBusy] = useState<'save' | 'delete' | null>(null);
  const [notice, setNotice] = useState<MessageKey | null>(null);
  const [error, setError] = useState<MessageKey | null>(null);
  // Capability detection only runs in the browser after hydration; `null` keeps the server
  // markup and first client render identical (no false "unsupported" flash).
  const hydrated = useHydrated();
  const supported: boolean | null = hydrated ? isOfflinePackSupported() : null;

  useEffect(() => {
    void ensureOfflinePackLoaded();
  }, []);

  useEffect(() => {
    if (skipInitialFetch.current) {
      skipInitialFetch.current = false;
      return;
    }

    const controller = new AbortController();
    api
      .getOfflinePack(language, controller.signal)
      .then((pack) => {
        if (!controller.signal.aborted) setState({ kind: 'ready', pack });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ kind: 'failed' });
      });
    return () => controller.abort();
  }, [language, reloadKey]);

  const retry = () => {
    setState({ kind: 'loading' });
    setReloadKey((key) => key + 1);
  };

  async function handleSave(): Promise<void> {
    if (supported !== true) return;
    setBusy('save');
    setNotice(null);
    setError(null);
    try {
      const pack = state.kind === 'ready' && state.pack ? state.pack : await api.getOfflinePack(language);
      await saveOfflinePack(pack);
      setNotice('offline.saved');
    } catch (cause) {
      const code = cause instanceof Error ? cause.message : '';
      setError(code === 'offline.unsupported' ? 'offline.unsupported' : 'offline.failed');
    } finally {
      setBusy(null);
    }
  }

  async function handleDelete(): Promise<void> {
    setBusy('delete');
    setNotice(null);
    setError(null);
    try {
      await deleteSavedOfflinePack();
      await refreshOfflinePackMeta();
      setNotice('offline.deleted');
    } catch {
      setError('offline.failed');
    } finally {
      setBusy(null);
    }
  }

  const preview = state.kind === 'ready' ? state.pack : null;
  const savedMeta = saved.meta;
  const savedExpired = savedMeta ? isPackExpired(savedMeta) : false;
  const previewSize = preview ? packSizeBytes(preview) : 0;

  return (
    <main id="main-content" tabIndex={-1} className="shell articles-page offline-page">
      <header className="page-head">
        <p className="hero-kicker">{t('header.nav.offline')}</p>
        <h1>{t('offline.title')}</h1>
        <p className="page-lead">{t('offline.subtitle')}</p>
      </header>

      {supported === false ? (
        <div className="state-box" role="alert">
          <p>{t('offline.unsupported')}</p>
        </div>
      ) : null}

      {notice ? <p className="offline-notice" role="status">{t(notice)}</p> : null}
      {error ? <p className="offline-notice is-error" role="alert">{t(error)}</p> : null}

      <section className="offline-card" aria-labelledby="offline-saved-title">
        <h2 id="offline-saved-title">{t('offline.savedTitle')}</h2>
        {saved.status === 'idle' && savedMeta === null ? (
          <p className="muted-note" role="status">{t('offline.loading')}</p>
        ) : savedMeta ? (
          <>
            {savedExpired ? (
              <p className="offline-notice is-error" role="alert">{t('offline.expired')}</p>
            ) : (
              <p className="offline-ready" role="status">{t('offline.ready')}</p>
            )}
            <dl className="offline-meta">
              <div>
                <dt>{t('offline.version')}</dt>
                <dd>
                  {savedMeta.version}
                  {savedExpired ? <span className="offline-badge">{t('offline.expiredBadge')}</span> : null}
                </dd>
              </div>
              <div>
                <dt>{t('offline.generatedAt')}</dt>
                <dd>{formatDateTime(savedMeta.generatedAt)}</dd>
              </div>
              <div>
                <dt>{t('offline.expiresAt')}</dt>
                <dd>{formatDateTime(savedMeta.expiresAt)}</dd>
              </div>
              <div>
                <dt>{t('offline.articleCount')}</dt>
                <dd>{formatNumber(savedMeta.articleCount)}</dd>
              </div>
              <div>
                <dt>{t('offline.size')}</dt>
                <dd>{`${formatNumber(Math.max(1, Math.round(savedMeta.sizeBytes / 1024)))} ${t('offline.sizeUnit')}`}</dd>
              </div>
            </dl>
          </>
        ) : (
          <p className="muted-note">{t('offline.none')}</p>
        )}
        <p className="muted-note">{t('offline.optInHint')}</p>
      </section>

      <section className="offline-card" aria-labelledby="offline-available-title">
        <h2 id="offline-available-title">{t('offline.version')}</h2>
        {state.kind === 'loading' ? (
          <p className="muted-note" role="status">{t('offline.loading')}</p>
        ) : state.kind === 'failed' ? (
          <div className="state-box" role="alert">
            <p>{t('offline.failed')}</p>
            <button type="button" className="button" onClick={retry}>{t('offline.retry')}</button>
          </div>
        ) : preview ? (
          <dl className="offline-meta">
            <div>
              <dt>{t('offline.version')}</dt>
              <dd>{preview.version}</dd>
            </div>
            <div>
              <dt>{t('offline.generatedAt')}</dt>
              <dd>{formatDateTime(preview.generatedAt)}</dd>
            </div>
            <div>
              <dt>{t('offline.expiresAt')}</dt>
              <dd>{formatDate(preview.expiresAt)}</dd>
            </div>
            <div>
              <dt>{t('offline.articleCount')}</dt>
              <dd>{formatNumber(preview.articles.length)}</dd>
            </div>
            <div>
              <dt>{t('offline.size')}</dt>
              <dd>{`${formatNumber(Math.max(1, Math.round(previewSize / 1024)))} ${t('offline.sizeUnit')}`}</dd>
            </div>
          </dl>
        ) : null}

        <div className="offline-actions">
          <button
            type="button"
            className="button button-primary"
            disabled={supported !== true || busy !== null || state.kind !== 'ready'}
            onClick={() => void handleSave()}
          >
            {savedMeta ? t('offline.refresh') : t('offline.optIn')}
          </button>
          {savedMeta ? (
            <button
              type="button"
              className="button button-ghost"
              disabled={busy !== null}
              onClick={() => void handleDelete()}
            >
              {t('offline.delete')}
            </button>
          ) : null}
        </div>
      </section>

      <p className="muted-note offline-notes">{t('offline.notes')}</p>
    </main>
  );
}
