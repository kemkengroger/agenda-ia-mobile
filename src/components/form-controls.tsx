import {
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  useColorScheme,
  type TextInputProps
} from 'react-native';
import type { ReactNode } from 'react';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Colors, Spacing } from '@/constants/theme';

export function AppScreen({ children }: { children: ReactNode }) {
  return (
    <ScrollView contentContainerStyle={styles.screen}>
      {children}
    </ScrollView>
  );
}

type FieldProps = TextInputProps & {
  label: string;
};

export function Field({ label, style, ...inputProps }: FieldProps) {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  return (
    <View style={styles.field}>
      <ThemedText type="smallBold">{label}</ThemedText>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.textSecondary}
        style={[
          styles.input,
          { color: colors.text, borderColor: colors.textSecondary, backgroundColor: colors.background },
          style
        ]}
        {...inputProps}
      />
    </View>
  );
}

export function ActionButton({
  label,
  onPress,
  disabled = false,
  secondary = false
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
}) {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        secondary
          ? { borderWidth: 1, borderColor: colors.textSecondary, backgroundColor: colors.background }
          : styles.primaryButton,
        pressed && !disabled ? styles.pressed : null,
        disabled ? styles.disabled : null
      ]}>
      <ThemedText type="smallBold" style={secondary ? null : styles.primaryButtonText}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

export function Notice({ message }: { message: string }) {
  return (
    <ThemedView style={styles.notice}>
      <ThemedText accessibilityRole="alert">{message}</ThemedText>
    </ThemedView>
  );
}

export const commonStyles = StyleSheet.create({
  title: { fontSize: 32, lineHeight: 40 },
  section: { gap: Spacing.three },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two }
});

const styles = StyleSheet.create({
  screen: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
    gap: Spacing.three,
    padding: Spacing.four
  },
  field: { gap: Spacing.one },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16
  },
  button: {
    minHeight: 46,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10
  },
  primaryButton: { backgroundColor: '#3567d6' },
  primaryButtonText: { color: '#ffffff' },
  pressed: { opacity: 0.75 },
  disabled: { opacity: 0.5 },
  notice: { padding: 12, borderRadius: 8, backgroundColor: '#fbe9e7' }
});
