import type { MessageKey } from '../i18n/messages';
import { useI18n } from '../i18n/useI18n';
import type { OrderDto, OrderTimelineItemDto } from '../orders/ordersApi';

/** The five customer-visible delivery stages, in order. */
const STEP_KEYS: MessageKey[] = [
  'orders.step.confirmed',
  'orders.step.reserved',
  'orders.step.preparation',
  'orders.step.logistics',
  'orders.step.delivered',
];

/** Backend order statuses that resolve to a stage index (Reserved is tracked separately). */
const STATUS_STEP: Record<string, number> = {
  Confirmed: 0,
  Preparation: 2,
  Logistics: 3,
  Delivered: 4,
};

/** Index of the stage the order has currently reached; 5 means every stage is complete. */
function reachedStep(status: string, reserved: boolean): number {
  switch (status) {
    case 'Completed':
      return STEP_KEYS.length;
    case 'Delivered':
      return 4;
    case 'Logistics':
      return 3;
    case 'Preparation':
      return 2;
    // Cancelled/Refunded do not say which stage they stopped at, so only mark what is certain.
    case 'Cancelled':
    case 'Refunded':
      return reserved ? 1 : 0;
    default:
      return reserved ? 1 : 0;
  }
}

function timestampFor(order: OrderDto, events: OrderTimelineItemDto[], index: number): string | null {
  if (index === 0) return order.createdAt;
  if (index === 1) return order.vehicleReservedAt;
  // Later stages take their real entry time from the order's own status history.
  const matches = events.filter((event) => event.toStatus && STATUS_STEP[event.toStatus] === index);
  return matches.length > 0 ? (matches[matches.length - 1] as OrderTimelineItemDto).createdAt : null;
}

/**
 * Horizontal-free 5-stage delivery timeline for one order, derived entirely from the order's real
 * status, reservation timestamp and status history. Stages without a recorded time simply show no
 * date rather than a guess.
 */
export function OrderTimeline({ order, events = [] }: { order: OrderDto; events?: OrderTimelineItemDto[] }) {
  const { t, formatDateTime } = useI18n();
  const reserved = Boolean(order.vehicleReservedAt);
  const aborted = order.status === 'Cancelled' || order.status === 'Refunded';
  const reached = reachedStep(order.status, reserved);

  return (
    <ol className="track-steps">
      {STEP_KEYS.map((key, index) => {
        const state = index < reached ? 'done' : index === reached ? 'now' : 'pending';
        const time = state === 'pending' ? null : timestampFor(order, events, index);
        return (
          <li
            key={key}
            className={`track-step is-${state}${aborted && index === reached ? ' is-aborted' : ''}`}
            aria-current={state === 'now' ? 'step' : undefined}
          >
            <span className="track-dot" aria-hidden="true">
              {state === 'done' ? '✓' : state === 'now' ? '◐' : ''}
            </span>
            <span className="track-txt">
              <b>{t(key)}</b>
              {time ? <span className="track-time">{formatDateTime(time)}</span> : null}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
