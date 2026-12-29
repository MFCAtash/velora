import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { evaluateTrimFinder } from '../../api/decision';
import type { MessageKey } from '../../i18n/messages';
import { useI18n } from '../../i18n/useI18n';
import {
  EMPTY_TRIM_CONSTRAINTS,
  type TrimConstraints,
  type TrimFailure,
  type TrimFinderResult,
  type TrimFuel
} from '../../decision/compareDecision';
import {
  isDecisionFeatureDisabled,
  trimConstraintsRequestFromLocal,
  trimResultFromDto
} from '../../decision/apiMappers';
import {
  DECISION_TRIM_PARAM,
  parseTrimParam,
  serializeTrimParam
} from '../../decision/urlState';
import { useHydrated } from '../../ssr/useHydrated';
import { Input } from '../ui/Input';
import { Select, type SelectOption } from '../ui/Select';

const fuelLabels: Record<TrimFuel, MessageKey> = {
  any: 'decision.compare.trim.fuel.any',
  electric: 'decision.compare.trim.fuel.electric',
  hybrid: 'decision.compare.trim.fuel.hybrid',
  petrol: 'decision.compare.trim.fuel.petrol'
};

function parseOptional(raw: string, integer = false): number | null {
  if (raw.trim() === '') return null;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return null;
  return integer ? Math.round(parsed) : parsed;
}

type LoadState = 'loading' | 'ready' | 'error' | 'disabled';

interface TrimLoaded {
  key: string;
  result: TrimFinderResult | null;
  state: Exclude<LoadState, 'loading'>;
}

interface TrimFinderProps {
  vehicleIds: readonly string[];
}

/**
 * Constraint-based trim finder (F6A): constraints live in the URL (`dt`) and are sent to
 * `/compare/trim-finder`; each rejected vehicle lists the exact constraint(s) the server
 * reported as failed, including missing-data cases. With no constraint set, nothing is
 * marked as a match.
 */
export function TrimFinder({ vehicleIds }: TrimFinderProps) {
  const { t, formatNumber } = useI18n();
  const hydrated = useHydrated();
  const [params, setParams] = useSearchParams();
  const [constraints, setConstraints] = useState<TrimConstraints>(() => {
    if (!hydrated) return { ...EMPTY_TRIM_CONSTRAINTS };
    return parseTrimParam(params.get(DECISION_TRIM_PARAM)) ?? { ...EMPTY_TRIM_CONSTRAINTS };
  });
  const [loaded, setLoaded] = useState<TrimLoaded | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const idsKey = vehicleIds.join(',');
  const requestKey = `${idsKey}|${reloadKey}|${JSON.stringify(constraints)}`;

  useEffect(() => {
    const controller = new AbortController();

    void evaluateTrimFinder(
      {
        vehicleIds: [...vehicleIds],
        constraints: trimConstraintsRequestFromLocal(constraints)
      },
      controller.signal
    )
      .then((dto) => {
        if (controller.signal.aborted) return;
        setLoaded({ key: requestKey, result: trimResultFromDto(dto), state: 'ready' });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setLoaded({
          key: requestKey,
          result: null,
          state: isDecisionFeatureDisabled(error) ? 'disabled' : 'error'
        });
      });

    return () => controller.abort();
    // requestKey captures idsKey, constraints and reloadKey.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey]);

  const current = loaded?.key === requestKey ? loaded : null;
  const result = current?.result ?? null;
  const state: LoadState = current?.state ?? 'loading';

  function updateConstraints(next: TrimConstraints): void {
    setConstraints(next);
    const serialized = serializeTrimParam(next);
    setParams(
      (previous) => {
        const updated = new URLSearchParams(previous);
        if (serialized) updated.set(DECISION_TRIM_PARAM, serialized);
        else updated.delete(DECISION_TRIM_PARAM);
        return updated;
      },
      { replace: true }
    );
  }

  const fuelOptions: SelectOption[] = (['any', 'electric', 'hybrid', 'petrol'] as const).map(
    (fuel) => ({ value: fuel, label: t(fuelLabels[fuel]) })
  );

  function fuelValueLabel(value: string): string {
    if (value === 'electric' || value === 'hybrid' || value === 'petrol' || value === 'diesel') {
      return t(`decision.compare.fuel.${value}` as MessageKey);
    }
    if (value === 'unknown') return t('decision.compare.fuel.unknown');
    return t('decision.compare.fuel.other', { value });
  }

  function failureText(failure: TrimFailure): string {
    switch (failure.constraint) {
      case 'maxPrice':
        return failure.actual == null
          ? t('decision.compare.trim.failure.maxPriceMissing')
          : t('decision.compare.trim.failure.maxPrice', {
              actual: formatNumber(Number(failure.actual)),
              limit: formatNumber(constraints.maxPrice ?? 0)
            });
      case 'minSeats':
        return failure.actual == null
          ? t('decision.compare.trim.failure.minSeatsMissing')
          : t('decision.compare.trim.failure.minSeats', {
              actual: formatNumber(Number(failure.actual)),
              limit: formatNumber(constraints.minSeats ?? 0)
            });
      case 'minPowerHp':
        return failure.actual == null
          ? t('decision.compare.trim.failure.minPowerHpMissing')
          : t('decision.compare.trim.failure.minPowerHp', {
              actual: formatNumber(Number(failure.actual)),
              limit: formatNumber(constraints.minPowerHp ?? 0)
            });
      case 'maxLengthMm':
        return failure.actual == null
          ? t('decision.compare.trim.failure.maxLengthMmMissing')
          : t('decision.compare.trim.failure.maxLengthMm', {
              actual: formatNumber(Number(failure.actual)),
              limit: formatNumber(constraints.maxLengthMm ?? 0)
            });
      case 'fuel':
        return t('decision.compare.trim.failure.fuel', {
          actual: fuelValueLabel(String(failure.actual ?? 'unknown')),
          expected: t(fuelLabels[constraints.fuel])
        });
    }
  }

  return (
    <div className="decision-panel decision-trim" aria-busy={state === 'loading'}>
      <h3>{t('decision.compare.trimTitle')}</h3>
      <p className="decision-note">{t('decision.compare.trimNote')}</p>

      <div className="decision-form-grid">
        <Input
          id="decision-trim-max-price"
          type="number"
          inputMode="decimal"
          min={0}
          step={1_000}
          label={t('decision.compare.trim.maxPrice')}
          value={constraints.maxPrice ?? ''}
          onChange={(event) =>
            updateConstraints({ ...constraints, maxPrice: parseOptional(event.target.value) })
          }
        />
        <Input
          id="decision-trim-min-seats"
          type="number"
          inputMode="numeric"
          min={0}
          step={1}
          label={t('decision.compare.trim.minSeats')}
          value={constraints.minSeats ?? ''}
          onChange={(event) =>
            updateConstraints({ ...constraints, minSeats: parseOptional(event.target.value, true) })
          }
        />
        <Input
          id="decision-trim-min-power"
          type="number"
          inputMode="numeric"
          min={0}
          step={10}
          label={t('decision.compare.trim.minPower')}
          value={constraints.minPowerHp ?? ''}
          onChange={(event) =>
            updateConstraints({ ...constraints, minPowerHp: parseOptional(event.target.value) })
          }
        />
        <Input
          id="decision-trim-max-length"
          type="number"
          inputMode="numeric"
          min={0}
          step={50}
          label={t('decision.compare.trim.maxLength')}
          value={constraints.maxLengthMm ?? ''}
          onChange={(event) =>
            updateConstraints({
              ...constraints,
              maxLengthMm: parseOptional(event.target.value, true)
            })
          }
        />
        <Select
          id="decision-trim-fuel"
          label={t('decision.compare.trim.fuel')}
          options={fuelOptions}
          value={constraints.fuel}
          onChange={(event) =>
            updateConstraints({ ...constraints, fuel: event.target.value as TrimFuel })
          }
        />
      </div>
      <div className="decision-actions">
        <button
          type="button"
          className="link-button"
          onClick={() => updateConstraints({ ...EMPTY_TRIM_CONSTRAINTS })}
        >
          {t('decision.compare.trim.clear')}
        </button>
      </div>

      {state === 'disabled' || state === 'error' ? (
        <div className="decision-warning" role="alert">
          <p>{t(state === 'disabled' ? 'decision.status.disabled' : 'decision.status.unavailable')}</p>
          <button type="button" className="link-button" onClick={() => setReloadKey((key) => key + 1)}>
            {t('decision.status.retry')}
          </button>
        </div>
      ) : null}
      {state === 'loading' && !result ? (
        <p className="decision-note decision-empty" role="status">{t('decision.status.loading')}</p>
      ) : null}

      {result ? (
        !result.evaluated ? (
          <p className="decision-note decision-empty">{t('decision.compare.trim.empty')}</p>
        ) : (
          <div className="decision-trim-results">
            <div>
              <h4>{t('decision.compare.trim.matches', { count: formatNumber(result.matches.length) })}</h4>
              {result.matches.length === 0 ? (
                <p className="decision-note">{t('decision.compare.trim.noneMatched')}</p>
              ) : (
                <ul className="decision-result-list">
                  {result.matches.map((item) => (
                    <li key={item.id}>{item.label}</li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <h4>
                {t('decision.compare.trim.rejected', { count: formatNumber(result.rejected.length) })}
              </h4>
              {result.rejected.length > 0 ? (
                <ul className="decision-result-list">
                  {result.rejected.map((item) => (
                    <li key={item.id}>
                      <strong>{item.label}</strong>
                      {item.failures.length > 0 ? (
                        <ul className="decision-failure-list">
                          {item.failures.map((failure) => (
                            <li key={failure.constraint}>{failureText(failure)}</li>
                          ))}
                        </ul>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </div>
        )
      ) : null}
    </div>
  );
}
