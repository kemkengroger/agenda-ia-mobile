import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { AppDesign } from '@/constants/app-design';
import { formatTimeRange } from '@/lib/calendar-utils';
import type { LocalEvent } from '@/lib/local-events-store';

export function EventCard({ event, onPress }: { event: LocalEvent; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress}>
      <ThemedView type="backgroundElement" style={styles.card}>
        <View style={styles.header}>
          <ThemedText type="smallBold" style={styles.title}>{event.titre}</ThemedText>
          {event.pendingSync ? (
            <View style={styles.badge}>
              <ThemedText type="small" style={styles.badgeText}>En attente</ThemedText>
            </View>
          ) : null}
        </View>
        <ThemedText themeColor="textSecondary" style={styles.time}>{formatTimeRange(event)}</ThemedText>
        {event.lieu ? <ThemedText themeColor="textSecondary" style={styles.location}>{event.lieu}</ThemedText> : null}
      </ThemedView>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.one, padding: Spacing.three, borderRadius: 14, backgroundColor: AppDesign.surface,
    borderWidth: 1, borderColor: AppDesign.border, borderLeftWidth: 4, borderLeftColor: AppDesign.accent
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.two },
  title: { flex: 1, fontSize: 16, lineHeight: 22, color: AppDesign.text },
  time: { fontWeight: '700', color: AppDesign.accentDark },
  location: { fontSize: 13 },
  badge: { paddingHorizontal: Spacing.two, paddingVertical: 2, borderRadius: 8, backgroundColor: '#fde9c8' },
  badgeText: { color: '#8a5a00' }
});
