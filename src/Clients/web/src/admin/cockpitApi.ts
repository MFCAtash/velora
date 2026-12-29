import { api } from '../api/sdk';

/**
 * Staff operations cockpit API (I-14). Every read is gated server-side by RBAC:
 * - Outbox reads require `Outbox:read`; replay requires `Outbox:replay` (Admin).
 * - Quarantine listing requires `Media:read`; scanning requires `Media:update`.
 * Mutations go through `api.post`, which attaches the antiforgery token and an idempotency key.
 */
const outboxBase = '/api/v1/platform/outbox';
const catalogBase = '/api/v1/catalog';

export interface OutboxStatsDto {
  pending: number;
  retrying: number;
  deadLettered: number;
  processed: number;
  oldestPendingAt: string | null;
}

export interface OutboxMessageDto {
  id: string;
  module: string;
  type: string;
  payload: string;
  occurredAt: string;
  attempts: number;
  nextAttemptAt: string | null;
  deadLetteredAt: string | null;
  processedAt: string | null;
  lastError: string | null;
  correlationId: string | null;
  causationId: string | null;
}

export interface OutboxReplayResponseDto {
  id: string;
  replayed: boolean;
}

export interface QuarantinedVehicleMediaDto {
  id: number;
  vehicleId: string;
  file: string;
  status: string;
  contentType: string | null;
  sizeBytes: number | null;
  width: number | null;
  height: number | null;
  originalFileName: string | null;
  alt: string | null;
  angle: string | null;
  licenseExpiresAt: string | null;
}

/** Mirrors Catalog `VehicleMediaUploadDto`; the cockpit only needs the outcome status. */
export interface ProcessedVehicleMediaDto {
  id: number;
  vehicleId: string;
  file: string;
  status: string;
}

export function fetchOutboxStats(signal?: AbortSignal): Promise<OutboxStatsDto> {
  return api.get<OutboxStatsDto>(`${outboxBase}/stats`, signal);
}

export function fetchOutboxDeadLetters(signal?: AbortSignal): Promise<OutboxMessageDto[]> {
  return api.get<OutboxMessageDto[]>(`${outboxBase}/dead-letters?take=100`, signal);
}

export function fetchOutboxDeferred(signal?: AbortSignal): Promise<OutboxMessageDto[]> {
  return api.get<OutboxMessageDto[]>(`${outboxBase}/deferred?take=100`, signal);
}

export function replayOutboxDeadLetter(id: string, signal?: AbortSignal): Promise<OutboxReplayResponseDto> {
  return api.post<OutboxReplayResponseDto>(
    `${outboxBase}/${encodeURIComponent(id)}/replay`,
    {},
    signal,
  );
}

export function fetchQuarantineMedia(signal?: AbortSignal): Promise<QuarantinedVehicleMediaDto[]> {
  return api.get<QuarantinedVehicleMediaDto[]>(`${catalogBase}/admin/media/quarantine?take=100`, signal);
}

export function processQuarantinedMedia(
  vehicleId: string,
  mediaId: number,
  signal?: AbortSignal,
): Promise<ProcessedVehicleMediaDto> {
  return api.post<ProcessedVehicleMediaDto>(
    `${catalogBase}/vehicles/${encodeURIComponent(vehicleId)}/media/${mediaId}/process`,
    {},
    signal,
  );
}
