import { StyleSheet, View } from 'react-native';

import { DateNav } from '@/components/calendar/date-nav';
import { EventCard } from '@/components/calendar/event-card';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { addDays, eventsOnDay, formatDayHeader, sortByStart, startOfDay } from '@/lib/calendar-utils';
import type { LocalEvent } from '@/lib/local-events-store';

export function DayView({
  date,
  onChangeDate,
  events,
  onSelect
}: {
  date: Date;
  onChangeDate: (date: Date) => void;
  events: LocalEvent[];
  onSelect: (event: LocalEvent) => void;
}) {
  const dayEvents = sortByStart(eventsOnDay(events, date));

  return (
    <View style={styles.container}>
      <DateNav
        label={formatDayHeader(date)}
        onPrevious={() => onChangeDate(addDays(date, -1))}
        onNext={() => onChangeDate(addDays(date, 1))}
        onToday={() => onChangeDate(startOfDay(new Date()))}
      />
      {dayEvents.length ? (
        <View style={styles.items}>
          {dayEvents.map((event) => (
            <EventCard key={String(event.id)} event={event} onPress={() => onSelect(event)} />
          ))}
        </View>
      ) : (
        <ThemedText themeColor="textSecondary">Aucun événement ce jour-là.</ThemedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: Spacing.three },
  items: { gap: Spacing.two }
});
