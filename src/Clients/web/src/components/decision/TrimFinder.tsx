import { useMemo, useState } from 'react';
import type { MessageKey } from '../../i18n/messages';
import { useI18n } from '../../i18n/useI18n';
import type { DecisionVehicleFacts } from '../../decision/facts';
import {
  EMPTY_TRIM_CONSTRAINTS,
  evaluateTrimConstraints,
  type TrimConstraints,
  type TrimFailure,
  type TrimFuel
} from '../../decision/compareDecision';
import { Input } from '../ui/Input';
import { Select, type SelectOption } from '../ui/Select';

const fuelLabels: Record<TrimFuel, MessageKey> = {
  any: 'decision.compare.trim.fuel.any',
  electric: 'decision.compare.trim.fuel.electric',
  hybrid: 'decision.compare.trim.fuel.hybrid',
  petrol: 'decision.compare.trim.fuel.petrol'
};

function parseOptional(raw: string): number | null {
  if (raw.trim() === '') return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : null;
}

interface TrimFinderProps {
  facts: readonly DecisionVehicleFacts[];
}

/**
 * Constraint-based trim finder (F6A). Each constraint is evaluated independently and a
 * rejected vehicle lists the exact constraint(s) it failed, including the missing-data
 * case. With no constraint set, nothing is marked as a match.
 */
export function TrimFinder({ facts }: TrimFinderProps) {
  const { t, formatNumber } = useI18n();
  const [constraints, setConstraints] = useState<TrimConstraints>(() => ({ ...EMPTY_TRIM_CONSTRAINTS }));
  const result = useMemo(
    () => evaluateTrimConstraints(facts, constraints),
    [facts, constraints]
  );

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
    <div className="decision-panel decision-trim">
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
            setConstraints((previous) => ({ ...previous, maxPrice: parseOptional(event.target.value) }))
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
            setConstraints((previous) => ({ ...previous, minSeats: parseOptional(event.target.value) }))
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
            setConstraints((previous) => ({ ...previous, minPowerHp: parseOptional(event.target.value) }))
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
            setConstraints((previous) => ({ ...previous, maxLengthMm: parseOptional(event.target.value) }))
          }
        />
        <Select
          id="decision-trim-fuel"
          label={t('decision.compare.trim.fuel')}
          options={fuelOptions}
          value={constraints.fuel}
          onChange={(event) =>
            setConstraints((previous) => ({ ...previous, fuel: event.target.value as TrimFuel }))
          }
        />
      </div>
      <div className="decision-actions">
        <button
          type="button"
          className="link-button"
          onClick={() => setConstraints({ ...EMPTY_TRIM_CONSTRAINTS })}
        >
          {t('decision.compare.trim.clear')}
        </button>
      </div>

      {!result.evaluated ? (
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
      )}
    </div>
  );
}
