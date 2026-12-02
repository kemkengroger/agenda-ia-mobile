import type { Event } from '@/lib/api';

export function startOfDay(value: Date): Date {
  const result = new Date(value);
  result.setHours(0, 0, 0, 0);
  return result;
}

export function addDays(value: Date, days: number): Date {
  const result = new Date(value);
  result.setDate(result.getDate() + days);
  return result;
}

export function isSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear()
    && a.getMonth() === b.getMonth()
    && a.getDate() === b.getDate();
}

/** Monday-first start of the week containing `value`. */
export function startOfWeek(value: Date): Date {
  const result = startOfDay(value);
  const isoDayIndex = (result.getDay() + 6) % 7; // 0 = Monday
  return addDays(result, -isoDayIndex);
}

export function startOfMonth(value: Date): Date {
  return new Date(value.getFullYear(), value.getMonth(), 1);
}

export function endOfMonth(value: Date): Date {
  return new Date(value.getFullYear(), value.getMonth() + 1, 0);
}

export function eventsOnDay(events: Event[], day: Date): Event[] {
  const dayStart = startOfDay(day).getTime();
  const dayEnd = addDays(startOfDay(day), 1).getTime();
  return events.filter((event) => {
    const start = new Date(event.dateDebut).getTime();
    const end = new Date(event.dateFin).getTime();
    return start < dayEnd && end > dayStart;
  });
}

export function sortByStart(events: Event[]): Event[] {
  return [...events].sort((a, b) => new Date(a.dateDebut).getTime() - new Date(b.dateDebut).getTime());
}

export function formatDayHeader(value: Date): string {
  return new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).format(value);
}

export function formatWeekRange(weekStart: Date): string {
  const weekEnd = addDays(weekStart, 6);
  const sameMonth = weekStart.getMonth() === weekEnd.getMonth();
  const startLabel = new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: sameMonth ? undefined : 'short'
  }).format(weekStart);
  const endLabel = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }).format(weekEnd);
  return `${startLabel} – ${endLabel}`;
}

export function formatMonthHeader(value: Date): string {
  const label = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(value);
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function formatTimeRange(event: Event): string {
  const formatter = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });
  return `${formatter.format(new Date(event.dateDebut))} – ${formatter.format(new Date(event.dateFin))}`;
}

/** Calendar grid cells for a month view: always full weeks (Mon–Sun), padded into neighboring months. */
export function monthGridDays(monthAnchor: Date): Date[] {
  const firstOfMonth = startOfMonth(monthAnchor);
  const gridStart = startOfWeek(firstOfMonth);
  const lastOfMonth = endOfMonth(monthAnchor);
  const gridEnd = startOfWeek(lastOfMonth);
  const days: Date[] = [];
  for (let cursor = gridStart; cursor.getTime() <= gridEnd.getTime(); cursor = addDays(cursor, 1)) {
    days.push(cursor);
  }
  // Ensure full trailing week.
  while (days.length % 7 !== 0) {
    days.push(addDays(days[days.length - 1], 1));
  }
  return days;
}
