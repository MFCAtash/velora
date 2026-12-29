import { useMemo } from 'react';
import type { MessageKey } from '../../i18n/messages';
import { useI18n } from '../../i18n/useI18n';
import {
  DECISION_CRITERIA,
  type DecisionCriterion,
  type DecisionWeights,
  type HeadToHeadResult
} from '../../decision/compareDecision';
import { QrCode } from '../print/QrCode';
import { Range } from '../ui/Range';

const criterionLabels: Record<DecisionCriterion, MessageKey> = {
  performance: 'decision.compare.criteria.performance',
  value: 'decision.compare.criteria.value',
  efficiency: 'decision.compare.criteria.efficiency',
  practicality: 'decision.compare.criteria.practicality',
  trust: 'decision.compare.criteria.trust'
};

interface WeightedComparisonProps {
  vehicles: readonly { id: string; label: string }[];
  result: HeadToHeadResult;
  weights: DecisionWeights;
  onWeightsChange: (next: DecisionWeights) => void;
  onReset: () => void;
  shareUrl: string;
}

/**
 * Weighted comparison (F6A). Weights are explicit 0-5 sliders persisted in the URL
 * (`dw`) and sent to `/compare/summary`; only criteria with data and a weight above zero
 * contribute, and the score is withheld when coverage falls below 40%. A tie is reported
 * as a tie, never broken by a hidden rule.
 */
export function WeightedComparison({
  vehicles,
  result,
  weights,
  onWeightsChange,
  onReset,
  shareUrl
}: WeightedComparisonProps) {
  const { t, formatNumber } = useI18n();
  const labels = useMemo(
    () => new Map(vehicles.map((vehicle) => [vehicle.id, vehicle.label])),
    [vehicles]
  );

  function updateWeight(key: DecisionCriterion, value: number): void {
    onWeightsChange({ ...weights, [key]: value });
  }

  const rankedScores = result.scores
    .flatMap((score) => (score.score == null ? [] : [{ id: score.id, score: score.score }]))
    .sort((left, right) => right.score - left.score);
  const top = rankedScores[0]?.score ?? null;
  const tiedNames =
    result.tie && top != null
      ? rankedScores
          .filter((score) => top - score.score < 0.05)
          .map((score) => labels.get(score.id) ?? score.id)
          .join(' \u00b7 ')
      : '';

  return (
    <div className="decision-panel decision-weighted">
      <h3>{t('decision.compare.weightsTitle')}</h3>

      <div className="decision-weight-grid">
        {DECISION_CRITERIA.map((criterion) => (
          <Range
            key={criterion}
            id={`decision-weight-${criterion}`}
            min={0}
            max={5}
            step={1}
            value={weights[criterion]}
            label={t(criterionLabels[criterion])}
            valueText={formatNumber(weights[criterion])}
            onChange={(event) => updateWeight(criterion, Number(event.target.value))}
          />
        ))}
      </div>
      <div className="decision-actions">
        <button type="button" className="link-button" onClick={onReset}>
          {t('decision.compare.resetWeights')}
        </button>
      </div>

      <section className="decision-card" aria-labelledby="decision-card-title">
        <div className="decision-card-copy">
          <h3 id="decision-card-title">{t('decision.compare.decisionTitle')}</h3>
          {result.winnerId ? (
            <p className="decision-winner" role="status">
              {t('decision.compare.winner', {
                name: labels.get(result.winnerId) ?? result.winnerId
              })}
            </p>
          ) : result.tie ? (
            <p className="decision-winner" role="status">
              {t('decision.compare.tie', { names: tiedNames })}
            </p>
          ) : (
            <p className="decision-winner is-muted" role="status">
              {t('decision.compare.noScore')}
            </p>
          )}
          <p className="decision-note">{t('decision.compare.coverageNote')}</p>
          <p className="decision-note">{t('decision.compare.basis')}</p>
          <p className="decision-note decision-share-note">{t('decision.compare.shareNote')}</p>
        </div>
        <QrCode value={shareUrl} label={t('decision.compare.qrLabel')} className="decision-card-qr" />
      </section>

      <div className="decision-table-wrap">
        <table className="decision-table decision-score-table">
          <caption className="visually-hidden">{t('decision.compare.table.caption')}</caption>
          <thead>
            <tr>
              <th scope="col">{t('decision.compare.table.vehicle')}</th>
              <th scope="col">{t('decision.compare.table.score')}</th>
              <th scope="col">{t('decision.compare.table.coverage')}</th>
              {DECISION_CRITERIA.map((criterion) => (
                <th scope="col" key={criterion}>
                  {t(criterionLabels[criterion])}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {result.scores.map((score) => (
              <tr key={score.id}>
                <th scope="row">{labels.get(score.id) ?? score.id}</th>
                <td className={score.score == null ? 'is-missing' : undefined}>
                  {score.score == null
                    ? t('decision.compare.noScoreValue')
                    : t('decision.compare.score', { score: formatNumber(score.score) })}
                </td>
                <td>
                  {t('decision.compare.percent', {
                    value: formatNumber(Math.round(score.coverage * 100))
                  })}
                </td>
                {DECISION_CRITERIA.map((criterion) => {
                  const value = score.criteria[criterion];
                  return (
                    <td key={criterion} className={value == null ? 'is-missing' : undefined}>
                      {value == null
                        ? t('decision.compare.criterionMissing')
                        : t('decision.compare.criterionValue', { value: formatNumber(value) })}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
