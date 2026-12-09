import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { AppScreen, Notice } from '@/components/form-controls';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useAuth } from '@/context/auth-context';
import { ApiError, getInvitation, type Invitation } from '@/lib/api';
import { formatDateTime } from '@/lib/format';

export default function InvitationScreen() {
  const { token: tokenParam } = useLocalSearchParams<{ token?: string | string[] }>();
  const token = Array.isArray(tokenParam) ? tokenParam[0] : tokenParam;
  const { user } = useAuth();
  const [invitation, setInvitation] = useState<Invitation | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    if (!token) {
      setError('Le lien ne contient pas de jeton d’invitation.');
      setLoading(false);
      return () => {
        active = false;
      };
    }
    getInvitation(token)
      .then((result) => {
        if (active) setInvitation(result);
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(requestError instanceof ApiError
            ? requestError.message
            : 'Impossible de charger cette invitation.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <ThemedView style={{ flex: 1 }}>
      <AppScreen>
        <ThemedText type="subtitle">Événement partagé</ThemedText>
        {loading ? <ThemedText>Chargement de l’invitation…</ThemedText> : null}
        {error ? <Notice message={error} /> : null}
        {invitation ? (
          <ThemedView type="backgroundElement" style={{ gap: 12, padding: 18, borderRadius: 14 }}>
            <ThemedText type="subtitle">{invitation.titre}</ThemedText>
            <ThemedText>Début : {formatDateTime(invitation.dateDebut, user?.preferences)}</ThemedText>
            <ThemedText>Fin : {formatDateTime(invitation.dateFin, user?.preferences)}</ThemedText>
            {invitation.lieu ? <ThemedText>Lieu : {invitation.lieu}</ThemedText> : null}
            <ThemedText>Organisé par {invitation.organisateur}</ThemedText>
          </ThemedView>
        ) : null}
      </AppScreen>
    </ThemedView>
  );
}
