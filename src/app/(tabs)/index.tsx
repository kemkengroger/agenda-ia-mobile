import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActionButton, AppScreen, Notice } from '@/components/form-controls';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useAuth } from '@/context/auth-context';
import { ApiError, createEventShareLink, listEvents, type Event } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { timeZoneLabel } from '@/lib/preferences';

export default function HomeScreen() {
  const router = useRouter();
  const { accessToken, user, signOut } = useAuth();
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sharingId, setSharingId] = useState<string | null>(null);

  const refreshEvents = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError('');
    try {
      setEvents(await listEvents(accessToken));
    } catch (requestError) {
      setError(requestError instanceof ApiError ? requestError.message : 'Impossible de charger les événements.');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useFocusEffect(useCallback(() => {
    void refreshEvents();
  }, [refreshEvents]));

  const onShare = async (event: Event) => {
    if (!accessToken) return;
    setSharingId(String(event.id));
    setError('');
    try {
      const { shareUrl, expireLe } = await createEventShareLink(accessToken, event.id);
      await Share.share({
        message: `${event.titre}\n${shareUrl}\nLien valable jusqu’au ${formatDateTime(expireLe, user?.preferences)}.`,
        url: shareUrl,
        title: event.titre
      });
    } catch (requestError) {
      setError(requestError instanceof Error && requestError.name === 'AbortError'
        ? ''
        : requestError instanceof ApiError
          ? requestError.message
          : 'Impossible de partager cet événement.');
    } finally {
      setSharingId(null);
    }
  };

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <AppScreen>
          <View style={styles.header}>
            <View style={styles.heading}>
              <ThemedText type="title" style={styles.title}>Mon agenda</ThemedText>
              <ThemedText themeColor="textSecondary">
                {user ? `Bonjour ${user.nom}` : 'Vos événements'}
              </ThemedText>
              {user ? (
                <ThemedText themeColor="textSecondary">
                  Horaires affichés : {timeZoneLabel(user.preferences.fuseauHoraire)}
                </ThemedText>
              ) : null}
            </View>
            <View style={styles.headerActions}>
              <ActionButton label="Réglages" onPress={() => router.push('/settings')} secondary />
              <ActionButton label="Déconnexion" onPress={() => void signOut()} secondary />
            </View>
          </View>

          <ActionButton label="Créer un événement" onPress={() => router.push('/events/new')} />
          {error ? <Notice message={error} /> : null}
          {loading ? <ThemedText>Chargement des événements…</ThemedText> : null}
          {!loading && !events.length ? (
            <ThemedText themeColor="textSecondary">
              Aucun événement pour le moment. Créez-en un pour commencer à partager votre agenda.
            </ThemedText>
          ) : null}
          {events.map((event) => (
            <ThemedView key={String(event.id)} type="backgroundElement" style={styles.eventCard}>
              <View style={styles.eventDetails}>
                <ThemedText type="subtitle" style={styles.eventTitle}>{event.titre}</ThemedText>
                <ThemedText>{formatDateTime(event.dateDebut, user?.preferences)}</ThemedText>
                <ThemedText themeColor="textSecondary">{event.lieu || 'Lieu non précisé'}</ThemedText>
              </View>
              <ActionButton
                label={sharingId === String(event.id) ? 'Création du lien…' : 'Partager par lien'}
                onPress={() => void onShare(event)}
                disabled={sharingId !== null}
                secondary
              />
            </ThemedView>
          ))}
        </AppScreen>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  header: { gap: 16 },
  heading: { gap: 4 },
  title: { fontSize: 32, lineHeight: 40 },
  headerActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  eventCard: { gap: 16, padding: 18, borderRadius: 16 },
  eventDetails: { gap: 4 },
  eventTitle: { fontSize: 20, lineHeight: 28 }
});
