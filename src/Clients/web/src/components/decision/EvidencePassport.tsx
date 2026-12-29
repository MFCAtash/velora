import { useEffect, useState } from 'react';
import type { VehicleDetail } from '../../api/catalog';
import { getTrustSignals, getVehiclePassport } from '../../api/decision';
import type { MessageKey } from '../../i18n/messages';
import { useI18n } from '../../i18n/useI18n';
import {
  isDecisionFeatureDisabled,
  passportMissingFromDto,
  trustFromDto
} from '../../decision/apiMappers';
import type {
  EvidencePassport as EvidencePassportProjection,
  TrustCriterion,
  TrustCriterionKey,
  TrustCriterionStatus,
  TrustExplanation,
  TrustLevel
} from '../../decision/compareDecision';
import { useHydrated } from '../../ssr/useHydrated';

const levelLabels: Record<TrustLevel, MessageKey> = {
  verified: 'decision.evidence.level.verified',
  partial: 'decision.evidence.level.partial',
  unverified: 'decision.evidence.level.unverified'
};

const criterionKeyLabels: Record<TrustCriterionKey, MessageKey> = {
  verification: 'decision.evidence.criterion.verification',
  source: 'decision.evidence.criterion.source',
  media: 'decision.evidence.criterion.media'
};

const statusLabels: Record<TrustCriterionStatus, MessageKey> = {
  pass: 'decision.evidence.status.pass',
  fail: 'decision.evidence.status.fail',
  unknown: 'decision.evidence.status.unknown'
};

const missingLabels = {
  verification: 'decision.evidence.missing.verification',
  source: 'decision.evidence.missing.source',
  media: 'decision.evidence.missing.media',
  media_verification: 'decision.evidence.missing.mediaVerification'
} as const satisfies Record<string, MessageKey>;

type LoadState = 'loading' | 'ready' | 'error' | 'disabled';

interface PassportLoaded {
  key: string;
  trust: TrustExplanation | null;
  missing: EvidencePassportProjection['missing'];
  state: Exclude<LoadState, 'loading'>;
}

interface EvidencePassportProps {
  detail: VehicleDetail;
}

/**
 * Evidence passport (F6A): reads `/vehicles/{id}/passport` and `/vehicles/{id}/trust-signals`
 * from the server so the badge, score breakdown, missing list and as-of timestamp all come
 * from the same authoritative projection. The badge never claims verification the server
 * has not recorded, and failed/disabled responses show an honest unavailable state.
 */
export function EvidencePassport({ detail }: EvidencePassportProps) {
  const { t, formatNumber, formatDate } = useI18n();
  const hydrated = useHydrated();
  const [loaded, setLoaded] = useState<PassportLoaded | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const vehicleId = detail.card.id;
  const requestKey = `${vehicleId}|${reloadKey}`;

  useEffect(() => {
    const controller = new AbortController();

    void Promise.all([
      getVehiclePassport(vehicleId, controller.signal),
      getTrustSignals(vehicleId, controller.signal)
    ])
      .then(([passport, signals]) => {
        if (controller.signal.aborted) return;
        setLoaded({
          key: requestKey,
          trust: trustFromDto(signals),
          missing: passportMissingFromDto(passport),
          state: 'ready'
        });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setLoaded({
          key: requestKey,
          trust: null,
          missing: [],
          state: isDecisionFeatureDisabled(error) ? 'disabled' : 'error'
        });
      });

    return () => controller.abort();
    // requestKey captures vehicleId and reloadKey.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey]);

  const current = loaded?.key === requestKey ? loaded : null;
  const trust = current?.trust ?? null;
  const missing = current?.missing ?? [];
  const state: LoadState = current?.state ?? 'loading';

  function criterionDetail(criterion: TrustCriterion, explanation: TrustExplanation): string {
    switch (criterion.key) {
      case 'verification':
        return criterion.status === 'pass'
          ? t('decision.evidence.criterion.verificationPass')
          : t('decision.evidence.criterion.verificationFail');
      case 'source':
        if (criterion.status !== 'pass') return t('decision.evidence.criterion.sourceUnknown');
        return explanation.sourceName
          ? t('decision.evidence.criterion.sourcePass', { name: explanation.sourceName })
          : t('decision.evidence.criterion.sourcePassUrl');
      case 'media':
        if (explanation.totalMedia === 0) return t('decision.evidence.criterion.mediaNone');
        if (criterion.status === 'pass') {
          return t('decision.evidence.criterion.mediaPass', {
            total: formatNumber(explanation.totalMedia)
          });
        }
        if (criterion.status === 'fail') {
          return t('decision.evidence.criterion.mediaFail', {
            total: formatNumber(explanation.totalMedia)
          });
        }
        return t('decision.evidence.criterion.mediaUnknown', {
          verified: formatNumber(explanation.verifiedMedia),
          total: formatNumber(explanation.totalMedia)
        });
    }
  }

  const safeSourceUrl =
    trust?.sourceUrl && /^https?:\/\//i.test(trust.sourceUrl) ? trust.sourceUrl : null;
  const hasSource = Boolean(trust?.sourceName || trust?.sourceUrl);

  return (
    <section
      className="detail-section decision-evidence"
      aria-labelledby="decision-evidence-title"
      aria-busy={state === 'loading'}
    >
      <header className="decision-head">
        <p className="decision-eyebrow">{t('decision.eyebrow')}</p>
        <h2 id="decision-evidence-title">{t('decision.evidence.title')}</h2>
        <p className="decision-subtitle">{t('decision.evidence.subtitle')}</p>
      </header>

      <div className="decision-panel decision-evidence-body">
        {state === 'loading' && !trust ? (
          <p className="decision-note" role="status">{t('decision.status.loading')}</p>
        ) : null}
        {state === 'disabled' || state === 'error' ? (
          <div className="decision-warning" role="alert">
            <p>{t(state === 'disabled' ? 'decision.status.disabled' : 'decision.status.unavailable')}</p>
            <button type="button" className="link-button" onClick={() => setReloadKey((key) => key + 1)}>
              {t('decision.status.retry')}
            </button>
          </div>
        ) : null}
        {trust ? (
          <>
            <div className="decision-evidence-head">
              <span className={`decision-badge is-${trust.level}`} data-level={trust.level}>
                {t(levelLabels[trust.level])}
              </span>
              <p className="decision-evidence-score">
                {t('decision.evidence.score', { score: formatNumber(trust.score) })}
              </p>
            </div>

            <dl className="decision-metrics decision-evidence-meta">
              <div>
                <dt>{t('decision.evidence.source')}</dt>
                <dd>
                  {!hasSource ? (
                    t('decision.evidence.sourceNone')
                  ) : (
                    <>
                      {trust.sourceName ? <span>{trust.sourceName}</span> : null}
                      {trust.sourceUrl ? (
                        safeSourceUrl ? (
                          <a
                            className="decision-source-link"
                            href={safeSourceUrl}
                            target="_blank"
                            rel="noreferrer noopener"
                          >
                            {t('decision.evidence.sourceLink')}
                          </a>
                        ) : (
                          <span className="decision-source-url">{trust.sourceUrl}</span>
                        )
                      ) : null}
                    </>
                  )}
                </dd>
              </div>
              <div>
                <dt>{t('decision.evidence.media')}</dt>
                <dd>
                  {t('decision.evidence.mediaValue', {
                    verified: formatNumber(trust.verifiedMedia),
                    total: formatNumber(trust.totalMedia)
                  })}
                </dd>
              </div>
            </dl>

            <details className="decision-why">
              <summary>{t('decision.evidence.why')}</summary>
              <div className="decision-table-wrap">
                <table className="decision-table">
                  <caption className="visually-hidden">{t('decision.evidence.criteriaCaption')}</caption>
                  <thead>
                    <tr>
                      <th scope="col">{t('decision.evidence.criterionColumn')}</th>
                      <th scope="col">{t('decision.evidence.statusColumn')}</th>
                      <th scope="col">{t('decision.evidence.weightColumn')}</th>
                      <th scope="col">{t('decision.evidence.detailColumn')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {trust.criteria.map((criterion) => (
                      <tr key={criterion.key}>
                        <th scope="row">{t(criterionKeyLabels[criterion.key])}</th>
                        <td className={`is-${criterion.status}`}>{t(statusLabels[criterion.status])}</td>
                        <td>{formatNumber(criterion.weight)}</td>
                        <td>{criterionDetail(criterion, trust)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>

            <h3>{t('decision.evidence.missingTitle')}</h3>
            {missing.length === 0 ? (
              <p className="decision-note">{t('decision.evidence.noMissing')}</p>
            ) : (
              <ul className="decision-result-list decision-missing-list">
                {missing.map((item) => (
                  <li key={item}>{t(missingLabels[item])}</li>
                ))}
              </ul>
            )}

            <p className="decision-note decision-basis">{t('decision.evidence.basis')}</p>
            {hydrated ? (
              <p className="decision-note">
                {t('decision.evidence.asOf', { date: formatDate(trust.asOf) })}
              </p>
            ) : null}
          </>
        ) : null}
      </div>
    </section>
  );
}
