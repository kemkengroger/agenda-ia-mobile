import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Share } from 'react-native';

import { ActionButton, AppScreen, Field, Notice } from '@/components/form-controls';
import { ThemedText } from '@/components/themed-text';
import { useAuth } from '@/context/auth-context';
import { useEvents } from '@/context/events-context';
import { ApiError, createEventShareLink, type EventInput } from '@/lib/api';
import { findConflict } from '@/lib/conflicts';
import { combineLocalDateTime, isValidLocalDateTime, localDate, localTime } from '@/lib/datetime-fields';
import { formatDateTime } from '@/lib/format';
import { isLocalId } from '@/lib/local-events-store';

export default function EditEventScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { accessToken } = useAuth();
  const { events, loading, updateEvent, deleteEvent } = useEvents();
  const event = events.find((candidate) => String(candidate.id) === id);

  const [loadedEventId, setLoadedEventId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [location, setLocation] = useState('');
  const [saving, setSaving] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [error, setError] = useState('');

  // Populate the form once the event loads, without clobbering further user edits.
  if (event && loadedEventId !== String(event.id)) {
    const start = new Date(event.dateDebut);
    const end = new Date(event.dateFin);
    setLoadedEventId(String(event.id));
    setTitle(event.titre);
    setDate(localDate(start));
    setStartTime(localTime(start));
    setEndTime(localTime(end));
    setLocation(event.lieu ?? '');
  }

  const submit = async (input: EventInput) => {
    if (!event) return;
    setSaving(true);
    setError('');
    try {
      await updateEvent(event.id, input);
      router.back();
    } catch (requestError) {
      setError(requestError instanceof ApiError
        ? requestError.message
        : 'Impossible d’enregistrer les modifications. Vérifiez la connexion au serveur.');
    } finally {
      setSaving(false);
    }
  };

  const onSave = () => {
    if (!event) return;
    if (!isValidLocalDateTime(date, startTime) || !isValidLocalDateTime(date, endTime)) {
      setError('Saisissez une date valide au format AAAA-MM-JJ et des heures au format HH:MM.');
      return;
    }
    const start = combineLocalDateTime(date, startTime);
    const end = combineLocalDateTime(date, endTime);
    if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end <= start) {
      setError('Vérifiez la date et les heures : la fin doit être après le début.');
      return;
    }

    setError('');
    const input: EventInput = {
      titre: title.trim(),
      dateDebut: start.toISOString(),
      dateFin: end.toISOString(),
      lieu: location.trim() || undefined
    };

    const conflict = findConflict(events, input, event.id);
    if (conflict) {
      Alert.alert(
        'Conflit d’horaires',
        `Ce nouveau créneau chevauche « ${conflict.titre} ». Voulez-vous quand même enregistrer ?`,
        [
          { text: 'Modifier', style: 'cancel' },
          { text: 'Enregistrer quand même', onPress: () => void submit(input) }
        ]
      );
      return;
    }

    void submit(input);
  };

  const onDelete = () => {
    if (!event) return;
    Alert.alert(
      'Supprimer cet événement ?',
      'Cette action est définitive et annule son rappel.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setSaving(true);
              setError('');
              try {
                await deleteEvent(event.id);
                router.back();
              } catch (requestError) {
                setError(requestError instanceof ApiError
                  ? requestError.message
                  : 'Impossible de supprimer l’événement. Vérifiez la connexion au serveur.');
                setSaving(false);
              }
            })();
          }
        }
      ]
    );
  };

  const onShare = async () => {
    if (!event || !accessToken || isLocalId(event.id)) return;
    setSharing(true);
    setError('');
    try {
      const { shareUrl, expireLe } = await createEventShareLink(accessToken, event.id);
      await Share.share({
        message: `${event.titre}\n${shareUrl}\nLien valable jusqu’au ${formatDateTime(expireLe)}.`,
        url: shareUrl,
        title: event.titre
      });
    } catch (requestError) {
      setError(requestError instanceof ApiError ? requestError.message : 'Impossible de partager cet événement.');
    } finally {
      setSharing(false);
    }
  };

  if (!event) {
    return (
      <AppScreen>
        <ActionButton label="Retour" onPress={() => router.back()} secondary />
        <ThemedText>{loading ? 'Chargement de l’événement…' : 'Événement introuvable.'}</ThemedText>
      </AppScreen>
    );
  }

  return (
    <AppScreen>
      <ActionButton label="Annuler" onPress={() => router.back()} secondary />
      <ThemedText type="subtitle">Modifier l’événement</ThemedText>
      {event.pendingSync ? (
        <Notice message="Modifications locales non encore synchronisées avec le serveur." />
      ) : null}
      <Field label="Titre" value={title} onChangeText={setTitle} maxLength={255} />
      <Field
        label="Date (AAAA-MM-JJ)"
        value={date}
        onChangeText={setDate}
        placeholder="2026-12-03"
        autoCapitalize="none"
      />
      <Field
        label="Heure de début (HH:MM)"
        value={startTime}
        onChangeText={setStartTime}
        placeholder="14:00"
        keyboardType="numbers-and-punctuation"
      />
      <Field
        label="Heure de fin (HH:MM)"
        value={endTime}
        onChangeText={setEndTime}
        placeholder="15:00"
        keyboardType="numbers-and-punctuation"
      />
      <Field label="Lieu (facultatif)" value={location} onChangeText={setLocation} />
      {error ? <Notice message={error} /> : null}
      <ActionButton
        label={saving ? 'Enregistrement…' : 'Enregistrer'}
        onPress={onSave}
        disabled={saving || !title.trim() || !date || !startTime || !endTime}
      />
      {!isLocalId(event.id) ? (
        <ActionButton
          label={sharing ? 'Création du lien…' : 'Partager par lien'}
          onPress={() => void onShare()}
          disabled={sharing || saving}
          secondary
        />
      ) : null}
      <ActionButton label="Supprimer" onPress={onDelete} disabled={saving} secondary />
    </AppScreen>
  );
}
