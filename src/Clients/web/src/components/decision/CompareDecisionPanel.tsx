import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { VehicleDetail } from '../../api/catalog';
import { getCompareSummary } from '../../api/decision';
import { useI18n } from '../../i18n/useI18n';
import {
  compareSummaryFromDto,
  isDecisionFeatureDisabled,
  weightsRequestFromLocal,
  type CompareSummaryView
} from '../../decision/apiMappers';
import {
  DEFAULT_DECISION_WEIGHTS,
  type DecisionWeights
} from '../../decision/compareDecision';
import {
  DECISION_WEIGHTS_PARAM,
  DECISION_TRIM_PARAM,
  parseWeightsParam,
  serializeWeightsParam
} from '../../decision/urlState';
import { useHydrated } from '../../ssr/useHydrated';
import { DecisionScatter } from './DecisionScatter';
import { ReverseBudget } from './ReverseBudget';
import { TrimFinder } from './TrimFinder';
import { WeightedComparison } from './WeightedComparison';

interface CompareDecisionPanelProps {
  details: readonly VehicleDetail[];
  shareUrl: string;
}

type LoadState = 'loading' | 'ready' | 'error' | 'disabled';

interface SummaryLoaded {
  key: string;
  summary: CompareSummaryView | null;
  state: Exclude<LoadState, 'loading'>;
}

/**
 * F6A comparison decision assistant: weighted scores, market scatter, constraint-based
 * trim finder and reverse budget. The panel sends the selected vehicle ids and explicit
 * weights to `/api/v1/catalog/compare/summary`; weights (`dw`) and trim constraints (`dt`)
 * live in the page URL so shared links reproduce the same decision view. Every tool is
 * gated by the `decision.compare` flag and fails closed when the server flag is off.
 */
export function CompareDecisionPanel({ details, shareUrl }: CompareDecisionPanelProps) {
  const { t } = useI18n();
  const hydrated = useHydrated();
  const [params, setParams] = useSearchParams();
  const vehicleIds = useMemo(() => details.map((detail) => detail.card.id), [details]);
  const idsKey = vehicleIds.join(',');
  const [weights, setWeights] = useState<DecisionWeights>(() => {
    if (!hydrated) return { ...DEFAULT_DECISION_WEIGHTS };
    return parseWeightsParam(params.get(DECISION_WEIGHTS_PARAM)) ?? { ...DEFAULT_DECISION_WEIGHTS };
  });
  const [loaded, setLoaded] = useState<SummaryLoaded | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const weightsKey = `${weights.performance},${weights.value},${weights.efficiency},${weights.practicality},${weights.trust}`;
  const requestKey = `${idsKey}|${weightsKey}|${reloadKey}`;

  useEffect(() => {
    const controller = new AbortController();

    void getCompareSummary(
      { vehicleIds: [...vehicleIds], weights: weightsRequestFromLocal(weights) },
      controller.signal
    )
      .then((dto) => {
        if (controller.signal.aborted) return;
        setLoaded({ key: requestKey, summary: compareSummaryFromDto(dto), state: 'ready' });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setLoaded({
          key: requestKey,
          summary: null,
          state: isDecisionFeatureDisabled(error) ? 'disabled' : 'error'
        });
      });

    return () => controller.abort();
    // requestKey captures idsKey, weights and reloadKey.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey]);

  const current = loaded?.key === requestKey ? loaded : null;
  const summary = current?.summary ?? null;
  const state: LoadState = current?.state ?? 'loading';

  function writeWeightsParam(next: DecisionWeights): void {
    const serialized = serializeWeightsParam(next);
    setParams(
      (previous) => {
        const updated = new URLSearchParams(previous);
        if (serialized) updated.set(DECISION_WEIGHTS_PARAM, serialized);
        else updated.delete(DECISION_WEIGHTS_PARAM);
        return updated;
      },
      { replace: true }
    );
  }

  function applyWeights(next: DecisionWeights): void {
    setWeights(next);
    writeWeightsParam(next);
  }

  function resetWeights(): void {
    applyWeights({ ...DEFAULT_DECISION_WEIGHTS });
  }

  const decisionShareUrl = useMemo(() => {
    const origin = typeof window === 'undefined' ? 'https://localhost' : window.location.origin;
    try {
      const url = new URL(shareUrl, origin);
      const serializedWeights = serializeWeightsParam(weights);
      if (serializedWeights) url.searchParams.set(DECISION_WEIGHTS_PARAM, serializedWeights);
      else url.searchParams.delete(DECISION_WEIGHTS_PARAM);
      const trim = params.get(DECISION_TRIM_PARAM);
      if (trim) url.searchParams.set(DECISION_TRIM_PARAM, trim);
      else url.searchParams.delete(DECISION_TRIM_PARAM);
      return url.toString();
    } catch {
      return shareUrl;
    }
  }, [shareUrl, weights, params]);

  return (
    <section className="decision-compare" aria-labelledby="decision-compare-title">
      <header className="decision-head">
        <p className="decision-eyebrow">{t('decision.eyebrow')}</p>
        <h2 id="decision-compare-title">{t('decision.compare.title')}</h2>
        <p className="decision-subtitle">{t('decision.compare.subtitle')}</p>
      </header>
      <div className="decision-compare-grid">
        {summary ? (
          <>
            <WeightedComparison
              vehicles={summary.vehicles}
              result={summary.headToHead}
              weights={weights}
              onWeightsChange={applyWeights}
              onReset={resetWeights}
              shareUrl={decisionShareUrl}
            />
            <DecisionScatter vehicles={summary.vehicles} scatter={summary.scatter} />
          </>
        ) : state === 'disabled' || state === 'error' ? (
          <div className="decision-panel decision-compare-state">
            <div className="decision-warning" role="alert">
              <p>{t(state === 'disabled' ? 'decision.status.disabled' : 'decision.status.unavailable')}</p>
              <button type="button" className="link-button" onClick={() => setReloadKey((key) => key + 1)}>
                {t('decision.status.retry')}
              </button>
            </div>
          </div>
        ) : (
          <div className="decision-panel decision-compare-state">
            <p className="decision-note" role="status">{t('decision.status.loading')}</p>
          </div>
        )}
        <TrimFinder vehicleIds={vehicleIds} />
        <ReverseBudget />
      </div>
    </section>
  );
}
