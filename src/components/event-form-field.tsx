import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { AppDesign } from '@/constants/app-design';

export function EventFormField({
  label,
  style,
  ...inputProps
}: TextInputProps & { label: string }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={AppDesign.textMuted}
        style={[styles.input, style]}
        {...inputProps}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  field: { flex: 1, gap: 7 },
  label: { color: AppDesign.textMuted, fontSize: 11, fontWeight: '700', letterSpacing: 0.3 },
  input: {
    minHeight: 47, paddingHorizontal: 13, paddingVertical: 11, borderRadius: 12,
    borderWidth: 1, borderColor: AppDesign.border, backgroundColor: AppDesign.surface,
    color: AppDesign.text, fontSize: 14
  }
});
