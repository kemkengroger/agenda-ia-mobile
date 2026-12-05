import { SymbolView } from 'expo-symbols';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';

export const AuthPalette = {
  background: '#F6F5F1',
  surface: '#FFFFFF',
  text: '#242522',
  muted: '#70716D',
  border: '#E1E0DA',
  blue: '#3658D8',
  blueDark: '#2849C5',
  blueSoft: '#EBEFFF',
  error: '#A73D38',
  errorSoft: '#FBECEA',
} as const;

export function AuthField({
  label,
  style,
  ...inputProps
}: TextInputProps & { label: string }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={AuthPalette.muted}
        style={[styles.input, style]}
        {...inputProps}
      />
    </View>
  );
}

export function AuthPrimaryButton({
  label,
  onPress,
  disabled = false,
  loading = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.primaryButton,
        disabled || loading ? styles.disabled : null,
        pressed && !disabled && !loading ? styles.pressed : null,
      ]}>
      {loading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.primaryText}>{label}</Text>}
    </Pressable>
  );
}

export function AuthSecondaryButton({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.secondaryButton, pressed ? styles.pressed : null]}>
      <Text style={styles.secondaryText}>{label}</Text>
    </Pressable>
  );
}

export function AuthCheckbox({
  checked,
  label,
  onPress,
  compact = false,
}: {
  checked: boolean;
  label: string;
  onPress: () => void;
  compact?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      onPress={onPress}
      style={[styles.checkboxRow, compact ? styles.checkboxCompact : null]}>
      <View style={[styles.checkbox, checked ? styles.checkboxChecked : null]}>
        {checked ? <SymbolView name={{ ios: 'checkmark', android: 'check', web: 'check' }} size={13} tintColor="#FFFFFF" /> : null}
      </View>
      <Text style={styles.checkboxText}>{label}</Text>
    </Pressable>
  );
}

export function AuthError({ message }: { message: string }) {
  if (!message) return null;
  return <Text accessibilityRole="alert" style={styles.error}>{message}</Text>;
}

export function AuthBrand() {
  return (
    <View style={styles.brand}>
      <View style={styles.brandIcon}>
        <SymbolView name={{ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }} size={23} tintColor="#FFFFFF" />
      </View>
      <Text style={styles.brandTitle}>Agenda IA</Text>
      <Text style={styles.brandDescription}>
        Dites votre programme, l’intelligence artificielle structure et optimise votre temps.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 7 },
  label: { color: AuthPalette.text, fontSize: 12, fontWeight: '700' },
  input: {
    minHeight: 48, paddingHorizontal: 13, paddingVertical: 11, borderRadius: 12,
    borderWidth: 1, borderColor: AuthPalette.border, backgroundColor: AuthPalette.surface,
    color: AuthPalette.text, fontSize: 14
  },
  primaryButton: {
    minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16,
    borderRadius: 12, backgroundColor: AuthPalette.blue
  },
  primaryText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  secondaryButton: {
    minHeight: 46, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16,
    borderRadius: 12, borderWidth: 1, borderColor: AuthPalette.border, backgroundColor: AuthPalette.surface
  },
  secondaryText: { color: AuthPalette.text, fontSize: 14, fontWeight: '600' },
  disabled: { opacity: 0.52 },
  pressed: { opacity: 0.75 },
  checkboxRow: {
    minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 13,
    borderRadius: 12, borderWidth: 1, borderColor: AuthPalette.border, backgroundColor: AuthPalette.surface
  },
  checkboxCompact: { minHeight: 28, paddingHorizontal: 0, borderWidth: 0, backgroundColor: 'transparent' },
  checkbox: {
    width: 18, height: 18, borderRadius: 4, borderWidth: 1, borderColor: '#B5B6B0',
    alignItems: 'center', justifyContent: 'center'
  },
  checkboxChecked: { borderColor: AuthPalette.blue, backgroundColor: AuthPalette.blue },
  checkboxText: { flex: 1, color: AuthPalette.text, fontSize: 12, lineHeight: 17 },
  error: { padding: 11, borderRadius: 11, backgroundColor: AuthPalette.errorSoft, color: AuthPalette.error, fontSize: 12, lineHeight: 18 },
  brand: { gap: 8 },
  brandIcon: { width: 44, height: 44, marginBottom: 2, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: AuthPalette.blue },
  brandTitle: { color: AuthPalette.text, fontSize: 24, fontWeight: '700' },
  brandDescription: { maxWidth: 330, color: AuthPalette.muted, fontSize: 13, lineHeight: 19 },
});
