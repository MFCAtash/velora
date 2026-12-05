import { LanguageSwitch } from '../i18n/LanguageSwitch';
import { useI18n } from '../i18n/useI18n';

export function Header() {
  const { t } = useI18n();

  return (
    <header className="site-header">
      <div className="shell header-inner">
        <a className="brand-mark" href="/" aria-label={t('header.home')}>
          <span className="brand-glyph" aria-hidden="true">
            V
          </span>
          <span className="brand-text">
            <strong>{t('app.name')}</strong>
            <small>{t('app.tagline')}</small>
          </span>
        </a>
        <nav className="site-nav" aria-label={t('header.nav.aria')}>
          <a href="#catalog">{t('header.nav.catalog')}</a>
          <a href="#brands">{t('header.nav.brands')}</a>
          <a href="#about">{t('header.nav.about')}</a>
        </nav>
        <LanguageSwitch />
      </div>
    </header>
  );
}
