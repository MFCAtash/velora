import { useI18n } from '../../i18n/useI18n';
import type { DecisionVehicleSummaryDto } from '../../api/decision';
import type { ScatterResult } from '../../decision/compareDecision';

const WIDTH = 320;
const HEIGHT = 220;
const PAD_LEFT = 48;
const PAD_RIGHT = 16;
const PAD_TOP = 16;
const PAD_BOTTOM = 40;
const PLOT_WIDTH = WIDTH - PAD_LEFT - PAD_RIGHT;
const PLOT_HEIGHT = HEIGHT - PAD_TOP - PAD_BOTTOM;

function scale(value: number, min: number, max: number, start: number, size: number): number {
  if (min === max) return start + size / 2;
  return start + ((value - min) / (max - min)) * size;
}

interface DecisionScatterProps {
  vehicles: readonly Pick<
    DecisionVehicleSummaryDto,
    'id' | 'label' | 'price' | 'currency' | 'powerHp'
  >[];
  scatter: ScatterResult;
}

/**
 * Reference price against power (F6A), drawn from the server `/compare/summary` scatter
 * payload. Only vehicles with both recorded values are plotted; every vehicle is still
 * listed in the accessible fallback table, including those left out for missing data.
 */
export function DecisionScatter({ vehicles, scatter }: DecisionScatterProps) {
  const { t, formatNumber } = useI18n();
  const missingNames = scatter.missingIds
    .map((id) => vehicles.find((vehicle) => vehicle.id === id)?.label ?? id)
    .join(' \u00b7 ');
  const minPrice = scatter.minPrice;
  const maxPrice = scatter.maxPrice;
  const minPower = scatter.minPower;
  const maxPower = scatter.maxPower;
  const canPlot =
    scatter.points.length > 0 && minPrice != null && maxPrice != null && minPower != null && maxPower != null;

  return (
    <div className="decision-panel decision-scatter">
      <h3>{t('decision.compare.scatterTitle')}</h3>
      <p className="decision-note">{t('decision.compare.scatterNote')}</p>

      {canPlot ? (
        <svg
          className="decision-chart"
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          role="img"
          aria-label={t('decision.compare.scatterChartLabel')}
          direction="ltr"
        >
          <line
            className="decision-chart-axis"
            x1={PAD_LEFT}
            y1={PAD_TOP}
            x2={PAD_LEFT}
            y2={PAD_TOP + PLOT_HEIGHT}
          />
          <line
            className="decision-chart-axis"
            x1={PAD_LEFT}
            y1={PAD_TOP + PLOT_HEIGHT}
            x2={PAD_LEFT + PLOT_WIDTH}
            y2={PAD_TOP + PLOT_HEIGHT}
          />
          <text className="decision-chart-tick" x={PAD_LEFT} y={HEIGHT - 22} textAnchor="start">
            {formatNumber(minPrice)}
          </text>
          <text
            className="decision-chart-tick"
            x={PAD_LEFT + PLOT_WIDTH}
            y={HEIGHT - 22}
            textAnchor="end"
          >
            {formatNumber(maxPrice)}
          </text>
          <text
            className="decision-chart-tick"
            x={PAD_LEFT - 6}
            y={PAD_TOP + PLOT_HEIGHT}
            textAnchor="end"
          >
            {formatNumber(minPower)}
          </text>
          <text className="decision-chart-tick" x={PAD_LEFT - 6} y={PAD_TOP + 8} textAnchor="end">
            {formatNumber(maxPower)}
          </text>
          <text
            className="decision-chart-axis-label"
            x={PAD_LEFT + PLOT_WIDTH / 2}
            y={HEIGHT - 4}
            textAnchor="middle"
          >
            {t('decision.compare.scatterX')}
          </text>
          <text
            className="decision-chart-axis-label"
            x={10}
            y={PAD_TOP + PLOT_HEIGHT / 2}
            textAnchor="middle"
            transform={`rotate(-90 10 ${PAD_TOP + PLOT_HEIGHT / 2})`}
          >
            {t('decision.compare.scatterY')}
          </text>
          {scatter.points.map((point, index) => {
            const x = scale(point.price, minPrice, maxPrice, PAD_LEFT, PLOT_WIDTH);
            const y = scale(point.powerHp, minPower, maxPower, PAD_TOP + PLOT_HEIGHT, -PLOT_HEIGHT);
            return (
              <g key={point.id}>
                <circle className="decision-chart-point" cx={x} cy={y} r={8} />
                <text className="decision-chart-point-label" x={x} y={y + 3.5} textAnchor="middle">
                  {formatNumber(index + 1)}
                </text>
              </g>
            );
          })}
        </svg>
      ) : (
        <p className="decision-warning">{t('decision.compare.scatterEmpty')}</p>
      )}

      {missingNames.length > 0 ? (
        <p className="decision-note decision-scatter-missing">
          {t('decision.compare.scatterMissing', { names: missingNames })}
        </p>
      ) : null}

      <div className="decision-table-wrap">
        <table className="decision-table">
          <caption className="visually-hidden">{t('decision.compare.scatterTableCaption')}</caption>
          <thead>
            <tr>
              <th scope="col">{t('decision.compare.scatterTable.vehicle')}</th>
              <th scope="col">{t('decision.compare.scatterTable.price')}</th>
              <th scope="col">{t('decision.compare.scatterTable.power')}</th>
              <th scope="col">{t('decision.compare.scatterTable.status')}</th>
            </tr>
          </thead>
          <tbody>
            {vehicles.map((vehicle) => {
              const plotted = scatter.points.some((point) => point.id === vehicle.id);
              return (
                <tr key={vehicle.id}>
                  <th scope="row">{vehicle.label}</th>
                  <td className={vehicle.price == null ? 'is-missing' : undefined}>
                    {vehicle.price == null
                      ? t('decision.missingValue')
                      : `${formatNumber(vehicle.price)} ${vehicle.currency}`}
                  </td>
                  <td className={vehicle.powerHp == null ? 'is-missing' : undefined}>
                    {vehicle.powerHp == null
                      ? t('decision.missingValue')
                      : `${formatNumber(vehicle.powerHp)} ${t('decision.compare.hpUnit')}`}
                  </td>
                  <td>
                    {plotted
                      ? t('decision.compare.scatterTable.plotted')
                      : t('decision.compare.scatterTable.missing')}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
