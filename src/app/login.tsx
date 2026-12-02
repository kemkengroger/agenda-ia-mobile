import { Link, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { ActionButton, AppScreen, Field, Notice } from '@/components/form-controls';
import { ThemedText } from '@/components/themed-text';
import { useAuth } from '@/context/auth-context';
import { ApiError } from '@/lib/api';

export default function LoginScreen() {
  const router = useRouter();
  const { signIn, sessionNotice } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const onSubmit = async () => {
    setSubmitting(true);
    setError('');
    try {
      await signIn(email.trim(), password);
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
    <AppScreen>
      <ThemedText type="title" style={styles.title}>Agenda IA</ThemedText>
      <ThemedText type="subtitle" style={styles.subtitle}>Connexion</ThemedText>
      {sessionNotice ? <Notice message={sessionNotice} /> : null}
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
        label="Mot de passe"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="current-password"
        textContentType="password"
      />
      {error ? <Notice message={error} /> : null}
      <ActionButton
        label={submitting ? 'Connexion…' : 'Se connecter'}
        onPress={() => void onSubmit()}
        disabled={submitting || !email.trim() || !password}
      />
      <Link href="/register" asChild>
        <Pressable accessibilityRole="link" style={styles.link}>
          <ThemedText type="linkPrimary">Créer un compte</ThemedText>
        </Pressable>
      </Link>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 36, lineHeight: 44 },
  subtitle: { fontSize: 26, lineHeight: 34 },
  link: { alignSelf: 'center', padding: 12 }
});
