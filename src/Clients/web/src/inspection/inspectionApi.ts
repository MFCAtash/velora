/**
 * Inspection report contract (unit 4).
 *
 * The API returns the report a technician recorded for this physical unit. Nothing is
 * synthesised on the client: a vehicle without a recorded inspection resolves to `null`
 * and the page says so instead of showing a plausible-looking score.
 *
 * `GET /api/v1/inventory/vehicles/{id}/inspection`
 *   200 → report
 *   404 → no report recorded for this vehicle
 */

export type InspectionItemStatus = 'Ok' | 'Watch' | 'Attention';

export interface InspectionItem {
  /** Stable code from the fixed checklist (e.g. `body_paint`). Unknown codes are shown as-is. */
  code: string;
  status: InspectionItemStatus | string;
  /** Optional short observation, e.g. `80%` or a note about a scratch. */
  detail: string | null;
}

export interface InspectionReport {
  vehicleId: string;
  /** Overall condition score 0–100 as assessed by the inspector; `null` when not scored. */
  score: number | null;
  /** Person or team that performed the inspection. Never a placeholder. */
  inspectorName: string;
  /** Calendar date of the inspection (ISO `YYYY-MM-DD`). */
  inspectedOn: string;
  /** When the record was stored, used to show the report is current. */
  recordedAt: string;
  note: string | null;
  items: InspectionItem[];
}

export interface InspectionItemInput {
  code: string;
  status: InspectionItemStatus | string;
  detail?: string | null;
}

export interface InspectionReportInput {
  score: number | null;
  inspectorName: string;
  inspectedOn: string;
  note?: string | null;
  items: InspectionItemInput[];
}

const basePath = '/api/v1/inventory/vehicles';

/**
 * Reads the inspection report for a vehicle. A 404 means "no report recorded" and is a
 * normal outcome, not an error. Any other failure propagates so the UI can offer a retry.
 */
export async function fetchInspection(
  vehicleId: string,
  signal?: AbortSignal,
): Promise<InspectionReport | null> {
  const response = await fetch(`${basePath}/${encodeURIComponent(vehicleId)}/inspection`, {
    method: 'GET',
    credentials: 'same-origin',
    headers: { Accept: 'application/json' },
    signal,
  });

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    throw new Error(`Inspection request failed with status ${response.status}`);
  }

  const body = (await response.json()) as InspectionReport;
  return {
    ...body,
    score: typeof body.score === 'number' ? body.score : body.score == null ? null : Number(body.score),
    items: Array.isArray(body.items) ? body.items : [],
  };
}