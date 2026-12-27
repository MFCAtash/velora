import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ApiError, api, type PublicArticleDto } from '../../api/sdk';
import { useI18n } from '../../i18n/useI18n';
import { Link } from '../../i18n/LocalizedLink';
import { readSavedArticle, type SavedOfflinePackMeta } from '../../offline/offlinePackStore';
import { applySeoHead } from '../../ssr/clientHead';
import { buildArticleSeoHead, buildSeoHead } from '../../ssr/seo';
import { useServerData } from '../../ssr/serverData';
import { ArticleBlocks } from './ArticleBlocks';

type ReaderState =
  | { kind: 'loading' }
  | { kind: 'notfound' }
  | { kind: 'failed'; offlineUnavailable: boolean }
  | { kind: 'ready'; article: PublicArticleDto; offlineMeta: SavedOfflinePackMeta | null };

/**
 * Public article reader (C1 + C3). Reads the locale from the URL through `useI18n`, renders
 * allowlisted structured blocks as text-only React elements, tracks reading progress, and
 * falls back to an explicitly saved offline copy when the network request fails. SEO head is
 * applied from the fetched article payload (Article JSON-LD, canonical, alternates).
 */
export function ArticleReaderPage() {
  const { slug = '' } = useParams();
  const { t, language, formatDate, formatNumber } = useI18n();
  const serverArticle = useServerData()?.article?.article;
  const seededArticle =
    serverArticle && serverArticle.slug === slug && serverArticle.locale === language
      ? serverArticle
      : null;
  const skipInitialLoad = useRef(Boolean(seededArticle));
  const [state, setState] = useState<ReaderState>(
    seededArticle ? { kind: 'ready', article: seededArticle, offlineMeta: null } : { kind: 'loading' }
  );
  const [reloadKey, setReloadKey] = useState(0);
  const [progress, setProgress] = useState(0);
  const articleRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (skipInitialLoad.current) {
      skipInitialLoad.current = false;
      return;
    }

    const controller = new AbortController();
    let cancelled = false;

    async function load(): Promise<void> {
      try {
        const article = await api.getPublicArticle(slug, language, controller.signal);
        if (!cancelled) setState({ kind: 'ready', article, offlineMeta: null });
      } catch (error) {
        if (cancelled || controller.signal.aborted) return;
        const saved = await readSavedArticle(language, slug);
        if (cancelled) return;
        if (saved) {
          setState({ kind: 'ready', article: saved.article, offlineMeta: saved.meta });
          return;
        }
        if (error instanceof ApiError && error.status === 404) {
          setState({ kind: 'notfound' });
          return;
        }
        const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
        setState({ kind: 'failed', offlineUnavailable: offline });
      }
    }

    void load();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [slug, language, reloadKey]);

  const article = state.kind === 'ready' ? state.article : null;

  // SEO: noindex index fallback while loading/failed, real Article head once loaded.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const origin = window.__VELORA_DATA__?.origin ?? window.location.origin;
    if (state.kind === 'ready') {
      applySeoHead(buildArticleSeoHead(origin, language, state.article));
    } else {
      applySeoHead(buildSeoHead(`/articles/${encodeURIComponent(slug)}`, origin, language, null));
    }
  }, [state, language, slug]);

  useEffect(() => {
    if (!article) return;
    let frame = 0;
    const update = (): void => {
      frame = 0;
      const node = articleRef.current;
      if (!node) return;
      const rect = node.getBoundingClientRect();
      const total = rect.height - window.innerHeight;
      if (total <= 0) {
        setProgress(1);
        return;
      }
      const scrolled = -rect.top;
      setProgress(Math.min(1, Math.max(0, scrolled / total)));
    };
    const schedule = (): void => {
      if (frame === 0) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      if (frame !== 0) window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [article]);

  const retry = () => {
    setState({ kind: 'loading' });
    setReloadKey((key) => key + 1);
  };

  const percent = Math.round(progress * 100);

  return (
    <main id="main-content" tabIndex={-1} className="shell articles-page article-reader-page">
      {article ? (
        <div
          className="article-progress"
          role="progressbar"
          aria-label={t('articles.progress')}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
        >
          <span style={{ width: `${percent}%` }} />
        </div>
      ) : null}

      <p className="article-back">
        <Link className="link-button" to="/articles">{t('articles.back')}</Link>
      </p>

      {state.kind === 'loading' ? (
        <div className="state-box" role="status">
          <p>{t('articles.loading')}</p>
        </div>
      ) : state.kind === 'notfound' ? (
        <div className="state-box" role="alert">
          <p>{t('articles.notFound')}</p>
          <Link className="button button-primary" to="/articles">{t('articles.back')}</Link>
        </div>
      ) : state.kind === 'failed' ? (
        <div className="state-box" role="alert">
          <p>{state.offlineUnavailable ? t('articles.offlineUnavailable') : t('articles.loadFailed')}</p>
          <button type="button" className="button" onClick={retry}>{t('articles.retry')}</button>
        </div>
      ) : (
        <article className="article-document" lang={state.article.locale === 'fa' ? 'fa' : 'en'} dir={state.article.locale === 'fa' ? 'rtl' : 'ltr'}>
          <header className="article-head">
            <h1>{state.article.title}</h1>
            {state.article.summary ? <p className="page-lead">{state.article.summary}</p> : null}
            <p className="article-card-meta">
              <span>{t('articles.readingTime', { count: formatNumber(state.article.readingMinutes) })}</span>
              <span>{t('articles.updated', { date: formatDate(state.article.updatedAt) })}</span>
              <span>{t('articles.depth', { depth: state.article.readingDepth })}</span>
            </p>
            {state.offlineMeta ? (
              <p className="article-offline-notice" role="status">
                {t('articles.offlineNotice', {
                  version: state.offlineMeta.version,
                  date: formatDate(state.offlineMeta.expiresAt),
                })}
              </p>
            ) : null}
          </header>
          <div ref={articleRef}>
            <ArticleBlocks blocks={state.article.blocks} />
          </div>
        </article>
      )}
    </main>
  );
}
