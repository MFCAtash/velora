import { useI18n } from '../../i18n/useI18n';

/**
 * Keyboard escape hatch past the header navigation. Visually hidden until focused, then
 * shown above the sticky header. Every page renders `<main id="main-content">` as the target.
 */
export function SkipLink() {
  const { t } = useI18n();
  return (
    <a className="skip-link" href="#main-content">
      {t('a11y.skipToContent')}
    </a>
  );
}
