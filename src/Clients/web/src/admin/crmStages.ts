/**
 * CRM pipeline mapping for real Commerce lead statuses (`PurchaseRequestStatus`:
 * Received, Contacted, Quoted, Accepted, Lost, Closed). The board shows four columns; the
 * terminal `Accepted`/`Closed`/`Lost` states share the last column but keep their exact tag.
 */
export type CrmStage = 'received' | 'contacted' | 'quoted' | 'terminal';

export const CRM_STAGES: CrmStage[] = ['received', 'contacted', 'quoted', 'terminal'];

export function stageOf(status: string): CrmStage {
  switch (status) {
    case 'Received':
      return 'received';
    case 'Contacted':
      return 'contacted';
    case 'Quoted':
      return 'quoted';
    default:
      return 'terminal';
  }
}

/** The exact terminal outcome, for an honest per-card tag; unknown values fall through. */
export function terminalKind(status: string): 'accepted' | 'closed' | 'lost' | 'other' {
  switch (status) {
    case 'Accepted':
      return 'accepted';
    case 'Closed':
      return 'closed';
    case 'Lost':
      return 'lost';
    default:
      return 'other';
  }
}

export type CrmAction = 'contacted' | 'closed' | 'quoted';

/**
 * The action implied by dropping a lead on a column, or `null` when the move is not allowed by
 * the server state machine (never guess): terminal leads never reopen and Received cannot be a target.
 */
export function dropAction(target: CrmStage, status: string): CrmAction | null {
  const from = stageOf(status);
  if (target === from) return null;
  if (target === 'contacted' && from === 'received') return 'contacted';
  if (target === 'quoted' && (from === 'received' || from === 'contacted')) return 'quoted';
  if (target === 'terminal' && from !== 'terminal') return 'closed';
  return null;
}
