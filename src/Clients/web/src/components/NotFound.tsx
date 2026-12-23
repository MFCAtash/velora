import { Link } from '../i18n/LocalizedLink';
import { useI18n } from '../i18n/useI18n';
import { useStaticSeoHead } from '../ssr/useStaticSeoHead';

export function NotFound() {
  const { t } = useI18n();
  useStaticSeoHead();
  return (
    <main id="main-content" tabIndex={-1} className="state-box shell" role="alert">
      <h1>404</h1>
      <p>{t('notFound.body')}</p>
      <Link className="button" to="/">
        {t('notFound.home')}
      </Link>
    </main>
  );
}
