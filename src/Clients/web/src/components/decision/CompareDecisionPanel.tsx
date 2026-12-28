import { useMemo } from 'react';
import type { VehicleDetail } from '../../api/catalog';
import { useI18n } from '../../i18n/useI18n';
import { factsFromDetail } from '../../decision/facts';
import { DecisionScatter } from './DecisionScatter';
import { ReverseBudget } from './ReverseBudget';
import { TrimFinder } from './TrimFinder';
import { WeightedComparison } from './WeightedComparison';

interface CompareDecisionPanelProps {
  details: readonly VehicleDetail[];
  shareUrl: string;
}

/**
 * F6A comparison decision assistant: weighted scores, market scatter, constraint-based
 * trim finder and reverse budget, all computed from the same catalogue facts the
 * comparison table uses and gated by the `decision.compare` flag.
 */
export function CompareDecisionPanel({ details, shareUrl }: CompareDecisionPanelProps) {
  const { t } = useI18n();
  const facts = useMemo(() => details.map(factsFromDetail), [details]);

  return (
    <section className="decision-compare" aria-labelledby="decision-compare-title">
      <header className="decision-head">
        <p className="decision-eyebrow">{t('decision.eyebrow')}</p>
        <h2 id="decision-compare-title">{t('decision.compare.title')}</h2>
        <p className="decision-subtitle">{t('decision.compare.subtitle')}</p>
      </header>
      <div className="decision-compare-grid">
        <WeightedComparison facts={facts} shareUrl={shareUrl} />
        <DecisionScatter facts={facts} />
        <TrimFinder facts={facts} />
        <ReverseBudget />
      </div>
    </section>
  );
}
