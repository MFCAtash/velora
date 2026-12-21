import type { ReactNode } from 'react';
import { useI18n } from '../../i18n/useI18n';
import { convertIndicativeAmount, useDisplayCurrency } from '../../currency/currencyStore';

interface MoneyTextProps {
  amount: number | null | undefined;
  /** ISO code of the amount as stored/returned by the API. */
  currency?: string | null;
  /** Show a verified / reference badge next to a priced amount. */
  verified?: boolean;
  showBadge?: boolean;
  /** Optional explicit content for a missing amount; defaults to "price on request". */
  fallback?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

/**
 * One consistent price presentation across cards, detail pages and admin.
 * The amount always stays in the API currency unless the visitor explicitly
 * picked an indicative display currency in display preferences.
 */
export function MoneyText({
  amount,
  currency,
  verified = false,
  showBadge = false,
  fallback,
  size = 'md',
  className
}: MoneyTextProps) {
  const { t, formatNumber } = useI18n();
  const { displayCurrency } = useDisplayCurrency();
  const sourceCurrency = (currency ?? 'USD').toUpperCase();

  let shownAmount = amount ?? null;
  let shownCurrency = sourceCurrency;
  let approximate = false;

  if (typeof amount === 'number' && Number.isFinite(amount)) {
    const converted = convertIndicativeAmount(amount, sourceCurrency, displayCurrency);
    if (converted != null) {
      shownAmount = Math.round(converted * 100) / 100;
      shownCurrency = displayCurrency;
      approximate = true;
    }
  }

  const classes = ['money-text', `money-${size}`, approximate ? 'is-approx' : '', className]
    .filter(Boolean)
    .join(' ');

  if (shownAmount == null) {
    return (
      <span className={classes}>
        <span className="money-fallback">{fallback ?? t('vehicle.priceOnRequest')}</span>
      </span>
    );
  }

  return (
    <span
      className={classes}
      title={approximate ? t('money.approxTitle') : undefined}
      data-approximate={approximate ? 'true' : undefined}
    >
      <span className="money-figure" dir="auto">
        {approximate ? <span className="money-approx-mark" aria-hidden="true">~</span> : null}
        {formatNumber(shownAmount)}
      </span>{' '}
      <span className="money-currency">{shownCurrency}</span>
      {approximate ? <span className="visually-hidden"> ({t('money.approx')})</span> : null}
      {showBadge ? (
        <span className={`price-badge ${verified ? 'is-verified' : 'is-reference'}`}>
          {verified ? t('marketplace.price.verified') : t('marketplace.price.reference')}
        </span>
      ) : null}
    </span>
  );
}

/** Alias kept for consumers that refer to the price component by its short name. */
export const PriceTag = MoneyText;
