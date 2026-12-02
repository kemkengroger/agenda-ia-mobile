import { Pressable, StyleSheet, View } from 'react-native';

import { DateNav } from '@/components/calendar/date-nav';
import { EventCard } from '@/components/calendar/event-card';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { addDays, eventsOnDay, formatWeekRange, isSameDay, sortByStart, startOfWeek } from '@/lib/calendar-utils';
import type { LocalEvent } from '@/lib/local-events-store';

export function WeekView({
  anchor,
  onChangeAnchor,
  events,
  onSelectEvent,
  onSelectDay
}: {
  anchor: Date;
  onChangeAnchor: (date: Date) => void;
  events: LocalEvent[];
  onSelectEvent: (event: LocalEvent) => void;
  onSelectDay: (date: Date) => void;
}) {
  const weekStart = startOfWeek(anchor);
  const today = new Date();
  const days = Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
  const dayLabelFormatter = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric' });

  return (
    <View style={styles.container}>
      <DateNav
        label={formatWeekRange(weekStart)}
        onPrevious={() => onChangeAnchor(addDays(weekStart, -7))}
        onNext={() => onChangeAnchor(addDays(weekStart, 7))}
        onToday={() => onChangeAnchor(today)}
      />
      {days.map((day) => {
        const dayEvents = sortByStart(eventsOnDay(events, day));
        const isToday = isSameDay(day, today);
        return (
          <View key={day.toISOString()} style={styles.dayBlock}>
            <Pressable accessibilityRole="button" onPress={() => onSelectDay(day)}>
              <ThemedView type={isToday ? 'backgroundSelected' : 'background'} style={styles.dayHeader}>
                <ThemedText type="smallBold" style={styles.dayLabel}>
                  {dayLabelFormatter.format(day)}
                </ThemedText>
                {!dayEvents.length ? (
                  <ThemedText themeColor="textSecondary" type="small">Libre</ThemedText>
                ) : null}
              </ThemedView>
            </Pressable>
            {dayEvents.length ? (
              <View style={styles.items}>
                {dayEvents.map((event) => (
                  <EventCard key={String(event.id)} event={event} onPress={() => onSelectEvent(event)} />
                ))}
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: Spacing.three },
  dayBlock: { gap: Spacing.two },
  dayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: 10
  },
  dayLabel: { textTransform: 'capitalize' },
  items: { gap: Spacing.two }
});
