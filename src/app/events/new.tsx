import { useRouter } from 'expo-router';
import { useState } from 'react';

import { ActionButton, AppScreen, Field, Notice } from '@/components/form-controls';
import { ThemedText } from '@/components/themed-text';
import { useAuth } from '@/context/auth-context';
import { ApiError, createEvent } from '@/lib/api';
import { zonedLocalToIso } from '@/lib/format';
import { timeZoneLabel } from '@/lib/preferences';

function localDate(value: Date): string {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const day = String(value.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function localTime(value: Date): string {
  return `${String(value.getHours()).padStart(2, '0')}:${String(value.getMinutes()).padStart(2, '0')}`;
}

function isValidDate(date: string): boolean {
  return zonedLocalToIso(date, '00:00') !== null;
}

function isValidTime(time: string): boolean {
  return /^\d{2}:\d{2}$/.test(time) && zonedLocalToIso('2026-01-01', time) !== null;
}

export default function NewEventScreen() {
  const router = useRouter();
  const { accessToken, user } = useAuth();
  const now = new Date();
  const later = new Date(now.getTime() + 60 * 60 * 1000);
  const endDefault = later.getDate() === now.getDate() ? localTime(later) : '23:59';
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(localDate(now));
  const [startTime, setStartTime] = useState(localTime(now));
  const [endTime, setEndTime] = useState(endDefault);
  const [location, setLocation] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const onSave = async () => {
    if (!accessToken) return;
    if (!isValidDate(date) || !isValidTime(startTime) || !isValidTime(endTime)) {
      setError('Saisissez une date valide au format AAAA-MM-JJ et des heures au format HH:MM.');
      return;
    }
    const timeZone = user?.preferences.fuseauHoraire;
    const dateDebut = zonedLocalToIso(date, startTime, timeZone);
    const dateFin = zonedLocalToIso(date, endTime, timeZone);
    if (!dateDebut || !dateFin || Date.parse(dateFin) <= Date.parse(dateDebut)) {
      setError('Vérifiez la date et les heures : la fin doit être après le début.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      await createEvent(accessToken, {
        titre: title.trim(),
        dateDebut,
        dateFin,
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
      <ThemedText themeColor="textSecondary">
        Les heures sont enregistrées dans le fuseau {timeZoneLabel(user?.preferences.fuseauHoraire)}.
      </ThemedText>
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
