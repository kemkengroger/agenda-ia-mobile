import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SymbolView } from 'expo-symbols';

import {
  AuthCheckbox,
  AuthError,
  AuthField,
  AuthPalette,
  AuthPrimaryButton,
  AuthSecondaryButton,
} from '@/components/auth-ui';
import { useAuth } from '@/context/auth-context';
import { ApiError } from '@/lib/api';

export default function RegisterScreen() {
  const router = useRouter();
  const { register, signIn, setSessionNotice } = useAuth();
  const [step, setStep] = useState<1 | 2>(1);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const onCreateAccount = async () => {
    if (submitting) return;
    setSubmitting(true);
    setError('');
    try {
      await register({
        nom: name.trim(),
        email: email.trim(),
        motDePasse: password,
        consentementIA: true
      });
      try {
        await signIn(email.trim(), password);
        router.replace('/');
      } catch {
        setSessionNotice('Compte créé. La connexion automatique a échoué ; connectez-vous avec vos nouveaux identifiants.');
        router.replace('/login');
      }
    } catch (requestError) {
      setError(requestError instanceof ApiError
        ? requestError.message
        : 'Création du compte impossible. Vérifiez la connexion au serveur.');
    } finally {
      setSubmitting(false);
    }
  };

  const onContinue = () => {
    if (!name.trim() || !isValidEmail(email) || password.length < 8 || !consent) {
      setError('Complétez les champs et acceptez le traitement IA pour continuer.');
      return;
    }
    setError('');
    setStep(2);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <View style={styles.container}>
            <View style={styles.top}>
              <View style={styles.stepHeader}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={step === 1 ? 'Retour à la connexion' : 'Étape précédente'}
                  onPress={() => step === 1 ? router.back() : setStep(1)}
                  style={styles.backButton}>
                  <SymbolView name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} size={18} tintColor={AuthPalette.text} />
                </Pressable>
                <Text style={styles.stepLabel}>Étape {step} sur 2</Text>
              </View>

              {step === 1 ? (
                <>
                  <View style={styles.heading}>
                    <Text style={styles.title}>Créer votre compte</Text>
                    <Text style={styles.subtitle}>Configurez votre assistant d’agenda intelligent.</Text>
                  </View>
                  <View style={styles.fields}>
                    <AuthField
                      label="Nom complet"
                      value={name}
                      onChangeText={setName}
                      autoComplete="name"
                      textContentType="name"
                      maxLength={120}
                      returnKeyType="next"
                    />
                    <AuthField
                      label="Adresse e-mail"
                      value={email}
                      onChangeText={setEmail}
                      autoCapitalize="none"
                      autoComplete="email"
                      keyboardType="email-address"
                      textContentType="emailAddress"
                      returnKeyType="next"
                    />
                    <AuthField
                      label="Mot de passe (8 caractères minimum)"
                      value={password}
                      onChangeText={setPassword}
                      secureTextEntry
                      autoComplete="new-password"
                      textContentType="newPassword"
                      maxLength={72}
                      returnKeyType="done"
                    />
                    <AuthCheckbox
                      checked={consent}
                      label="Autoriser l’IA à analyser mes demandes pour suggérer des créneaux."
                      onPress={() => setConsent((current) => !current)}
                    />
                    <AuthError message={error} />
                  </View>
                </>
              ) : (
                <>
                  
                </>
              )}
            </View>

            <View style={styles.actions}>
              {step === 1 && (
                <AuthSecondaryButton
                  label="J’ai déjà un compte"
                  onPress={() => router.push('/login')}
                />
              )}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: AuthPalette.background },
  flex: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  container: {
    flexGrow: 1, width: '100%', maxWidth: 480, alignSelf: 'center',
    justifyContent: 'space-between', paddingHorizontal: 22, paddingTop: 14, paddingBottom: 14
  },
  top: { gap: 18 },
  stepHeader: { minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  backButton: { width: 40, height: 40, borderRadius: 12, borderWidth: 1, borderColor: AuthPalette.border, backgroundColor: AuthPalette.surface, alignItems: 'center', justifyContent: 'center' },
  stepLabel: { color: AuthPalette.muted, fontSize: 12, fontWeight: '600' },
  heading: { gap: 4 },
  title: { color: AuthPalette.text, fontSize: 23, fontWeight: '700' },
  subtitle: { color: AuthPalette.muted, fontSize: 12, lineHeight: 17 },
  fields: { gap: 12 },
  actions: { gap: 10, marginTop: 24 },
  rhythmCard: { alignItems: 'center', gap: 12, padding: 20, borderRadius: 16, borderWidth: 1, borderColor: AuthPalette.border, backgroundColor: AuthPalette.surface },
  rhythmIcon: { width: 50, height: 50, borderRadius: 17, backgroundColor: AuthPalette.blueSoft, alignItems: 'center', justifyContent: 'center' },
  rhythmTitle: { color: AuthPalette.text, fontSize: 15, fontWeight: '700', textAlign: 'center' },
  rhythmDescription: { color: AuthPalette.muted, fontSize: 12, lineHeight: 18, textAlign: 'center' },
  disabledOptions: { flexDirection: 'row', gap: 8, marginTop: 3 },
  disabledOption: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10, backgroundColor: '#F0F0ED' },
  disabledText: { color: '#9A9B96', fontSize: 11 },
  comingSoon: { color: AuthPalette.muted, fontSize: 9, fontWeight: '700', letterSpacing: 0.6 },
});
