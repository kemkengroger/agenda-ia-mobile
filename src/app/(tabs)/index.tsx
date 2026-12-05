import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SymbolView } from 'expo-symbols';

import { DayView } from '@/components/calendar/day-view';
import { ListView } from '@/components/calendar/list-view';
import { MonthView } from '@/components/calendar/month-view';
import { ViewSwitcher, type CalendarViewKind } from '@/components/calendar/view-switcher';
import { WeekView } from '@/components/calendar/week-view';
import { AppScreen, Notice } from '@/components/form-controls';
import { ThemedText } from '@/components/themed-text';
import { AppDesign } from '@/constants/app-design';
import { useAuth } from '@/context/auth-context';
import { useEvents } from '@/context/events-context';
import { startOfDay } from '@/lib/calendar-utils';
import type { LocalEvent } from '@/lib/local-events-store';

export default function AgendaScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { events, loading, offline, error, pendingCount } = useEvents();
  const [view, setView] = useState<CalendarViewKind>('jour');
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
    <View style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <AppScreen>
          <View style={styles.header}>
            <View style={styles.heading}>
              <ThemedText type="smallBold" style={styles.eyebrow}>AGENDA IA</ThemedText>
              <ThemedText type="title" style={styles.title}>Mon calendrier</ThemedText>
              <ThemedText themeColor="textSecondary" style={styles.subtitle}>
                {user ? `Bonjour ${user.nom}, voici votre journée.` : 'Votre journée en un coup d’œil.'}
              </ThemedText>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Créer un événement"
              onPress={() => router.push('/events/new')}
              style={({ pressed }) => [styles.addButton, pressed ? styles.pressed : null]}>
              <SymbolView name={{ ios: 'plus', android: 'add', web: 'add' }} size={22} tintColor="#FFFFFF" />
            </Pressable>
          </View>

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

          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/demande-ia')}
            style={({ pressed }) => [styles.assistantCard, pressed ? styles.pressed : null]}>
            <View style={styles.assistantIcon}>
              <SymbolView name={{ ios: 'sparkle', android: 'auto_awesome', web: 'auto_awesome' }} size={19} tintColor={AppDesign.accentDark} />
            </View>
            <View style={styles.assistantCopy}>
              <ThemedText type="smallBold" style={styles.assistantTitle}>Besoin d’organiser votre journée ?</ThemedText>
              <ThemedText themeColor="textSecondary" type="small">Demandez à votre assistant IA</ThemedText>
            </View>
            <ThemedText style={styles.assistantArrow}>›</ThemedText>
          </Pressable>
        </AppScreen>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AppDesign.background },
  safeArea: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16 },
  heading: { flex: 1, gap: 4 },
  eyebrow: { color: AppDesign.accent, fontSize: 11, letterSpacing: 1.4 },
  title: { fontSize: 30, lineHeight: 38, color: AppDesign.text },
  subtitle: { fontSize: 14, lineHeight: 20 },
  addButton: {
    width: 46, height: 46, borderRadius: 16, alignItems: 'center', justifyContent: 'center',
    backgroundColor: AppDesign.accent, shadowColor: AppDesign.accentDark, shadowOpacity: 0.16,
    shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 3
  },
  createButton: {
    minHeight: 48, borderRadius: 14, borderWidth: 1, borderColor: AppDesign.border,
    backgroundColor: AppDesign.surface, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', gap: 9
  },
  createButtonText: { color: AppDesign.accentDark, fontWeight: '700' },
  assistantCard: {
    marginTop: 4, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: '#DDE8DC',
    backgroundColor: AppDesign.accentSoft, flexDirection: 'row', alignItems: 'center', gap: 12
  },
  assistantIcon: {
    width: 38, height: 38, borderRadius: 13, backgroundColor: AppDesign.surface,
    alignItems: 'center', justifyContent: 'center'
  },
  assistantCopy: { flex: 1, gap: 3 },
  assistantTitle: { color: AppDesign.text, fontSize: 13 },
  assistantArrow: { color: AppDesign.accentDark, fontSize: 25, lineHeight: 28 },
  pressed: { opacity: 0.75 }
});
