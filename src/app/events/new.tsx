import { useRouter } from 'expo-router';
import { useState } from 'react';

import { ActionButton, AppScreen, Field, Notice } from '@/components/form-controls';
import { ThemedText } from '@/components/themed-text';
import { useAuth } from '@/context/auth-context';
import { ApiError, createEvent } from '@/lib/api';

function localDate(value: Date): string {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const day = String(value.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function localTime(value: Date): string {
  return `${String(value.getHours()).padStart(2, '0')}:${String(value.getMinutes()).padStart(2, '0')}`;
}

function isValidLocalDateTime(date: string, time: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return false;
  const [year, month, day] = date.split('-').map(Number);
  const [hour, minute] = time.split(':').map(Number);
  const parsed = new Date(year, month - 1, day, hour, minute);
  return parsed.getFullYear() === year
    && parsed.getMonth() === month - 1
    && parsed.getDate() === day
    && parsed.getHours() === hour
    && parsed.getMinutes() === minute;
}

export default function NewEventScreen() {
  const router = useRouter();
  const { accessToken } = useAuth();
  const now = new Date();
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(localDate(now));
  const [startTime, setStartTime] = useState(localTime(now));
  const [endTime, setEndTime] = useState(localTime(new Date(now.getTime() + 60 * 60 * 1000)));
  const [location, setLocation] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const onSave = async () => {
    if (!accessToken) return;
    if (!isValidLocalDateTime(date, startTime) || !isValidLocalDateTime(date, endTime)) {
      setError('Saisissez une date valide au format AAAA-MM-JJ et des heures au format HH:MM.');
      return;
    }
    const start = new Date(`${date}T${startTime}:00`);
    const end = new Date(`${date}T${endTime}:00`);
    if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end <= start) {
      setError('Vérifiez la date et les heures : la fin doit être après le début.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      await createEvent(accessToken, {
        titre: title.trim(),
        dateDebut: start.toISOString(),
        dateFin: end.toISOString(),
        lieu: location.trim() || undefined
      });
      router.back();
    } catch (requestError) {
      setError(requestError instanceof ApiError
        ? requestError.message
        : 'Impossible de créer l’événement. Vérifiez la connexion au serveur.');
    } finally {
      setSaving(false);
    }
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
        onPress={() => void onSave()}
        disabled={saving || !title.trim() || !date || !startTime || !endTime}
      />
    </AppScreen>
  );
}
