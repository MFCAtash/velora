import { useEffect, useRef, useState } from 'react';
import { api, type PublicArticleSummaryDto } from '../../api/sdk';
import { useI18n } from '../../i18n/useI18n';
import { Link } from '../../i18n/LocalizedLink';
import { useServerData } from '../../ssr/serverData';
import { useStaticSeoHead } from '../../ssr/useStaticSeoHead';

type ArticlesState =
  | { kind: 'loading' }
  | { kind: 'failed' }
  | { kind: 'ready'; items: PublicArticleSummaryDto[] };

/**
 * Public editorial article list (C1, content.articles). Copy and cards come from the Content
 * API only; the page renders loading, empty, failed-with-retry and ready states honestly.
 */
export function ArticlesPage() {
  const { t, language, formatDate, formatNumber } = useI18n();
  useStaticSeoHead();
  const serverArticles = useServerData()?.articles;
  const skipInitialFetch = useRef(Boolean(serverArticles));
  const [state, setState] = useState<ArticlesState>(
    serverArticles ? { kind: 'ready', items: serverArticles.items } : { kind: 'loading' }
  );
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (skipInitialFetch.current) {
      skipInitialFetch.current = false;
      return;
    }

    const controller = new AbortController();
    api
      .listPublicArticles({ locale: language, page: 1, pageSize: 20 }, controller.signal)
      .then((page) => {
        if (!controller.signal.aborted) setState({ kind: 'ready', items: page.items });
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

  return (
    <main id="main-content" tabIndex={-1} className="shell articles-page">
      <header className="page-head">
        <p className="hero-kicker">{t('header.nav.articles')}</p>
        <h1>{t('articles.title')}</h1>
        <p className="page-lead">{t('articles.subtitle')}</p>
      </header>

      {state.kind === 'loading' ? (
        <div className="state-box" role="status">
          <p>{t('articles.loading')}</p>
        </div>
      ) : state.kind === 'failed' ? (
        <div className="state-box" role="alert">
          <p>{t('articles.failed')}</p>
          <button type="button" className="button" onClick={retry}>
            {t('articles.retry')}
          </button>
        </div>
      ) : state.items.length === 0 ? (
        <div className="state-box">
          <p>{t('articles.empty')}</p>
        </div>
      ) : (
        <ul className="article-list-grid">
          {state.items.map((article) => (
            <li key={article.id} className="article-card">
              <h2>
                <Link to={`/articles/${encodeURIComponent(article.slug)}`}>{article.title}</Link>
              </h2>
              {article.summary ? <p className="article-card-summary">{article.summary}</p> : null}
              <p className="article-card-meta">
                <span>{t('articles.readingTime', { count: formatNumber(article.readingMinutes) })}</span>
                <span>{t('articles.updated', { date: formatDate(article.updatedAt) })}</span>
              </p>
              <Link className="button button-ghost" to={`/articles/${encodeURIComponent(article.slug)}`}>
                {t('articles.readMore')}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
