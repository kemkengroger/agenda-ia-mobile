import { Pressable, StyleSheet, View } from 'react-native';

import { DateNav } from '@/components/calendar/date-nav';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { eventsOnDay, formatMonthHeader, isSameDay, monthGridDays } from '@/lib/calendar-utils';
import type { LocalEvent } from '@/lib/local-events-store';

const WEEKDAY_LABELS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

export function MonthView({
  anchor,
  onChangeAnchor,
  events,
  onSelectDay
}: {
  anchor: Date;
  onChangeAnchor: (date: Date) => void;
  events: LocalEvent[];
  onSelectDay: (date: Date) => void;
}) {
  const today = new Date();
  const days = monthGridDays(anchor);

  return (
    <View style={styles.container}>
      <DateNav
        label={formatMonthHeader(anchor)}
        onPrevious={() => onChangeAnchor(new Date(anchor.getFullYear(), anchor.getMonth() - 1, 1))}
        onNext={() => onChangeAnchor(new Date(anchor.getFullYear(), anchor.getMonth() + 1, 1))}
        onToday={() => onChangeAnchor(today)}
      />
      <View style={styles.weekdayRow}>
        {WEEKDAY_LABELS.map((label, index) => (
          <ThemedText key={`${label}-${index}`} type="small" themeColor="textSecondary" style={styles.weekdayCell}>
            {label}
          </ThemedText>
        ))}
      </View>
      <View style={styles.grid}>
        {days.map((day) => {
          const inMonth = day.getMonth() === anchor.getMonth();
          const isToday = isSameDay(day, today);
          const count = eventsOnDay(events, day).length;
          return (
            <Pressable
              key={day.toISOString()}
              accessibilityRole="button"
              onPress={() => onSelectDay(day)}
              style={styles.cellWrapper}>
              <ThemedView type={isToday ? 'backgroundSelected' : 'backgroundElement'} style={styles.cell}>
                <ThemedText
                  type="smallBold"
                  themeColor={inMonth ? 'text' : 'textSecondary'}
                  style={!inMonth ? styles.outOfMonth : null}>
                  {day.getDate()}
                </ThemedText>
                {count ? <View style={styles.dot} /> : null}
              </ThemedView>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: Spacing.three },
  weekdayRow: { flexDirection: 'row' },
  weekdayCell: { flex: 1, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cellWrapper: { width: `${100 / 7}%`, padding: 3 },
  cell: { aspectRatio: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center', gap: 2 },
  outOfMonth: { opacity: 0.5 },
  dot: { width: 5, height: 5, borderRadius: 2.5, backgroundColor: '#3567d6' }
});
