import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { AppDesign } from '@/constants/app-design';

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
        <ThemedText style={styles.arrowText}>‹</ThemedText>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={onToday} style={styles.label} hitSlop={8}>
        <ThemedText type="smallBold" style={styles.labelText}>{label}</ThemedText>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Période suivante" onPress={onNext} style={styles.arrow} hitSlop={8}>
        <ThemedText style={styles.arrowText}>›</ThemedText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  arrow: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: AppDesign.surface },
  arrowText: { color: AppDesign.accentDark, fontSize: 27, lineHeight: 30 },
  label: { flex: 1, paddingVertical: 8, alignItems: 'center' },
  labelText: { textAlign: 'center', textTransform: 'capitalize', color: AppDesign.text, fontSize: 16 }
});
