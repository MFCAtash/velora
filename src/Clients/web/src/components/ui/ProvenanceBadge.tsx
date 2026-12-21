import { useI18n } from '../../i18n/useI18n';

interface ProvenanceBadgeProps {
  /** Backend verification status (`Verified` is the only verified value). */
  status?: string | null;
  /** Optional named source shown after the status when not compact. */
  source?: string | null;
  compact?: boolean;
  className?: string;
}

/**
 * Provenance marker shared by cards and detail pages. It only reports the
 * backend's verification status; any status other than `Verified` is shown as
 * not verified rather than assumed trustworthy.
 */
export function ProvenanceBadge({ status, source, compact = false, className }: ProvenanceBadgeProps) {
  const { t } = useI18n();
  const verified = status === 'Verified';
  const classes = ['provenance-badge', verified ? 'is-verified' : 'is-unverified', compact ? 'is-compact' : '', className]
    .filter(Boolean)
    .join(' ');

  return (
    <span className={classes} data-verified={verified ? 'true' : 'false'}>
      <span className="provenance-dot" aria-hidden="true" />
      <span className="provenance-label">
        {verified ? t('detail.provenance.verified') : t('detail.provenance.unverified')}
      </span>
      {!compact && source ? <span className="provenance-source">{source}</span> : null}
    </span>
  );
}
