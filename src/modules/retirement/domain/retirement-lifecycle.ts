/**
 * D06 / D11 / D15: withdrawal changes ordinary public visibility, not
 * the sensitivity/classification of a retained record. "active" does NOT
 * itself authorize public publication; a separate U02-approved projection
 * must still allow each field.
 */
export type RetirementLifecycle = 'active' | 'retired' | 'unknown';

export function retirementBlocksOrdinaryPublic(
  lifecycle: RetirementLifecycle | unknown,
): boolean {
  return lifecycle !== 'active';
}
