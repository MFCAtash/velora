import { displayCurrencies, useDisplayCurrency } from '../../currency/currencyStore';
import { useI18n } from '../../i18n/useI18n';

/**
 * Local display-currency selector. `source` keeps every price in the API
 * currency; other choices show an approximate converted amount. It is not an
 * FX service or a settlement preference.
 */
export function CurrencySwitcher({ className }: { className?: string }) {
  const { t } = useI18n();
  const { displayCurrency, setDisplayCurrency } = useDisplayCurrency();

  return (
    <div className={className ? `currency-switcher ${className}` : 'currency-switcher'}>
      <div className="currency-segment" role="group" aria-label={t('preference.currency')}>
        {displayCurrencies.map((currency) => (
          <button
            key={currency}
            type="button"
            data-currency-option={currency}
            className={displayCurrency === currency ? 'is-active' : undefined}
            aria-pressed={displayCurrency === currency}
            onClick={() => setDisplayCurrency(currency)}
          >
            {currency === 'source' ? t('currency.source') : currency}
          </button>
        ))}
      </div>
      <p className="pref-hint">{t('preference.currencyHint')}</p>
    </div>
  );
}
