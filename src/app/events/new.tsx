import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EventFormField } from '@/components/event-form-field';
import { ThemedText } from '@/components/themed-text';
import { useAuth } from '@/context/auth-context';
import { useEvents } from '@/context/events-context';
import { AppDesign } from '@/constants/app-design';
import { findConflict } from '@/lib/conflicts';
import { combineLocalDateTime, isValidLocalDateTime, localDate, localTime } from '@/lib/datetime-fields';
import { ApiError, type EventInput } from '@/lib/api';

export default function NewEventScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { events, createEvent } = useEvents();
  const now = new Date();
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(localDate(now));
  const [startTime, setStartTime] = useState(localTime(now));
  const [endTime, setEndTime] = useState(localTime(new Date(now.getTime() + 60 * 60 * 1000)));
  const [location, setLocation] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [conflictConfirmation, setConflictConfirmation] = useState<{
    input: EventInput;
    title: string;
  } | null>(null);

  const submit = async (input: EventInput) => {
    if (saving) return;
    setSaving(true);
    setError('');
    setConflictConfirmation(null);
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
      setError('Saisissez une date valide et des heures au format HH:MM.');
      return;
    }
    const start = combineLocalDateTime(date, startTime);
    const end = combineLocalDateTime(date, endTime);
    if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end <= start) {
      setError('Vérifiez la date et les heures : la fin doit être après le début.');
      return;
    }

    const input: EventInput = {
      titre: title.trim(),
      dateDebut: start.toISOString(),
      dateFin: end.toISOString(),
      lieu: location.trim() || undefined
    };

    const conflict = findConflict(events, input);
    if (conflict) {
      setConflictConfirmation({ input, title: conflict.titre });
      return;
    }

    void submit(input);
  };

  const updateField = (setter: (value: string) => void, value: string) => {
    setter(value);
    setConflictConfirmation(null);
    setError('');
  };

  return (
    <View style={styles.page}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Retour"
              onPress={() => router.back()}
              style={styles.backButton}>
              <SymbolView name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} size={19} tintColor={AppDesign.text} />
            </Pressable>
            <View style={styles.heading}>
              <Text style={styles.eyebrow}>VOTRE AGENDA</Text>
              <Text style={styles.title}>Nouvel événement</Text>
            </View>
          </View>

          <View style={styles.formCard}>
            <EventFormField
              label="NOM DE L’ÉVÉNEMENT"
              value={title}
              onChangeText={(value) => updateField(setTitle, value)}
              placeholder="Ex. Réunion d’équipe"
              maxLength={255}
              returnKeyType="next"
            />
            <EventFormField
              label="DATE"
              value={date}
              onChangeText={(value) => updateField(setDate, value)}
              placeholder="AAAA-MM-JJ"
              autoCapitalize="none"
            />
            <View style={styles.row}>
              <EventFormField
                label="DÉBUT"
                value={startTime}
                onChangeText={(value) => updateField(setStartTime, value)}
                placeholder="09:00"
                keyboardType="numbers-and-punctuation"
              />
              <EventFormField
                label="FIN"
                value={endTime}
                onChangeText={(value) => updateField(setEndTime, value)}
                placeholder="10:00"
                keyboardType="numbers-and-punctuation"
              />
            </View>
            <EventFormField
              label="LIEU OU LIEN VISIO"
              value={location}
              onChangeText={(value) => updateField(setLocation, value)}
              placeholder="Ajouter un lieu (facultatif)"
              maxLength={255}
            />
          </View>

          <View style={styles.reminderCard}>
            <View style={styles.reminderIcon}>
              <SymbolView name={{ ios: 'bell', android: 'notifications', web: 'notifications' }} size={18} tintColor={AppDesign.accentDark} />
            </View>
            <View style={styles.reminderCopy}>
              <Text style={styles.reminderTitle}>Rappel</Text>
              <Text style={styles.reminderDescription}>
                {user?.preferences.notificationsActives === false
                  ? 'Les rappels sont désactivés dans vos réglages.'
                  : `${user?.preferences.delaiRappelMinutes ?? 15} min avant · modifiable dans Réglages`}
              </Text>
            </View>
          </View>

          <View style={styles.unavailableNote}>
            <SymbolView name={{ ios: 'info.circle', android: 'info', web: 'info' }} size={16} tintColor={AppDesign.textMuted} />
            <Text style={styles.unavailableText}>Catégories et répétition ne sont pas encore disponibles.</Text>
          </View>

          {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}

          {conflictConfirmation ? (
            <View accessibilityRole="alert" style={styles.conflictCard}>
              <Text style={styles.conflictTitle}>Conflit d’horaires</Text>
              <Text style={styles.conflictDescription}>
                Vous avez déjà « {conflictConfirmation.title} » sur ce créneau. Voulez-vous quand même ajouter cet événement ?
              </Text>
              <View style={styles.conflictActions}>
                <Pressable
                  accessibilityRole="button"
                  disabled={saving}
                  onPress={() => setConflictConfirmation(null)}
                  style={({ pressed }) => [styles.conflictCancelButton, pressed ? styles.pressed : null]}>
                  <Text style={styles.conflictCancelText}>Modifier le créneau</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  disabled={saving}
                  onPress={() => void submit(conflictConfirmation.input)}
                  style={({ pressed }) => [styles.conflictConfirmButton, pressed ? styles.pressed : null]}>
                  <Text style={styles.conflictConfirmText}>Ajouter quand même</Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: saving || !title.trim() || !date || !startTime || !endTime }}
            disabled={saving || !title.trim() || !date || !startTime || !endTime}
            onPress={onSave}
            style={({ pressed }) => [
              styles.saveButton,
              saving || !title.trim() || !date || !startTime || !endTime ? styles.disabled : null,
              pressed ? styles.pressed : null
            ]}>
            <ThemedText style={styles.saveText}>{saving ? 'Enregistrement…' : 'Enregistrer l’événement'}</ThemedText>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.cancelButton}>
            <Text style={styles.cancelText}>Annuler</Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: AppDesign.background },
  safeArea: { flex: 1 },
  content: { flexGrow: 1, gap: 16, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 22 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 2 },
  backButton: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: AppDesign.surface },
  heading: { gap: 3 },
  eyebrow: { color: AppDesign.accent, fontSize: 10, fontWeight: '700', letterSpacing: 1.1 },
  title: { color: AppDesign.text, fontSize: 23, fontWeight: '700' },
  formCard: { gap: 17, padding: 16, borderRadius: 17, borderWidth: 1, borderColor: AppDesign.border, backgroundColor: AppDesign.surface },
  row: { flexDirection: 'row', gap: 12 },
  reminderCard: { flexDirection: 'row', alignItems: 'center', gap: 11, padding: 14, borderRadius: 15, backgroundColor: AppDesign.accentSoft },
  reminderIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: AppDesign.surface },
  reminderCopy: { flex: 1, gap: 3 },
  reminderTitle: { color: AppDesign.text, fontSize: 13, fontWeight: '700' },
  reminderDescription: { color: AppDesign.textMuted, fontSize: 11, lineHeight: 16 },
  unavailableNote: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 3 },
  unavailableText: { flex: 1, color: AppDesign.textMuted, fontSize: 11 },
  error: { padding: 12, borderRadius: 12, color: AppDesign.red, backgroundColor: AppDesign.redSoft, fontSize: 13 },
  conflictCard: { gap: 9, padding: 13, borderRadius: 13, borderWidth: 1, borderColor: '#E8D5AE', backgroundColor: AppDesign.amberSoft },
  conflictTitle: { color: AppDesign.amber, fontSize: 13, fontWeight: '700' },
  conflictDescription: { color: AppDesign.text, fontSize: 12, lineHeight: 18 },
  conflictActions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8, marginTop: 2 },
  conflictCancelButton: { minHeight: 38, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: AppDesign.border, backgroundColor: AppDesign.surface },
  conflictCancelText: { color: AppDesign.text, fontSize: 11, fontWeight: '600' },
  conflictConfirmButton: { minHeight: 38, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 10, backgroundColor: AppDesign.accent },
  conflictConfirmText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  saveButton: { minHeight: 50, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: AppDesign.accent },
  saveText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  cancelButton: { minHeight: 38, alignItems: 'center', justifyContent: 'center' },
  cancelText: { color: AppDesign.textMuted, fontSize: 13, fontWeight: '600' },
  disabled: { opacity: 0.55 },
  pressed: { opacity: 0.75 }
});
