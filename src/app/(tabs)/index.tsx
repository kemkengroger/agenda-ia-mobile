import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DayView } from '@/components/calendar/day-view';
import { ListView } from '@/components/calendar/list-view';
import { MonthView } from '@/components/calendar/month-view';
import { ViewSwitcher, type CalendarViewKind } from '@/components/calendar/view-switcher';
import { WeekView } from '@/components/calendar/week-view';
import { ActionButton, AppScreen, Notice } from '@/components/form-controls';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useAuth } from '@/context/auth-context';
import { useEvents } from '@/context/events-context';
import { startOfDay } from '@/lib/calendar-utils';
import type { LocalEvent } from '@/lib/local-events-store';

export default function AgendaScreen() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const { events, loading, offline, error, pendingCount } = useEvents();
  const [view, setView] = useState<CalendarViewKind>('liste');
  const [anchor, setAnchor] = useState(() => startOfDay(new Date()));

  const openEvent = (event: LocalEvent) => router.push({
    pathname: '/events/[id]/edit',
    params: { id: String(event.id) }
  });
  const openDay = (date: Date) => {
    setAnchor(startOfDay(date));
    setView('jour');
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
            </View>
            <View style={styles.headerActions}>
              <ActionButton label="Réglages" onPress={() => router.push('/settings')} secondary />
              <ActionButton label="Déconnexion" onPress={() => void signOut()} secondary />
            </View>
          </View>

          <ActionButton label="Créer un événement" onPress={() => router.push('/events/new')} />

          {offline ? (
            <Notice message={pendingCount
              ? `Mode hors ligne : ${pendingCount} modification(s) en attente de synchronisation.`
              : 'Mode hors ligne : vos événements locaux restent consultables et modifiables.'} />
          ) : null}
          {error ? <Notice message={error} /> : null}
          {loading ? <ThemedText>Chargement des événements…</ThemedText> : null}

          <ViewSwitcher value={view} onChange={setView} />

          {!loading && view === 'liste' ? <ListView events={events} onSelect={openEvent} /> : null}
          {!loading && view === 'jour' ? (
            <DayView date={anchor} onChangeDate={setAnchor} events={events} onSelect={openEvent} />
          ) : null}
          {!loading && view === 'semaine' ? (
            <WeekView
              anchor={anchor}
              onChangeAnchor={setAnchor}
              events={events}
              onSelectEvent={openEvent}
              onSelectDay={openDay}
            />
          ) : null}
          {!loading && view === 'mois' ? (
            <MonthView anchor={anchor} onChangeAnchor={setAnchor} events={events} onSelectDay={openDay} />
          ) : null}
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
  headerActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }
});
