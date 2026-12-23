import preview from '../../.storybook/preview';
import { OrderTimeline } from './OrderTimeline';
import type { OrderDto, OrderTimelineItemDto } from '../orders/ordersApi';

const order: OrderDto = {
  id: 'order-story-1',
  orderNumber: 'ORD-2026-0042',
  quotationId: 'quotation-story-1',
  purchaseRequestId: 'request-story-1',
  ownerUserId: 'user-story-1',
  vehicleId: 'bmw-m5-g90-2026',
  brandName: 'BMW',
  modelName: 'M5',
  modelYear: 2026,
  trimName: 'Sedan',
  customerName: 'Sample Customer',
  customerEmail: 'customer@example.com',
  customerPhone: '+00000000000',
  currency: 'USD',
  totalAmount: 141000,
  quotationReference: 'Q-1042',
  bankTransferReference: null,
  status: 'Preparation',
  sagaStep: 'Preparation',
  vehicleReservedAt: '2026-12-03T10:30:00Z',
  createdAt: '2026-12-01T09:00:00Z',
  updatedAt: '2026-12-05T12:15:00Z'
};

const events: OrderTimelineItemDto[] = [
  {
    id: 'event-1',
    orderId: order.id,
    kind: 'StatusChanged',
    fromStatus: 'Confirmed',
    toStatus: 'Preparation',
    actor: 'sales@example.com',
    note: null,
    createdAt: '2026-12-05T12:15:00Z'
  }
];

const meta = preview.meta({
  title: 'Orders/Timeline',
  parameters: { layout: 'centered' }
});

export const InPreparation = meta.story({
  render: () => <OrderTimeline order={order} events={events} />
});

export const ConfirmedAwaitingReservation = meta.story({
  render: () => (
    <OrderTimeline
      order={{
        ...order,
        status: 'Confirmed',
        vehicleReservedAt: null
      }}
    />
  )
});
