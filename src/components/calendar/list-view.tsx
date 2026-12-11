import { StyleSheet, View } from 'react-native';

import { EventCard } from '@/components/calendar/event-card';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { formatDayHeader, sortByStart, startOfDay } from '@/lib/calendar-utils';
import type { LocalEvent } from '@/lib/local-events-store';

export function ListView({ events, onSelect }: { events: LocalEvent[]; onSelect: (event: LocalEvent) => void }) {
  const sorted = sortByStart(events);
  const groups: { key: string; label: string; items: LocalEvent[] }[] = [];
  for (const event of sorted) {
    const day = startOfDay(new Date(event.dateDebut));
    const key = day.toISOString();
    const lastGroup = groups[groups.length - 1];
    if (lastGroup?.key === key) {
      lastGroup.items.push(event);
    } else {
      groups.push({ key, label: formatDayHeader(day), items: [event] });
    }
  }

  if (!groups.length) {
    return (
      <ThemedText themeColor="textSecondary">
        Aucun événement pour le moment. Créez-en un pour commencer à remplir votre agenda.
      </ThemedText>
    );
  }

  return (
    <View style={styles.list}>
      {groups.map((group) => (
        <View key={group.key} style={styles.group}>
          <ThemedText type="smallBold" style={styles.groupLabel}>{group.label}</ThemedText>
          <View style={styles.items}>
            {group.items.map((event) => (
              <EventCard key={String(event.id)} event={event} onPress={() => onSelect(event)} />
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: Spacing.four },
  group: { gap: Spacing.two },
  groupLabel: { textTransform: 'capitalize' },
  items: { gap: Spacing.two }
});
