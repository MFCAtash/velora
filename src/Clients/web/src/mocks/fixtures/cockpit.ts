import type { OutboxMessageDto, QuarantinedVehicleMediaDto } from '../../admin/cockpitApi';

/**
 * Dev/MSW fixtures for the staff operations cockpit (I-14). They mirror the Platform outbox
 * and Catalog quarantine DTOs; the real API persists these rows and enforces RBAC server-side.
 */
export const MOCK_OUTBOX_STATS_SEED = {
  /** Pending rows that are not in the deferred list (plain queue rows). */
  pending: 2,
  processed: 12,
  oldestPendingAt: '2026-12-28T08:00:00.000Z',
};

export function createMockDeadLetters(): OutboxMessageDto[] {
  return [
    {
      id: 'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaaa',
      module: 'Catalog',
      type: 'catalog.vehicle.published',
      payload: '{"vehicleId":"bmw-m5-g90-2026"}',
      occurredAt: '2026-12-28T09:05:00.000Z',
      attempts: 10,
      nextAttemptAt: null,
      deadLetteredAt: '2026-12-28T09:15:00.000Z',
      processedAt: null,
      lastError: 'Order confirmation handler timed out after 3 attempts.',
      correlationId: 'bbbbbbbb-bbbb-7bbb-8bbb-bbbbbbbbbbbb',
      causationId: null,
    },
  ];
}

export function createMockDeferredOutbox(): OutboxMessageDto[] {
  return [
    {
      id: 'cccccccc-cccc-7ccc-8ccc-cccccccccccc',
      module: 'content',
      type: 'ArticlePublishScheduled',
      payload: '{}',
      occurredAt: '2026-12-28T08:00:00.000Z',
      attempts: 0,
      nextAttemptAt: '2027-01-02T10:00:00.000Z',
      deadLetteredAt: null,
      processedAt: null,
      lastError: null,
      correlationId: null,
      causationId: null,
    },
    {
      id: 'dddddddd-dddd-7ddd-8ddd-dddddddddddd',
      module: 'catalog',
      type: 'VehiclePublishScheduled',
      payload: '{}',
      occurredAt: '2026-12-28T08:30:00.000Z',
      attempts: 0,
      nextAttemptAt: '2027-01-03T12:00:00.000Z',
      deadLetteredAt: null,
      processedAt: null,
      lastError: null,
      correlationId: null,
      causationId: null,
    },
  ];
}

export function createMockQuarantinedMedia(): QuarantinedVehicleMediaDto[] {
  return [
    {
      id: 41,
      vehicleId: 'bmw-m5-g90-2026',
      file: '/media/quarantine/mock-upload-41.png',
      status: 'Quarantined',
      contentType: 'image/png',
      sizeBytes: 184320,
      width: 1600,
      height: 900,
      originalFileName: 'm5-front.png',
      alt: 'Front three-quarter view',
      angle: 'front',
      licenseExpiresAt: null,
    },
    {
      id: 42,
      vehicleId: 'mercedes-benz-eqe-2026',
      file: '/media/quarantine/mock-upload-42.jpg',
      status: 'Quarantined',
      contentType: 'image/jpeg',
      sizeBytes: 96256,
      width: 1200,
      height: 800,
      originalFileName: 'eqe-side.jpg',
      alt: 'Side profile',
      angle: 'side',
      licenseExpiresAt: null,
    },
  ];
}
