import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Event, EventInput } from '@/lib/api';

const CACHE_KEY = 'agenda-ia.events-cache';
const PENDING_OPS_KEY = 'agenda-ia.pending-ops';
const LOCAL_ID_PREFIX = 'local-';

/** An event kept in the on-device cache; `pendingSync` marks one with an unsynced local change. */
export type LocalEvent = Event & { pendingSync?: boolean };

export type PendingOp =
  | { kind: 'create'; localId: string; input: EventInput; createdAt: string }
  | { kind: 'update'; eventId: string; input: EventInput; createdAt: string }
  | { kind: 'delete'; eventId: string; createdAt: string };

export function isLocalId(id: Event['id']): boolean {
  return String(id).startsWith(LOCAL_ID_PREFIX);
}

export function makeLocalId(): string {
  return `${LOCAL_ID_PREFIX}${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function readCachedEvents(): Promise<LocalEvent[]> {
  const raw = await AsyncStorage.getItem(CACHE_KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw) as LocalEvent[];
  } catch {
    return [];
  }
}

export async function writeCachedEvents(events: LocalEvent[]): Promise<void> {
  await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(events));
}

export async function readPendingOps(): Promise<Record<string, PendingOp>> {
  const raw = await AsyncStorage.getItem(PENDING_OPS_KEY);
  if (!raw) return {};
  try {
    return JSON.parse(raw) as Record<string, PendingOp>;
  } catch {
    return {};
  }
}

export async function writePendingOps(ops: Record<string, PendingOp>): Promise<void> {
  await AsyncStorage.setItem(PENDING_OPS_KEY, JSON.stringify(ops));
}

export function sortedOps(ops: Record<string, PendingOp>): PendingOp[] {
  return Object.values(ops).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}
