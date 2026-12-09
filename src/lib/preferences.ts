export const LANGUAGE_OPTIONS = [
  { value: 'fr' as const, label: 'Français' },
  { value: 'en' as const, label: 'English' }
];

export const TIME_ZONE_OPTIONS = [
  { value: 'Africa/Douala', label: 'Douala (WAT)' },
  { value: 'Africa/Lagos', label: 'Lagos (WAT)' },
  { value: 'Africa/Abidjan', label: 'Abidjan (GMT)' },
  { value: 'Africa/Dakar', label: 'Dakar (GMT)' },
  { value: 'Africa/Kinshasa', label: 'Kinshasa (WAT)' },
  { value: 'Africa/Nairobi', label: 'Nairobi (EAT)' },
  { value: 'Europe/Paris', label: 'Paris (CET/CEST)' },
  { value: 'Europe/London', label: 'Londres (GMT/BST)' },
  { value: 'UTC', label: 'UTC' }
];

export const REMINDER_OPTIONS = [
  { value: 5, label: '5 minutes avant' },
  { value: 15, label: '15 minutes avant' },
  { value: 30, label: '30 minutes avant' },
  { value: 60, label: '1 heure avant' },
  { value: 1440, label: '1 jour avant' }
];

export function deviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Douala';
  } catch {
    return 'Africa/Douala';
  }
}

export function languageLabel(value: string | undefined): string {
  return LANGUAGE_OPTIONS.find((option) => option.value === value)?.label || value || 'Français';
}

export function timeZoneLabel(value: string | undefined): string {
  return TIME_ZONE_OPTIONS.find((option) => option.value === value)?.label || value || 'Africa/Douala';
}

export function reminderLabel(value: number | undefined): string {
  return REMINDER_OPTIONS.find((option) => option.value === value)?.label
    || `${value ?? 15} minutes avant`;
}

export function timeZoneChoices(current?: string): Array<{ value: string; label: string }> {
  const device = deviceTimeZone();
  const extras: Array<{ value: string; label: string }> = [];
  for (const value of [device, current]) {
    if (!value
      || TIME_ZONE_OPTIONS.some((option) => option.value === value)
      || extras.some((option) => option.value === value)) {
      continue;
    }
    extras.push({
      value,
      label: value === device ? `Cet appareil (${value})` : value
    });
  }
  return [...extras, ...TIME_ZONE_OPTIONS];
}

export function reminderChoices(current?: number): Array<{ value: number; label: string }> {
  if (current === undefined || REMINDER_OPTIONS.some((option) => option.value === current)) {
    return REMINDER_OPTIONS;
  }
  return [{ value: current, label: reminderLabel(current) }, ...REMINDER_OPTIONS];
}
