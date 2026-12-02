export type Preferences = {
  modeValidation: 'apercu' | 'automatique';
  langue: string;
  fuseauHoraire: string;
  notificationsActives: boolean;
  delaiRappelMinutes: number;
};

export type User = {
  id: number;
  nom: string;
  email: string;
  statut: 'actif' | 'suspendu';
  preferences: Preferences;
};

export type Event = {
  id: number | string;
  titre: string;
  dateDebut: string;
  dateFin: string;
  lieu: string | null;
  description: string | null;
  recurrence: string | null;
};

export type Invitation = Pick<Event, 'titre' | 'dateDebut' | 'dateFin' | 'lieu'> & {
  organisateur: string;
};

export type EventInput = {
  titre: string;
  dateDebut: string;
  dateFin: string;
  lieu?: string;
  description?: string;
};

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

const API_BASE_URL = (process.env.EXPO_PUBLIC_API_URL || 'http://localhost:8080/api/v1')
  .replace(/\/+$/, '');

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

async function request<T>(
  path: string,
  options: {
    method?: string;
    token?: string;
    body?: unknown;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.token) headers.Authorization = `Bearer ${options.token}`;

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: options.method || 'GET',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body)
  });
  const responseText = await response.text();
  let payload: unknown;
  if (responseText) {
    try {
      payload = JSON.parse(responseText);
    } catch {
      throw new ApiError('Le serveur a renvoyé une réponse illisible.', response.status);
    }
  }

  if (!response.ok) {
    const error = isRecord(payload) ? payload : {};
    throw new ApiError(
      typeof error.message === 'string' ? error.message : `La requête a échoué (${response.status}).`,
      response.status,
      typeof error.code === 'string' ? error.code : undefined
    );
  }
  if (payload === undefined) {
    return undefined as T;
  }
  return payload as T;
}

export function registerAccount(input: {
  nom: string;
  email: string;
  motDePasse: string;
  consentementIA: true;
}): Promise<{
  message: string;
  utilisateur: Omit<User, 'preferences'>;
}> {
  return request('/auth/register', { method: 'POST', body: input });
}

export function login(email: string, motDePasse: string): Promise<{
  jetonAcces: string;
  expireDans: number;
  utilisateur: Omit<User, 'preferences'>;
}> {
  return request('/auth/login', { method: 'POST', body: { email, motDePasse } });
}

export function logout(token: string): Promise<void> {
  return request('/auth/logout', { method: 'POST', token });
}

export function getCurrentUser(token: string): Promise<User> {
  return request('/me', { token });
}

export function updatePreferences(
  token: string,
  preferences: Partial<Preferences>
): Promise<Preferences> {
  return request('/me/preferences', { method: 'PATCH', token, body: preferences });
}

export function listEvents(token: string): Promise<Event[]> {
  return request('/events', { token });
}

export function createEvent(token: string, event: EventInput): Promise<Event> {
  return request('/events', { method: 'POST', token, body: event });
}

export function updateEvent(
  token: string,
  eventId: number | string,
  event: EventInput
): Promise<Event> {
  return request(`/events/${encodeURIComponent(String(eventId))}`, { method: 'PUT', token, body: event });
}

export function deleteEvent(token: string, eventId: number | string): Promise<void> {
  return request(`/events/${encodeURIComponent(String(eventId))}`, { method: 'DELETE', token });
}

export function createEventShareLink(token: string, eventId: number | string): Promise<{
  shareUrl: string;
  expireLe: string;
}> {
  return request(`/events/${encodeURIComponent(String(eventId))}/share`, { method: 'POST', token });
}

export function getInvitation(token: string): Promise<Invitation> {
  return request(`/invitations/${encodeURIComponent(token)}`);
}
