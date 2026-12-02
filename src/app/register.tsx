import { Link, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ActionButton, AppScreen, Field, Notice } from '@/components/form-controls';
import { ThemedText } from '@/components/themed-text';
import { useAuth } from '@/context/auth-context';
import { ApiError } from '@/lib/api';

export default function RegisterScreen() {
  const router = useRouter();
  const { register, signIn, setSessionNotice } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const onSubmit = async () => {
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

  return (
    <AppScreen>
      <ThemedText type="subtitle" style={styles.title}>Créer un compte</ThemedText>
      <Field
        label="Nom"
        value={name}
        onChangeText={setName}
        autoComplete="name"
        textContentType="name"
        maxLength={120}
      />
      <Field
        label="Adresse e-mail"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
      />
      <Field
        label="Mot de passe (8 caractères minimum)"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        maxLength={72}
      />
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: consent }}
        onPress={() => setConsent((checked) => !checked)}
        style={styles.consent}>
        <View style={[styles.checkbox, consent ? styles.checked : null]}>
          {consent ? <ThemedText style={styles.checkmark}>✓</ThemedText> : null}
        </View>
        <ThemedText style={styles.consentText}>
          J’accepte le traitement de mes demandes par un moteur d’intelligence artificielle.
        </ThemedText>
      </Pressable>
      {error ? <Notice message={error} /> : null}
      <ActionButton
        label={submitting ? 'Création du compte…' : 'Créer mon compte'}
        onPress={() => void onSubmit()}
        disabled={submitting || !name.trim() || !email.trim() || password.length < 8 || !consent}
      />
      <Link href="/login" asChild>
        <Pressable accessibilityRole="link" style={styles.link}>
          <ThemedText type="linkPrimary">J’ai déjà un compte</ThemedText>
        </Pressable>
      </Link>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 28, lineHeight: 36 },
  consent: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 8 },
  checkbox: {
    width: 24,
    height: 24,
    borderWidth: 1,
    borderColor: '#60646c',
    borderRadius: 5,
    alignItems: 'center',
    justifyContent: 'center'
  },
  checked: { backgroundColor: '#3567d6', borderColor: '#3567d6' },
  checkmark: { color: '#ffffff', fontWeight: '700' },
  consentText: { flex: 1 },
  link: { alignSelf: 'center', padding: 12 }
});
