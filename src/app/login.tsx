import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  AuthBrand,
  AuthCheckbox,
  AuthError,
  AuthField,
  AuthPalette,
  AuthPrimaryButton,
  AuthSecondaryButton,
} from '@/components/auth-ui';
import { useAuth } from '@/context/auth-context';
import { ApiError } from '@/lib/api';

export default function LoginScreen() {
  const router = useRouter();
  const { signIn, sessionNotice } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const onSubmit = async () => {
    if (submitting) return;
    setSubmitting(true);
    setError('');
    try {
      await signIn(email.trim(), password, remember);
      router.replace('/');
    } catch (requestError) {
      setError(requestError instanceof ApiError
        ? requestError.message
        : 'Connexion impossible. Vérifiez la connexion au serveur.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <View style={styles.container}>
            <View style={styles.body}>
              <AuthBrand />
              <View style={styles.fields}>
                {sessionNotice ? <AuthError message={sessionNotice} /> : null}
                <AuthField
                  label="E-mail"
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  autoComplete="email"
                  keyboardType="email-address"
                  textContentType="emailAddress"
                  returnKeyType="next"
                />
                <AuthField
                  label="Mot de passe"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                  autoComplete="current-password"
                  textContentType="password"
                  returnKeyType="go"
                  onSubmitEditing={() => void onSubmit()}
                />
                <View style={styles.accountOptions}>
                  <AuthCheckbox
                    checked={remember}
                    compact
                    label="Mémoriser"
                    onPress={() => setRemember((current) => !current)}
                  />
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => Alert.alert(
                      'Mot de passe oublié ?',
                      'La réinitialisation par e-mail n’est pas encore configurée. Contactez votre administrateur pour récupérer l’accès.'
                    )}>
                    <Text style={styles.forgotLink}>Mot de passe oublié ?</Text>
                  </Pressable>
                </View>
                <AuthError message={error} />
                <AuthPrimaryButton
                  label="Se connecter"
                  onPress={() => void onSubmit()}
                  disabled={!email.trim() || !password}
                  loading={submitting}
                />
                <AuthSecondaryButton label="Créer un compte" onPress={() => router.push('/register')} />
              </View>
            </View>
            <Text style={styles.legal}>
              En continuant, vous acceptez l’analyse de votre calendrier par les modèles IA pour vous suggérer des créneaux.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: AuthPalette.background },
  flex: { flex: 1 },
  scrollContent: { flexGrow: 1, justifyContent: 'center' },
  container: {
    flexGrow: 1, width: '100%', maxWidth: 460, alignSelf: 'center',
    justifyContent: 'space-between', paddingHorizontal: 26, paddingTop: 36, paddingBottom: 18
  },
  body: { gap: 25 },
  fields: { gap: 13 },
  accountOptions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: -4 },
  forgotLink: { color: AuthPalette.blue, fontSize: 11, fontWeight: '700' },
  legal: { maxWidth: 380, alignSelf: 'center', marginTop: 30, color: AuthPalette.muted, fontSize: 10, lineHeight: 15, textAlign: 'center' }
});
