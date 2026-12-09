export type DatePreferences = {
  langue?: string;
  fuseauHoraire?: string;
};

function localeFor(langue?: string): string {
  if (langue === 'en') return 'en-GB';
  if (!langue || langue.startsWith('fr')) return 'fr-FR';
  return /^[a-z]{2}(-[A-Za-z]{2})?$/.test(langue) ? langue : 'fr-FR';
}

export function formatDateTime(value: string, preferences?: DatePreferences): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return value;
  const locale = localeFor(preferences?.langue);
  try {
    return new Intl.DateTimeFormat(locale, {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: preferences?.fuseauHoraire || undefined
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat(locale, {
      dateStyle: 'medium',
      timeStyle: 'short'
    }).format(date);
  }
}

function timeZoneOffsetMs(utcMs: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  }).formatToParts(new Date(utcMs));
  const map: Record<string, string> = {};
  for (const part of parts) map[part.type] = part.value;
  let hour = Number(map.hour);
  let day = Number(map.day);
  if (hour === 24) {
    hour = 0;
    day += 1;
  }
  const asUtc = Date.UTC(
    Number(map.year),
    Number(map.month) - 1,
    day,
    hour,
    Number(map.minute),
    Number(map.second)
  );
  return asUtc - utcMs;
}

export function zonedLocalToIso(date: string, time: string, timeZone?: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null;
  const [year, month, day] = date.split('-').map(Number);
  const [hour, minute] = time.split(':').map(Number);
  if (hour > 23 || minute > 59) return null;
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (probe.getUTCFullYear() !== year || probe.getUTCMonth() !== month - 1 || probe.getUTCDate() !== day) {
    return null;
  }

  if (!timeZone) {
    const local = new Date(year, month - 1, day, hour, minute, 0, 0);
    return Number.isFinite(local.getTime()) ? local.toISOString() : null;
  }

  try {
    const utcGuess = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
    const offset = timeZoneOffsetMs(utcGuess, timeZone);
    let utc = utcGuess - offset;
    const adjusted = timeZoneOffsetMs(utc, timeZone);
    if (adjusted !== offset) utc = utcGuess - adjusted;
    const result = new Date(utc);
    return Number.isFinite(result.getTime()) ? result.toISOString() : null;
  } catch {
    const local = new Date(year, month - 1, day, hour, minute, 0, 0);
    return Number.isFinite(local.getTime()) ? local.toISOString() : null;
  }
}
