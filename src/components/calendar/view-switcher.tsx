import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';

export type CalendarViewKind = 'liste' | 'jour' | 'semaine' | 'mois';

const options: { value: CalendarViewKind; label: string }[] = [
  { value: 'liste', label: 'Liste' },
  { value: 'jour', label: 'Jour' },
  { value: 'semaine', label: 'Semaine' },
  { value: 'mois', label: 'Mois' }
];

export function ViewSwitcher({ value, onChange }: { value: CalendarViewKind; onChange: (view: CalendarViewKind) => void }) {
  return (
    <ThemedView type="backgroundElement" style={styles.track}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            style={styles.item}>
            <View style={[styles.pill, selected ? styles.pillSelected : null]}>
              <ThemedText type="smallBold" style={selected ? styles.labelSelected : styles.label}>
                {option.label}
              </ThemedText>
            </View>
          </Pressable>
        );
      })}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', borderRadius: 12, padding: 4, gap: 4 },
  item: { flex: 1 },
  pill: { paddingVertical: Spacing.one + 2, borderRadius: 9, alignItems: 'center' },
  pillSelected: { backgroundColor: '#3567d6' },
  label: { textAlign: 'center' },
  labelSelected: { textAlign: 'center', color: '#ffffff' }
});
