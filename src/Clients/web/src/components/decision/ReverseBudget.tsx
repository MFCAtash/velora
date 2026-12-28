import { useMemo, useState } from 'react';
import { useI18n } from '../../i18n/useI18n';
import {
  computeReverseBudget,
  DEFAULT_REVERSE_BUDGET,
  type ReverseBudgetInput
} from '../../decision/compareDecision';
import { Input } from '../ui/Input';

function parseNumber(raw: string): number {
  if (raw.trim() === '') return 0;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Reverse budget (F6A): turns a monthly payment into a price ceiling and shows the
 * sensitivity band for a ±2 percentage-point change in the annual rate. Invalid input
 * produces no number and an explicit explanation instead of a misleading ceiling.
 */
export function ReverseBudget() {
  const { t, formatNumber } = useI18n();
  const [input, setInput] = useState<ReverseBudgetInput>(() => ({ ...DEFAULT_REVERSE_BUDGET }));
  const result = useMemo(() => computeReverseBudget(input), [input]);

  function update(key: keyof ReverseBudgetInput, raw: string): void {
    setInput((previous) => ({ ...previous, [key]: parseNumber(raw) }));
  }

  return (
    <div className="decision-panel decision-budget">
      <h3>{t('decision.compare.budgetTitle')}</h3>
      <p className="decision-note">{t('decision.compare.budgetNote')}</p>

      <div className="decision-form-grid">
        <Input
          id="decision-budget-monthly"
          type="number"
          inputMode="decimal"
          min={0}
          step={50}
          label={t('decision.compare.budget.monthly')}
          value={input.monthlyPayment}
          onChange={(event) => update('monthlyPayment', event.target.value)}
        />
        <Input
          id="decision-budget-down"
          type="number"
          inputMode="decimal"
          min={0}
          step={500}
          label={t('decision.compare.budget.down')}
          value={input.downPayment}
          onChange={(event) => update('downPayment', event.target.value)}
        />
        <Input
          id="decision-budget-rate"
          type="number"
          inputMode="decimal"
          min={0}
          max={60}
          step={0.5}
          label={t('decision.compare.budget.rate')}
          value={input.annualRatePct}
          onChange={(event) => update('annualRatePct', event.target.value)}
        />
        <Input
          id="decision-budget-months"
          type="number"
          inputMode="numeric"
          min={1}
          max={120}
          step={1}
          label={t('decision.compare.budget.months')}
          value={input.months}
          onChange={(event) => update('months', event.target.value)}
        />
      </div>
      <p className="decision-note">{t('decision.compare.budget.currencyNote')}</p>

      {result.maxPrice == null ? (
        <p className="decision-warning">{t('decision.compare.budget.invalid')}</p>
      ) : (
        <dl className="decision-metrics">
          <div>
            <dt>{t('decision.compare.budget.maxPrice')}</dt>
            <dd>
              <strong>{formatNumber(result.maxPrice)}</strong>
            </dd>
          </div>
          <div>
            <dt>{t('decision.compare.budget.principal')}</dt>
            <dd>{result.principal == null ? t('decision.missingValue') : formatNumber(result.principal)}</dd>
          </div>
          <div>
            <dt>{t('decision.compare.budget.rangeLabel')}</dt>
            <dd>
              {result.low == null || result.high == null
                ? t('decision.missingValue')
                : t('decision.compare.budget.range', {
                    low: formatNumber(result.low),
                    high: formatNumber(result.high)
                  })}
            </dd>
          </div>
        </dl>
      )}
      <p className="decision-note decision-basis">{t('decision.compare.budget.basis')}</p>
    </div>
  );
}
