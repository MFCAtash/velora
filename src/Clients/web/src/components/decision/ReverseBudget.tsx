import { useEffect, useState } from 'react';
import { computeReverseBudget as requestReverseBudget } from '../../api/decision';
import { useI18n } from '../../i18n/useI18n';
import {
  DEFAULT_REVERSE_BUDGET,
  type ReverseBudgetInput,
  type ReverseBudgetResult
} from '../../decision/compareDecision';
import {
  isDecisionFeatureDisabled,
  isReverseBudgetValidation,
  reverseBudgetFromDto
} from '../../decision/apiMappers';
import { Input } from '../ui/Input';

function parseNumber(raw: string): number {
  if (raw.trim() === '') return 0;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : 0;
}

type LoadState = 'loading' | 'ready' | 'error' | 'disabled';

interface BudgetLoaded {
  key: string;
  result: ReverseBudgetResult | null;
  state: Exclude<LoadState, 'loading'>;
}

function invalidResult(input: ReverseBudgetInput): ReverseBudgetResult {
  return {
    maxPrice: null,
    principal: null,
    low: null,
    high: null,
    assumptions: { ...input },
    asOf: new Date().toISOString()
  };
}

/**
 * Reverse budget (F6A): sends the monthly payment, down payment, annual rate and term to
 * `/compare/reverse-budget` and renders the server-returned ceiling with its ±2 percentage
 * point sensitivity band. Invalid input is reported by the server's validation response and
 * shown as an explicit invalid state instead of a misleading ceiling.
 */
export function ReverseBudget() {
  const { t, formatNumber } = useI18n();
  const [input, setInput] = useState<ReverseBudgetInput>(() => ({ ...DEFAULT_REVERSE_BUDGET }));
  const [loaded, setLoaded] = useState<BudgetLoaded | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const requestKey = `${reloadKey}|${input.monthlyPayment}|${input.downPayment}|${input.annualRatePct}|${input.months}`;

  useEffect(() => {
    const controller = new AbortController();

    void requestReverseBudget(
      {
        monthlyPayment: input.monthlyPayment,
        downPayment: input.downPayment,
        annualRatePct: input.annualRatePct,
        months: input.months
      },
      controller.signal
    )
      .then((dto) => {
        if (controller.signal.aborted) return;
        setLoaded({ key: requestKey, result: reverseBudgetFromDto(dto), state: 'ready' });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        if (isReverseBudgetValidation(error)) {
          setLoaded({ key: requestKey, result: invalidResult(input), state: 'ready' });
        } else {
          setLoaded({
            key: requestKey,
            result: null,
            state: isDecisionFeatureDisabled(error) ? 'disabled' : 'error'
          });
        }
      });

    return () => controller.abort();
    // requestKey captures input and reloadKey.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey]);

  const current = loaded?.key === requestKey ? loaded : null;
  const result = current?.result ?? null;
  const state: LoadState = current?.state ?? 'loading';

  function update(key: keyof ReverseBudgetInput, raw: string): void {
    setInput((previous) => ({ ...previous, [key]: parseNumber(raw) }));
  }

  return (
    <div className="decision-panel decision-budget" aria-busy={state === 'loading'}>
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

      {state === 'disabled' || state === 'error' ? (
        <div className="decision-warning" role="alert">
          <p>{t(state === 'disabled' ? 'decision.status.disabled' : 'decision.status.unavailable')}</p>
          <button type="button" className="link-button" onClick={() => setReloadKey((key) => key + 1)}>
            {t('decision.status.retry')}
          </button>
        </div>
      ) : null}
      {state === 'loading' && !result ? (
        <p className="decision-note" role="status">{t('decision.status.loading')}</p>
      ) : null}
      {result ? (
        result.maxPrice == null ? (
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
        )
      ) : null}
      <p className="decision-note decision-basis">{t('decision.compare.budget.basis')}</p>
    </div>
  );
}
