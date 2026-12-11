import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import {
  ApiError,
  getCurrentUser,
  login as loginRequest,
  logout as logoutRequest,
  registerAccount,
  updatePreferences as updatePreferencesRequest,
  type Preferences,
  type User
} from '@/lib/api';
import { readAccessToken, removeAccessToken, saveAccessToken } from '@/lib/secure-session';
import { setAuthToken } from '@/services/api-client';

type AuthContextValue = {
  accessToken: string | null;
  user: User | null;
  isReady: boolean;
  startupError: string | null;
  sessionNotice: string | null;
  setSessionNotice: (message: string | null) => void;
  signIn: (email: string, password: string, rememberSession?: boolean) => Promise<void>;
  register: (input: {
    nom: string;
    email: string;
    motDePasse: string;
    consentementIA: true;
  }) => Promise<void>;
  signOut: () => Promise<void>;
  savePreferences: (preferences: Partial<Preferences>) => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [startupError, setStartupError] = useState<string | null>(null);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const restore = async () => {
      try {
        const savedToken = await readAccessToken();
        if (!active) return;
        if (savedToken) {
          setAccessToken(savedToken);
          setAuthToken(savedToken);
          try {
            setUser(await getCurrentUser(savedToken));
          } catch (error) {
            if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
              setAuthToken(null);
              await removeAccessToken();
              if (active) setAccessToken(null);
            } else {
              throw error;
            }
          }
        }
      } catch (error) {
        console.error('Impossible de restaurer la session Agenda IA:', error);
        if (active) setStartupError('Impossible de restaurer la session. Vérifiez le stockage et la connexion au serveur.');
      } finally {
        if (active) setIsReady(true);
      }
    };
    void restore();
    return () => {
      active = false;
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string, rememberSession = true) => {
    const response = await loginRequest(email, password);
    const currentUser = await getCurrentUser(response.jetonAcces);
    if (rememberSession) {
      await saveAccessToken(response.jetonAcces);
    } else {
      await removeAccessToken();
    }
    setAuthToken(response.jetonAcces);
    setAccessToken(response.jetonAcces);
    setUser(currentUser);
    setStartupError(null);
    setSessionNotice(null);
  }, []);

  const register = useCallback(async (input: {
    nom: string;
    email: string;
    motDePasse: string;
    consentementIA: true;
  }) => {
    await registerAccount(input);
  }, []);

  const signOut = useCallback(async () => {
    let notice: string | null = null;
    try {
      if (accessToken) await logoutRequest(accessToken);
    } catch (error) {
      console.error('Le serveur n’a pas confirmé la révocation de la session:', error);
      notice = 'Session locale fermée, mais la révocation côté serveur n’a pas été confirmée.';
    }
    try {
      await removeAccessToken();
    } catch (error) {
      console.error('Impossible de supprimer le jeton enregistré sur cet appareil:', error);
      notice = 'Impossible de supprimer le jeton enregistré. Vérifiez le stockage sécurisé de l’appareil.';
    } finally {
      setAuthToken(null);
      setAccessToken(null);
      setUser(null);
      setSessionNotice(notice);
    }
  }, [accessToken]);

  const savePreferences = useCallback(async (preferences: Partial<Preferences>) => {
    if (!accessToken) throw new Error('Une session active est requise.');
    const savedPreferences = await updatePreferencesRequest(accessToken, preferences);
    setUser((current) => current ? { ...current, preferences: savedPreferences } : current);
  }, [accessToken]);

  const value = useMemo<AuthContextValue>(() => ({
    accessToken,
    user,
    isReady,
    startupError,
    sessionNotice,
    setSessionNotice,
    signIn,
    register,
    signOut,
    savePreferences
  }), [
    accessToken,
    user,
    isReady,
    startupError,
    sessionNotice,
    signIn,
    register,
    signOut,
    savePreferences
  ]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth doit être utilisé dans AuthProvider.');
  return context;
}
