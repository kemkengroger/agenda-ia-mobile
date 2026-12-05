import * as Network from 'expo-network';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import {
  ApiError,
  createEvent as createEventRequest,
  deleteEvent as deleteEventRequest,
  listEvents,
  updateEvent as updateEventRequest,
  type Event,
  type EventInput
} from '@/lib/api';
import { useAuth } from '@/context/auth-context';
import {
  isLocalId,
  makeLocalId,
  readCachedEvents,
  readPendingOps,
  sortedOps,
  writeCachedEvents,
  writePendingOps,
  type LocalEvent,
  type PendingOp
} from '@/lib/local-events-store';
import { cancelAllReminders, cancelReminder, rescheduleAllReminders, scheduleReminder } from '@/lib/reminders';

async function isOnline(): Promise<boolean> {
  try {
    const state = await Network.getNetworkStateAsync();
    return Boolean(state.isConnected) && state.isInternetReachable !== false;
  } catch {
    return true; // Network state unavailable (e.g. web): assume online, let the request itself fail if not.
  }
}

type EventsContextValue = {
  events: LocalEvent[];
  loading: boolean;
  offline: boolean;
  error: string;
  pendingCount: number;
  refresh: () => Promise<void>;
  createEvent: (input: EventInput) => Promise<Event>;
  updateEvent: (id: Event['id'], input: EventInput) => Promise<Event>;
  deleteEvent: (id: Event['id']) => Promise<void>;
};

const EventsContext = createContext<EventsContextValue | null>(null);

export function EventsProvider({ children }: { children: ReactNode }) {
  const { accessToken, user } = useAuth();
  const [events, setEvents] = useState<LocalEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState('');
  const opsRef = useRef<Record<string, PendingOp>>({});
  const eventsRef = useRef<LocalEvent[]>([]);
  const reminderDelay = user?.preferences.delaiRappelMinutes ?? 15;
  const remindersEnabled = user?.preferences.notificationsActives ?? true;

  const applyReminder = useCallback((event: Event) => {
    if (!remindersEnabled) return;
    void scheduleReminder(event, reminderDelay);
  }, [remindersEnabled, reminderDelay]);

  const persist = useCallback(async (nextEvents: LocalEvent[]) => {
    eventsRef.current = nextEvents;
    setEvents(nextEvents);
    await writeCachedEvents(nextEvents);
  }, []);

  const persistOps = useCallback(async (nextOps: Record<string, PendingOp>) => {
    opsRef.current = nextOps;
    await writePendingOps(nextOps);
  }, []);

  /** Pushes every queued local change to the server, one by one; merges the authoritative server list afterwards. */
  const syncWithServer = useCallback(async (token: string) => {
    const ops = { ...opsRef.current };
    let currentEvents = await readCachedEvents();

    for (const op of sortedOps(ops)) {
      try {
        if (op.kind === 'create') {
          const serverEvent = await createEventRequest(token, op.input);
          currentEvents = currentEvents
            .filter((event) => event.id !== op.localId)
            .concat(serverEvent);
          delete ops[op.localId];
          await cancelReminder(op.localId);
          applyReminder(serverEvent);
        } else if (op.kind === 'update') {
          const serverEvent = await updateEventRequest(token, op.eventId, op.input);
          currentEvents = currentEvents.map((event) => (
            String(event.id) === op.eventId ? serverEvent : event
          ));
          delete ops[op.eventId];
          applyReminder(serverEvent);
        } else {
          await deleteEventRequest(token, op.eventId);
          currentEvents = currentEvents.filter((event) => String(event.id) !== op.eventId);
          delete ops[op.eventId];
          await cancelReminder(op.eventId);
        }
      } catch (syncError) {
        // Keep this op queued and move on; it will be retried on the next sync.
        console.error('Synchronisation différée pour un événement:', syncError);
      }
    }

    await persistOps(ops);

    const stillPendingIds = new Set(Object.values(ops).map((op) => (
      op.kind === 'create' ? op.localId : op.eventId
    )));
    const serverEvents = await listEvents(token);
    const keptLocalOnly = currentEvents.filter((event) => stillPendingIds.has(String(event.id)));
    const merged: LocalEvent[] = [
      ...serverEvents,
      ...keptLocalOnly.map((event) => ({ ...event, pendingSync: true }))
    ];
    await persist(merged);
  }, [applyReminder, persist, persistOps]);

  const refresh = useCallback(async () => {
    if (!accessToken) return;
    setError('');
    const online = await isOnline();
    setOffline(!online);
    if (online) {
      try {
        await syncWithServer(accessToken);
      } catch (requestError) {
        setError(requestError instanceof ApiError
          ? requestError.message
          : 'Impossible de synchroniser l’agenda avec le serveur.');
      }
    }
    setLoading(false);
  }, [accessToken, syncWithServer]);

  useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      opsRef.current = await readPendingOps();
      const cached = await readCachedEvents();
      eventsRef.current = cached;
      if (active) setEvents(cached);
      await refresh();
    };
    void bootstrap();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken]);

  useEffect(() => {
    const subscription = Network.addNetworkStateListener((state) => {
      const online = Boolean(state.isConnected) && state.isInternetReachable !== false;
      setOffline(!online);
      if (online) void refresh();
    });
    return () => subscription.remove();
  }, [refresh]);

  useEffect(() => {
    if (loading) return;
    const synchronizeReminders = async () => {
      if (!remindersEnabled) {
        await cancelAllReminders();
        return;
      }
      await rescheduleAllReminders(eventsRef.current, reminderDelay);
    };
    void synchronizeReminders().catch((reminderError) => {
      console.error('Impossible de synchroniser les rappels locaux:', reminderError);
      setError('Impossible de synchroniser les rappels locaux.');
    });
  }, [loading, reminderDelay, remindersEnabled]);

  const createEvent = useCallback(async (input: EventInput): Promise<Event> => {
    if (!accessToken) throw new Error('Une session active est requise.');
    const online = await isOnline();
    if (online) {
      try {
        const serverEvent = await createEventRequest(accessToken, input);
        await persist([...eventsRef.current, serverEvent]);
        applyReminder(serverEvent);
        return serverEvent;
      } catch (requestError) {
        if (requestError instanceof ApiError) throw requestError;
        // Else: network-level failure, fall through to the offline path below.
      }
    }
    const localId = makeLocalId();
    const localEvent: LocalEvent = {
      id: localId,
      titre: input.titre,
      dateDebut: input.dateDebut,
      dateFin: input.dateFin,
      lieu: input.lieu ?? null,
      description: input.description ?? null,
      recurrence: null,
      pendingSync: true
    };
    await persistOps({ ...opsRef.current, [localId]: { kind: 'create', localId, input, createdAt: new Date().toISOString() } });
    await persist([...eventsRef.current, localEvent]);
    applyReminder(localEvent);
    setOffline(true);
    return localEvent;
  }, [accessToken, applyReminder, persist, persistOps]);

  const updateEvent = useCallback(async (id: Event['id'], input: EventInput): Promise<Event> => {
    if (!accessToken) throw new Error('Une session active est requise.');
    const key = String(id);
    const existingOp = opsRef.current[key];

    if (isLocalId(id)) {
      const mergedInput = existingOp?.kind === 'create' ? { ...existingOp.input, ...input } : input;
      await persistOps({ ...opsRef.current, [key]: { kind: 'create', localId: key, input: mergedInput, createdAt: existingOp?.createdAt ?? new Date().toISOString() } });
      const localEvent: LocalEvent = {
        id,
        titre: mergedInput.titre,
        dateDebut: mergedInput.dateDebut,
        dateFin: mergedInput.dateFin,
        lieu: mergedInput.lieu ?? null,
        description: mergedInput.description ?? null,
        recurrence: null,
        pendingSync: true
      };
      await persist(eventsRef.current.map((event) => (event.id === id ? localEvent : event)));
      applyReminder(localEvent);
      return localEvent;
    }

    const online = await isOnline();
    if (online) {
      try {
        const serverEvent = await updateEventRequest(accessToken, id, input);
        await persist(eventsRef.current.map((event) => (String(event.id) === key ? serverEvent : event)));
        applyReminder(serverEvent);
        return serverEvent;
      } catch (requestError) {
        if (requestError instanceof ApiError) throw requestError;
      }
    }
    await persistOps({ ...opsRef.current, [key]: { kind: 'update', eventId: key, input, createdAt: new Date().toISOString() } });
    const localEvent: LocalEvent = {
      id,
      titre: input.titre,
      dateDebut: input.dateDebut,
      dateFin: input.dateFin,
      lieu: input.lieu ?? null,
      description: input.description ?? null,
      recurrence: null,
      pendingSync: true
    };
    await persist(eventsRef.current.map((event) => (String(event.id) === key ? localEvent : event)));
    applyReminder(localEvent);
    setOffline(true);
    return localEvent;
  }, [accessToken, applyReminder, persist, persistOps]);

  const deleteEvent = useCallback(async (id: Event['id']): Promise<void> => {
    if (!accessToken) throw new Error('Une session active est requise.');
    const key = String(id);
    await cancelReminder(id);

    if (isLocalId(id)) {
      const nextOps = { ...opsRef.current };
      delete nextOps[key];
      await persistOps(nextOps);
      await persist(eventsRef.current.filter((event) => event.id !== id));
      return;
    }

    const online = await isOnline();
    if (online) {
      try {
        await deleteEventRequest(accessToken, id);
        await persist(eventsRef.current.filter((event) => String(event.id) !== key));
        return;
      } catch (requestError) {
        if (requestError instanceof ApiError) throw requestError;
      }
    }
    await persistOps({ ...opsRef.current, [key]: { kind: 'delete', eventId: key, createdAt: new Date().toISOString() } });
    await persist(eventsRef.current.filter((event) => String(event.id) !== key));
    setOffline(true);
  }, [accessToken, persist, persistOps]);

  const pendingCount = useMemo(
    () => events.filter((event) => event.pendingSync).length,
    [events]
  );

  const value = useMemo<EventsContextValue>(() => ({
    events,
    loading,
    offline,
    error,
    pendingCount,
    refresh,
    createEvent,
    updateEvent,
    deleteEvent
  }), [events, loading, offline, error, pendingCount, refresh, createEvent, updateEvent, deleteEvent]);

  return <EventsContext.Provider value={value}>{children}</EventsContext.Provider>;
}

export function useEvents(): EventsContextValue {
  const context = useContext(EventsContext);
  if (!context) throw new Error('useEvents doit être utilisé dans EventsProvider.');
  return context;
}
