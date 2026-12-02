import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { ActionButton, AppScreen, Field, Notice } from '@/components/form-controls';
import { ThemedText } from '@/components/themed-text';
import { useEvents } from '@/context/events-context';
import { findConflict } from '@/lib/conflicts';
import { combineLocalDateTime, isValidLocalDateTime, localDate, localTime } from '@/lib/datetime-fields';
import { ApiError, type EventInput } from '@/lib/api';

export default function NewEventScreen() {
  const router = useRouter();
  const { events, createEvent } = useEvents();
  const now = new Date();
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(localDate(now));
  const [startTime, setStartTime] = useState(localTime(now));
  const [endTime, setEndTime] = useState(localTime(new Date(now.getTime() + 60 * 60 * 1000)));
  const [location, setLocation] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const submit = async (input: EventInput) => {
    setSaving(true);
    setError('');
    try {
      await createEvent(input);
      router.back();
    } catch (requestError) {
      setError(requestError instanceof ApiError
        ? requestError.message
        : 'Impossible de créer l’événement. Vérifiez la connexion au serveur.');
    } finally {
      setSaving(false);
    }
  };

  const onSave = () => {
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

    const conflict = findConflict(events, input);
    if (conflict) {
      Alert.alert(
        'Conflit d’horaires',
        `Vous avez déjà « ${conflict.titre} » sur ce créneau. Voulez-vous quand même l’ajouter ?`,
        [
          { text: 'Modifier', style: 'cancel' },
          { text: 'Ajouter quand même', onPress: () => void submit(input) }
        ]
      );
      return;
    }

    void submit(input);
  };

  return (
    <AppScreen>
      <ActionButton label="Annuler" onPress={() => router.back()} secondary />
      <ThemedText type="subtitle">Nouvel événement</ThemedText>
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
    </AppScreen>
  );
}
