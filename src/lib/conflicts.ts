import type { Event, EventInput } from '@/lib/api';

/**
 * Returns the first existing event whose time range overlaps the candidate's,
 * excluding `excludeId` (the event being edited, if any). Per the spec, two
 * events conflict when their [début, fin) ranges intersect.
 */
export function findConflict(
  events: Event[],
  candidate: Pick<EventInput, 'dateDebut' | 'dateFin'>,
  excludeId?: Event['id']
): Event | null {
  const start = new Date(candidate.dateDebut).getTime();
  const end = new Date(candidate.dateFin).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return null;

  return events.find((event) => {
    if (excludeId !== undefined && String(event.id) === String(excludeId)) return false;
    const eventStart = new Date(event.dateDebut).getTime();
    const eventEnd = new Date(event.dateFin).getTime();
    return start < eventEnd && end > eventStart;
  }) ?? null;
}
