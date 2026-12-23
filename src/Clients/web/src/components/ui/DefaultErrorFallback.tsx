import { useI18n } from '../../i18n/useI18n';

/** Localized fallback rendered inside `I18nProvider` (ErrorBoundary sits under it in bootstrap). */
export function DefaultErrorFallback({ onRetry }: { onRetry: () => void }) {
  const { t } = useI18n();
  return (
    <main id="main-content" tabIndex={-1} className="state-box" role="alert">
      <h1>{t('error.title')}</h1>
      <p>{t('error.body')}</p>
      <button type="button" className="button" onClick={onRetry}>
        {t('error.retry')}
      </button>
    </main>
  );
}
