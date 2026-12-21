import { Sparkline } from './Sparkline';

interface KpiCardProps {
  label: string;
  value: string;
  sub?: string;
  muted?: boolean;
  /** Optional real series (for example weekly buckets) drawn as a sparkline. */
  trend?: number[];
  trendLabel?: string;
}

/**
 * Operations KPI tile. Values and trend series are supplied by the caller from
 * real endpoints; a denied resource is passed as `muted` with its denial copy.
 */
export function KpiCard({ label, value, sub, muted = false, trend, trendLabel }: KpiCardProps) {
  return (
    <div className={`admin-kpi ui-kpi${muted ? ' is-muted' : ''}`}>
      <span>{label}</span>
      <b>{value}</b>
      {sub ? <i>{sub}</i> : null}
      {trend && trend.length > 0 && trendLabel ? (
        <div className="ui-kpi-trend">
          <Sparkline values={trend} label={trendLabel} />
        </div>
      ) : null}
    </div>
  );
}
