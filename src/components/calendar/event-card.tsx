import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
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
        <ThemedText themeColor="textSecondary">{formatTimeRange(event)}</ThemedText>
        {event.lieu ? <ThemedText themeColor="textSecondary">{event.lieu}</ThemedText> : null}
      </ThemedView>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.one, padding: Spacing.three, borderRadius: 14 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.two },
  title: { flex: 1, fontSize: 17, lineHeight: 22 },
  badge: { paddingHorizontal: Spacing.two, paddingVertical: 2, borderRadius: 8, backgroundColor: '#fde9c8' },
  badgeText: { color: '#8a5a00' }
});
