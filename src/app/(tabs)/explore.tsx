import { useRouter } from 'expo-router';
import { StyleSheet } from 'react-native';

import { ActionButton, AppScreen } from '@/components/form-controls';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useAuth } from '@/context/auth-context';

export default function AccountScreen() {
  const router = useRouter();
  const { user, signOut } = useAuth();

  return (
    <ThemedView style={styles.container}>
      <AppScreen>
        <ThemedText type="subtitle">Mon compte</ThemedText>
        <ThemedView type="backgroundElement" style={styles.card}>
          <ThemedText type="smallBold">{user?.nom}</ThemedText>
          <ThemedText themeColor="textSecondary">{user?.email}</ThemedText>
        </ThemedView>
        <ThemedText type="smallBold">Mode d’ajout</ThemedText>
        <ThemedText themeColor="textSecondary">
          {user?.preferences.modeValidation === 'automatique' ? 'Automatique' : 'Aperçu'}
        </ThemedText>
        <ActionButton label="Modifier mes préférences" onPress={() => router.push('/settings')} />
        <ActionButton label="Se déconnecter" onPress={() => void signOut()} secondary />
      </AppScreen>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  card: { gap: 4, padding: 18, borderRadius: 14 }
});
