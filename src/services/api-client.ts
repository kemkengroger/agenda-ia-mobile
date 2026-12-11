import { ErreurAPI } from '@/types/api';

// URL de l'API Gateway (Palier 1 - OpenAPI)
const GATEWAY_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:8080/api/v1';
const AI_TIMEOUT_MS = 15000; // Délai minimal gateway de 15s pour /ai/requests

let authToken: string | null = 'mock-jwt-token-palier1';

export function setAuthToken(token: string | null) {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

export class ApiClientError extends Error {
  code: string;
  status: number;
  details?: { champ: string; message: string }[];

  constructor(status: number, err: ErreurAPI) {
    super(err.message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = err.code;
    this.details = err.details;
  }
}

export function estErreurReseauOuIndisponible(error: unknown): boolean {
  if (error instanceof ApiClientError) {
    return (
      error.code === 'RESEAU_INDISPONIBLE' ||
      error.code === 'TIMEOUT' ||
      error.code === 'IA_INDISPONIBLE' ||
      error.status === 0 ||
      error.status === 408 ||
      error.status === 502 ||
      error.status === 503 ||
      error.status === 504
    );
  }
  return true;
}

interface RequestOptions extends RequestInit {
  timeoutMs?: number;
  skipAuth?: boolean;
  idempotencyKey?: string;
}

export async function apiRequest<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  const {
    timeoutMs = 10000,
    skipAuth = false,
    idempotencyKey,
    headers,
    ...fetchOptions
  } = options;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  const requestHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(headers as Record<string, string>),
  };

  if (!skipAuth && authToken) {
    requestHeaders['Authorization'] = `Bearer ${authToken}`;
  }

  if (idempotencyKey) {
    requestHeaders['Idempotency-Key'] = idempotencyKey;
  }

  try {
    const response = await fetch(`${GATEWAY_URL}${endpoint}`, {
      ...fetchOptions,
      headers: requestHeaders,
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (response.status === 204) {
      return undefined as T;
    }

    const data = await response.json();

    if (!response.ok) {
      throw new ApiClientError(response.status, {
        code: data.code || 'ERREUR_INCONNUE',
        message: data.message || 'Une erreur est survenue lors de la communication avec le serveur.',
        details: data.details,
      });
    }

    return data as T;
  } catch (error: any) {
    clearTimeout(timeoutId);
    if (error.name === 'AbortError') {
      throw new ApiClientError(408, {
        code: 'TIMEOUT',
        message: 'Le serveur met trop de temps à répondre.',
      });
    }
    if (error instanceof ApiClientError) {
      throw error;
    }
    throw new ApiClientError(503, {
      code: 'RESEAU_INDISPONIBLE',
      message: 'Impossible de joindre la passerelle API.',
    });
  }
}

export { AI_TIMEOUT_MS };
