import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';

import { AppScreen, Notice } from '@/components/form-controls';
import { ThemedText } from '@/components/themed-text';
import { useAuth } from '@/context/auth-context';
import { AppDesign } from '@/constants/app-design';
import { ApiError } from '@/lib/api';

type ValidationMode = 'apercu' | 'automatique';

const reminderOptions = [5, 15, 30, 60];

export default function SettingsScreen() {
  const { user, savePreferences, signOut } = useAuth();
  const [savingKey, setSavingKey] = useState('');
  const [error, setError] = useState('');

  const updatePreference = async (key: string, value: Parameters<typeof savePreferences>[0]) => {
    if (savingKey) return;
    setSavingKey(key);
    setError('');
    try {
      await savePreferences(value);
    } catch (requestError) {
      setError(requestError instanceof ApiError
        ? requestError.message
        : 'Impossible d’enregistrer ce réglage. Réessayez.');
    } finally {
      setSavingKey('');
    }
  };

  const selectedMode = user?.preferences.modeValidation ?? 'apercu';

  return (
    <View style={styles.container}>
      <AppScreen>
        <View style={styles.header}>
          <Text style={styles.eyebrow}>VOTRE ESPACE</Text>
          <ThemedText type="title" style={styles.title}>Réglages</ThemedText>
          <Text style={styles.subtitle}>Personnalisez votre expérience Agenda IA.</Text>
        </View>

        <Section title="MODE DE VALIDATION">
          <View style={styles.modeRow}>
            {([
              ['apercu', 'Aperçu', 'Vérifier chaque proposition'],
              ['automatique', 'Automatique', 'Ajouter les créneaux libres']
            ] as const).map(([mode, title, description]) => {
              const selected = selectedMode === mode;
              return (
                <Pressable
                  key={mode}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected, disabled: Boolean(savingKey) }}
                  disabled={Boolean(savingKey)}
                  onPress={() => void updatePreference('mode', { modeValidation: mode as ValidationMode })}
                  style={[styles.modeCard, selected ? styles.modeCardSelected : null]}>
                  <View style={[styles.radio, selected ? styles.radioSelected : null]}>
                    {selected ? <View style={styles.radioDot} /> : null}
                  </View>
                  <Text style={styles.cardTitle}>{title}</Text>
                  <Text style={styles.cardDescription}>{description}</Text>
                </Pressable>
              );
            })}
          </View>
        </Section>

        <Section title="NOTIFICATIONS">
          {Platform.OS === 'web' ? (
            <Text style={styles.cardDescription}>
              Ces préférences s’appliquent à l’application mobile. Les rappels système ne sont pas pris en charge dans le navigateur.
            </Text>
          ) : null}
          <Pressable
            accessibilityRole="switch"
            accessibilityState={{ checked: user?.preferences.notificationsActives ?? true, disabled: Boolean(savingKey) }}
            disabled={Boolean(savingKey)}
            onPress={() => void updatePreference('notifications', {
              notificationsActives: !(user?.preferences.notificationsActives ?? true)
            })}
            style={styles.settingRow}>
            <View style={styles.settingCopy}>
              <Text style={styles.cardTitle}>Rappels d’événements</Text>
              <Text style={styles.cardDescription}>Recevoir un rappel avant chaque événement.</Text>
            </View>
            <SwitchView enabled={user?.preferences.notificationsActives ?? true} />
          </Pressable>
          <View style={styles.reminderBlock}>
            <Text style={styles.cardTitle}>Me rappeler</Text>
            <View style={styles.reminderRow}>
              {reminderOptions.map((minutes) => {
                const selected = (user?.preferences.delaiRappelMinutes ?? 15) === minutes;
                return (
                  <Pressable
                    key={minutes}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected, disabled: Boolean(savingKey) }}
                    disabled={Boolean(savingKey)}
                    onPress={() => void updatePreference('reminder', { delaiRappelMinutes: minutes })}
                    style={[styles.reminderChip, selected ? styles.reminderChipSelected : null]}>
                    <Text style={[styles.reminderText, selected ? styles.reminderTextSelected : null]}>
                      {minutes} min
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </Section>

        <Section title="LANGUE ET RÉGION">
          <View style={styles.settingRow}>
            <View style={styles.settingCopy}>
              <Text style={styles.cardTitle}>Langue</Text>
              <Text style={styles.cardDescription}>{user?.preferences.langue || 'Français'}</Text>
            </View>
            <Text style={styles.readOnly}>Par défaut</Text>
          </View>
          <View style={[styles.settingRow, styles.rowDivider]}>
            <View style={styles.settingCopy}>
              <Text style={styles.cardTitle}>Fuseau horaire</Text>
              <Text style={styles.cardDescription}>{user?.preferences.fuseauHoraire || 'Africa/Douala'}</Text>
            </View>
            <Text style={styles.readOnly}>Actuel</Text>
          </View>
        </Section>

        <View style={styles.profileCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{user?.nom?.slice(0, 1).toUpperCase() || 'A'}</Text>
          </View>
          <View style={styles.settingCopy}>
            <Text style={styles.cardTitle}>{user?.nom || 'Mon compte'}</Text>
            <Text style={styles.cardDescription}>{user?.email}</Text>
          </View>
        </View>

        {savingKey ? <Text style={styles.status}>Enregistrement…</Text> : null}
        {error ? <Notice message={error} /> : null}

        <Pressable
          accessibilityRole="button"
          onPress={() => void signOut()}
          style={({ pressed }) => [styles.signOutButton, pressed ? styles.pressed : null]}>
          <SymbolView name={{ ios: 'rectangle.portrait.and.arrow.right', android: 'logout', web: 'logout' }} size={18} tintColor={AppDesign.red} />
          <Text style={styles.signOutText}>Se déconnecter</Text>
        </Pressable>
      </AppScreen>
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.sectionContent}>{children}</View>
    </View>
  );
}

function SwitchView({ enabled }: { enabled: boolean }) {
  return (
    <View style={[styles.switch, enabled ? styles.switchEnabled : null]}>
      <View style={[styles.switchThumb, enabled ? styles.switchThumbEnabled : null]} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AppDesign.background },
  header: { gap: 5, marginBottom: 8 },
  eyebrow: { color: AppDesign.accent, fontSize: 11, fontWeight: '700', letterSpacing: 1.4 },
  title: { color: AppDesign.text, fontSize: 30, lineHeight: 38 },
  subtitle: { color: AppDesign.textMuted, fontSize: 14 },
  section: { gap: 9, marginTop: 8 },
  sectionTitle: { color: AppDesign.textMuted, fontSize: 11, fontWeight: '700', letterSpacing: 1.1 },
  sectionContent: {
    overflow: 'hidden', borderRadius: 16, borderWidth: 1, borderColor: AppDesign.border,
    backgroundColor: AppDesign.surface
  },
  modeRow: { flexDirection: 'row', gap: 10 },
  modeCard: {
    flex: 1, minHeight: 116, padding: 14, gap: 8, borderRadius: 15,
    borderWidth: 1, borderColor: AppDesign.border, backgroundColor: AppDesign.surface
  },
  modeCardSelected: { borderColor: AppDesign.accent, backgroundColor: AppDesign.accentSoft },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, borderColor: AppDesign.textMuted, alignItems: 'center', justifyContent: 'center' },
  radioSelected: { borderColor: AppDesign.accent },
  radioDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: AppDesign.accent },
  cardTitle: { color: AppDesign.text, fontSize: 14, fontWeight: '700' },
  cardDescription: { color: AppDesign.textMuted, fontSize: 12, lineHeight: 17 },
  settingCopy: { flex: 1, gap: 3 },
  settingRow: { minHeight: 67, paddingHorizontal: 14, paddingVertical: 11, flexDirection: 'row', alignItems: 'center', gap: 12 },
  reminderBlock: { paddingHorizontal: 14, paddingVertical: 12, gap: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: AppDesign.border },
  reminderRow: { flexDirection: 'row', gap: 8 },
  reminderChip: { minWidth: 54, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: AppDesign.border, alignItems: 'center' },
  reminderChipSelected: { borderColor: AppDesign.accent, backgroundColor: AppDesign.accentSoft },
  reminderText: { color: AppDesign.textMuted, fontSize: 12, fontWeight: '600' },
  reminderTextSelected: { color: AppDesign.accentDark },
  switch: { width: 44, height: 26, borderRadius: 13, backgroundColor: '#D5D8D1', justifyContent: 'center', padding: 3 },
  switchEnabled: { backgroundColor: AppDesign.accent },
  switchThumb: { width: 20, height: 20, borderRadius: 10, backgroundColor: AppDesign.surface },
  switchThumbEnabled: { alignSelf: 'flex-end' },
  rowDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: AppDesign.border },
  readOnly: { color: AppDesign.textMuted, fontSize: 11 },
  profileCard: {
    marginTop: 18, padding: 14, borderRadius: 16, flexDirection: 'row', alignItems: 'center',
    gap: 12, backgroundColor: AppDesign.surface, borderWidth: 1, borderColor: AppDesign.border
  },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: AppDesign.accentSoft },
  avatarText: { color: AppDesign.accentDark, fontSize: 16, fontWeight: '700' },
  signOutButton: {
    minHeight: 46, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center',
    marginTop: 10, marginBottom: 8, borderRadius: 13, backgroundColor: AppDesign.redSoft
  },
  signOutText: { color: AppDesign.red, fontSize: 13, fontWeight: '700' },
  status: { color: AppDesign.textMuted, fontSize: 12, textAlign: 'center', marginTop: 8 },
  pressed: { opacity: 0.72 }
});
