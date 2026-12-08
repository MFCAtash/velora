import { Link } from 'react-router-dom';
import { BrandMark } from './BrandMark';
import { ThemeSwitcher } from './ThemeSwitcher';
import { useDiscovery } from '../discovery/discoveryStore';
import { LanguageSwitch } from '../i18n/LanguageSwitch';
import { useI18n } from '../i18n/useI18n';

export function Header() {
  const { t } = useI18n();
  const discovery = useDiscovery();

  return (
    <header className="site-header">
      <div className="shell header-inner">
        <Link className="brand-mark" to="/" aria-label={t('header.home')}>
          <span className="brand-glyph">
            <BrandMark className="brand-glyph-svg" />
          </span>
          <span className="brand-text">
            <strong>{t('app.name')}</strong>
            <small>{t('app.tagline')}</small>
          </span>
        </Link>
        <nav className="site-nav" aria-label={t('header.nav.aria')}>
          <Link to="/#catalog">{t('header.nav.catalog')}</Link>
          <Link to="/compare">
            {t('discovery.compare')}
            {discovery.compareIds.length > 0 ? ` (${discovery.compareIds.length})` : ''}
          </Link>
          <Link to="/favorites">
            {t('discovery.favorites')}
            {discovery.favoriteIds.length > 0 ? ` (${discovery.favoriteIds.length})` : ''}
          </Link>
          <Link to="/garage">{t('garage.title')}</Link>
          <Link to="/alerts">{t('alerts.title')}</Link>
          <Link to="/#brands">{t('header.nav.brands')}</Link>
          <Link to="/#about">{t('header.nav.about')}</Link>
        </nav>
        <div className="header-controls">
          <ThemeSwitcher />
          <LanguageSwitch />
        </div>
      </div>
    </header>
  );
}
