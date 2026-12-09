import { useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import { useRouter } from 'expo-router';

import { ActionButton, AppScreen, Notice } from '@/components/form-controls';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useAuth } from '@/context/auth-context';
import { ApiError, type Preferences } from '@/lib/api';
import {
  LANGUAGE_OPTIONS,
  reminderChoices,
  timeZoneChoices
} from '@/lib/preferences';

type ValidationMode = 'apercu' | 'automatique';

const modes: Array<{
  value: ValidationMode;
  title: string;
  description: string;
}> = [
  {
    value: 'apercu',
    title: 'Mode aperçu',
    description: 'Les propositions de l’assistant restent à vérifier avant d’être appliquées.'
  },
  {
    value: 'automatique',
    title: 'Mode automatique',
    description: 'Les ajouts simples sans conflit peuvent être appliqués automatiquement.'
  }
];

function Choice({
  selected,
  title,
  description,
  disabled,
  onPress
}: {
  selected: boolean;
  title: string;
  description?: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected, disabled }}
      disabled={disabled}
      onPress={onPress}>
      <ThemedView type="backgroundElement" style={[styles.option, selected ? styles.selected : null]}>
        <View style={styles.radioOuter}>
          {selected ? <View style={styles.radioInner} /> : null}
        </View>
        <View style={styles.optionText}>
          <ThemedText type="smallBold">{title}</ThemedText>
          {description ? <ThemedText themeColor="textSecondary">{description}</ThemedText> : null}
        </View>
      </ThemedView>
    </Pressable>
  );
}

export default function SettingsScreen() {
  const router = useRouter();
  const { user, savePreferences } = useAuth();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const preferences = user?.preferences;

  const onSave = async (patch: Partial<Preferences>) => {
    setSaving(true);
    setError('');
    try {
      await savePreferences(patch);
    } catch (requestError) {
      setError(requestError instanceof ApiError
        ? requestError.message
        : 'Impossible d’enregistrer ces préférences.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppScreen>
      <ActionButton label="Retour à l’agenda" onPress={() => router.back()} secondary />
      <ThemedText type="subtitle" style={styles.title}>Préférences</ThemedText>
      <ThemedText themeColor="textSecondary">
        La langue et le fuseau s’appliquent à l’affichage et à la saisie des horaires.
        Les notifications enregistrent le rappel souhaité sur votre compte.
      </ThemedText>

      <ThemedText type="smallBold">Mode d’ajout</ThemedText>
      <View accessibilityRole="radiogroup" style={styles.group}>
        {modes.map((mode) => (
          <Choice
            key={mode.value}
            selected={preferences?.modeValidation === mode.value}
            title={mode.title}
            description={mode.description}
            disabled={saving}
            onPress={() => {
              if (mode.value !== preferences?.modeValidation) void onSave({ modeValidation: mode.value });
            }}
          />
        ))}
      </View>

      <ThemedText type="smallBold">Langue</ThemedText>
      <View accessibilityRole="radiogroup" style={styles.group}>
        {LANGUAGE_OPTIONS.map((language) => (
          <Choice
            key={language.value}
            selected={preferences?.langue === language.value}
            title={language.label}
            disabled={saving}
            onPress={() => {
              if (language.value !== preferences?.langue) void onSave({ langue: language.value });
            }}
          />
        ))}
      </View>

      <ThemedText type="smallBold">Fuseau horaire</ThemedText>
      <View accessibilityRole="radiogroup" style={styles.group}>
        {timeZoneChoices(preferences?.fuseauHoraire).map((zone) => (
          <Choice
            key={zone.value}
            selected={preferences?.fuseauHoraire === zone.value}
            title={zone.label}
            disabled={saving}
            onPress={() => {
              if (zone.value !== preferences?.fuseauHoraire) void onSave({ fuseauHoraire: zone.value });
            }}
          />
        ))}
      </View>

      <ThemedView type="backgroundElement" style={styles.switchRow}>
        <View style={styles.optionText}>
          <ThemedText type="smallBold">Notifications</ThemedText>
          <ThemedText themeColor="textSecondary">
            Activer le rappel avant chaque événement.
          </ThemedText>
        </View>
        <Switch
          accessibilityLabel="Activer les notifications"
          value={Boolean(preferences?.notificationsActives)}
          disabled={saving}
          onValueChange={(value) => void onSave({ notificationsActives: value })}
          trackColor={{ false: '#c5c8d0', true: '#3567d6' }}
        />
      </ThemedView>

      {preferences?.notificationsActives ? (
        <View accessibilityRole="radiogroup" style={styles.group}>
          {reminderChoices(preferences.delaiRappelMinutes).map((delay) => (
            <Choice
              key={delay.value}
              selected={preferences.delaiRappelMinutes === delay.value}
              title={delay.label}
              disabled={saving}
              onPress={() => {
                if (delay.value !== preferences.delaiRappelMinutes) {
                  void onSave({ delaiRappelMinutes: delay.value });
                }
              }}
            />
          ))}
        </View>
      ) : null}

      {saving ? <ThemedText>Enregistrement…</ThemedText> : null}
      {error ? <Notice message={error} /> : null}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 28, lineHeight: 36 },
  group: { gap: 8 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderWidth: 2,
    borderColor: 'transparent',
    borderRadius: 12
  },
  selected: { borderColor: '#3567d6' },
  optionText: { flex: 1, gap: 4 },
  radioOuter: {
    width: 22,
    height: 22,
    borderWidth: 2,
    borderColor: '#3567d6',
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center'
  },
  radioInner: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#3567d6' },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: 12
  }
});
