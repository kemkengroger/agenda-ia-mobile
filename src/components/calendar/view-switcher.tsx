import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { AppDesign } from '@/constants/app-design';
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
    <View style={styles.track}>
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
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', borderRadius: 13, padding: 4, gap: 3, backgroundColor: AppDesign.surfaceMuted },
  item: { flex: 1 },
  pill: { paddingVertical: Spacing.two, borderRadius: 10, alignItems: 'center' },
  pillSelected: { backgroundColor: AppDesign.surface, shadowColor: '#233326', shadowOpacity: 0.07, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  label: { textAlign: 'center' },
  labelSelected: { textAlign: 'center', color: AppDesign.accentDark }
});
