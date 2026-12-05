import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EventFormField } from '@/components/event-form-field';
import { Notice } from '@/components/form-controls';
import { useAuth } from '@/context/auth-context';
import { useEvents } from '@/context/events-context';
import { AppDesign } from '@/constants/app-design';
import { ApiError, createEventShareLink, type EventInput } from '@/lib/api';
import { findConflict } from '@/lib/conflicts';
import { combineLocalDateTime, isValidLocalDateTime, localDate, localTime } from '@/lib/datetime-fields';
import { formatDateTime } from '@/lib/format';
import { isLocalId } from '@/lib/local-events-store';

export default function EditEventScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { accessToken, user } = useAuth();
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

    const deleteCurrentEvent = () => {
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
    };

    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.confirm(
        'Supprimer cet événement ?\n\nCette action est définitive et annule son rappel.'
      )) {
        deleteCurrentEvent();
      }
      return;
    }

    Alert.alert(
      'Supprimer cet événement ?',
      'Cette action est définitive et annule son rappel.',
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Supprimer', style: 'destructive', onPress: deleteCurrentEvent }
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
      <View style={styles.page}>
        <SafeAreaView style={styles.safeArea}>
          <View style={styles.content}>
            <Pressable onPress={() => router.back()} style={styles.backButton}>
              <SymbolView name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} size={19} tintColor={AppDesign.text} />
            </Pressable>
            <Text style={styles.message}>{loading ? 'Chargement de l’événement…' : 'Événement introuvable.'}</Text>
          </View>
        </SafeAreaView>
      </View>
    );
  }

  return (
    <View style={styles.page}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <Pressable accessibilityRole="button" accessibilityLabel="Retour" onPress={() => router.back()} style={styles.backButton}>
              <SymbolView name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} size={19} tintColor={AppDesign.text} />
            </Pressable>
            <View>
              <Text style={styles.eyebrow}>VOTRE AGENDA</Text>
              <Text style={styles.title}>Modifier l’événement</Text>
            </View>
          </View>
          {event.pendingSync ? (
            <Notice message="Modifications locales non encore synchronisées avec le serveur." />
          ) : null}
          <View style={styles.formCard}>
            <EventFormField label="NOM DE L’ÉVÉNEMENT" value={title} onChangeText={setTitle} maxLength={255} />
            <EventFormField label="DATE" value={date} onChangeText={setDate} placeholder="AAAA-MM-JJ" autoCapitalize="none" />
            <View style={styles.row}>
              <EventFormField label="DÉBUT" value={startTime} onChangeText={setStartTime} placeholder="14:00" keyboardType="numbers-and-punctuation" />
              <EventFormField label="FIN" value={endTime} onChangeText={setEndTime} placeholder="15:00" keyboardType="numbers-and-punctuation" />
            </View>
            <EventFormField label="LIEU OU LIEN VISIO" value={location} onChangeText={setLocation} placeholder="Ajouter un lieu (facultatif)" />
          </View>
          <View style={styles.reminderCard}>
            <SymbolView name={{ ios: 'bell', android: 'notifications', web: 'notifications' }} size={18} tintColor={AppDesign.accentDark} />
            <Text style={styles.reminderText}>
              {user?.preferences.notificationsActives === false
                ? 'Les rappels sont désactivés dans vos réglages.'
                : `Rappel ${user?.preferences.delaiRappelMinutes ?? 15} min avant`}
            </Text>
          </View>
          {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
          <Pressable
            accessibilityRole="button"
            onPress={onSave}
            disabled={saving || !title.trim() || !date || !startTime || !endTime}
            style={({ pressed }) => [styles.primaryButton, saving ? styles.disabled : null, pressed ? styles.pressed : null]}>
            <Text style={styles.primaryText}>{saving ? 'Enregistrement…' : 'Enregistrer les modifications'}</Text>
          </Pressable>
          {!isLocalId(event.id) ? (
            <Pressable onPress={() => void onShare()} disabled={sharing || saving} style={styles.secondaryButton}>
              <SymbolView name={{ ios: 'square.and.arrow.up', android: 'share', web: 'share' }} size={17} tintColor={AppDesign.accentDark} />
              <Text style={styles.secondaryText}>{sharing ? 'Création du lien…' : 'Partager par lien'}</Text>
            </Pressable>
          ) : null}
          <Pressable onPress={onDelete} disabled={saving} style={styles.deleteButton}>
            <Text style={styles.deleteText}>Supprimer l’événement</Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: AppDesign.background },
  safeArea: { flex: 1 },
  content: { flexGrow: 1, gap: 15, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 22 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 2 },
  backButton: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: AppDesign.surface },
  eyebrow: { color: AppDesign.accent, fontSize: 10, fontWeight: '700', letterSpacing: 1.1 },
  title: { color: AppDesign.text, fontSize: 23, fontWeight: '700', marginTop: 3 },
  formCard: { gap: 17, padding: 16, borderRadius: 17, borderWidth: 1, borderColor: AppDesign.border, backgroundColor: AppDesign.surface },
  row: { flexDirection: 'row', gap: 12 },
  reminderCard: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 13, borderRadius: 14, backgroundColor: AppDesign.accentSoft },
  reminderText: { flex: 1, color: AppDesign.textMuted, fontSize: 12 },
  error: { padding: 12, borderRadius: 12, color: AppDesign.red, backgroundColor: AppDesign.redSoft, fontSize: 13 },
  primaryButton: { minHeight: 50, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: AppDesign.accent },
  primaryText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  secondaryButton: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 13, borderWidth: 1, borderColor: AppDesign.border, backgroundColor: AppDesign.surface },
  secondaryText: { color: AppDesign.accentDark, fontSize: 13, fontWeight: '700' },
  deleteButton: { minHeight: 42, alignItems: 'center', justifyContent: 'center' },
  deleteText: { color: AppDesign.red, fontSize: 13, fontWeight: '600' },
  message: { color: AppDesign.text, fontSize: 14 },
  disabled: { opacity: 0.55 },
  pressed: { opacity: 0.75 }
});
