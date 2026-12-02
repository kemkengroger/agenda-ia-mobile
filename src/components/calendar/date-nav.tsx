import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

export function DateNav({
  label,
  onPrevious,
  onNext,
  onToday
}: {
  label: string;
  onPrevious: () => void;
  onNext: () => void;
  onToday: () => void;
}) {
  return (
    <View style={styles.row}>
      <Pressable accessibilityRole="button" accessibilityLabel="Période précédente" onPress={onPrevious} style={styles.arrow} hitSlop={8}>
        <ThemedText type="smallBold">‹</ThemedText>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={onToday} style={styles.label} hitSlop={8}>
        <ThemedText type="smallBold" style={styles.labelText}>{label}</ThemedText>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Période suivante" onPress={onNext} style={styles.arrow} hitSlop={8}>
        <ThemedText type="smallBold">›</ThemedText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.two },
  arrow: { paddingHorizontal: Spacing.three, paddingVertical: Spacing.two },
  label: { flex: 1, paddingVertical: Spacing.two, alignItems: 'center' },
  labelText: { textAlign: 'center', textTransform: 'capitalize' }
});
