import { useI18n } from './useI18n';

export function LanguageSwitch() {
  const { language, setLanguage, t } = useI18n();

  return (
    <div className="lang-switch" role="group" aria-label={t('header.language.aria')}>
      <button
        type="button"
        className={language === 'fa' ? 'is-active' : undefined}
        aria-pressed={language === 'fa'}
        onClick={() => setLanguage('fa')}
      >
        {t('header.language.fa')}
      </button>
      <button
        type="button"
        className={language === 'en' ? 'is-active' : undefined}
        aria-pressed={language === 'en'}
        onClick={() => setLanguage('en')}
      >
        {t('header.language.en')}
      </button>
    </div>
  );
}
