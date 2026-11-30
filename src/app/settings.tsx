import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';

import { ActionButton, AppScreen, Notice } from '@/components/form-controls';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useAuth } from '@/context/auth-context';
import { ApiError } from '@/lib/api';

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

export default function SettingsScreen() {
  const router = useRouter();
  const { user, savePreferences } = useAuth();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const onSelect = async (mode: ValidationMode) => {
    if (mode === user?.preferences.modeValidation || saving) return;
    setSaving(true);
    setError('');
    try {
      await savePreferences({ modeValidation: mode });
    } catch (requestError) {
      setError(requestError instanceof ApiError
        ? requestError.message
        : 'Impossible d’enregistrer le mode de validation.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppScreen>
      <ActionButton label="Retour à l’agenda" onPress={() => router.back()} secondary />
      <ThemedText type="subtitle" style={styles.title}>Mode d’ajout</ThemedText>
      <ThemedText themeColor="textSecondary">
        Choisissez comment les propositions de l’assistant sont traitées.
      </ThemedText>
      {modes.map((mode) => {
        const selected = user?.preferences.modeValidation === mode.value;
        return (
          <Pressable
            key={mode.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected, disabled: saving }}
            disabled={saving}
            onPress={() => void onSelect(mode.value)}>
            <ThemedView type="backgroundElement" style={[styles.option, selected ? styles.selected : null]}>
              <View style={styles.radioOuter}>
                {selected ? <View style={styles.radioInner} /> : null}
              </View>
              <View style={styles.optionText}>
                <ThemedText type="smallBold">{mode.title}</ThemedText>
                <ThemedText themeColor="textSecondary">{mode.description}</ThemedText>
              </View>
            </ThemedView>
          </Pressable>
        );
      })}
      {saving ? <ThemedText>Enregistrement…</ThemedText> : null}
      {error ? <Notice message={error} /> : null}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 28, lineHeight: 36 },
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
  radioInner: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#3567d6' }
});
