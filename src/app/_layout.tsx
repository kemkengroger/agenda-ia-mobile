import { DarkTheme, DefaultTheme, Stack, ThemeProvider, usePathname, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, useColorScheme, View } from 'react-native';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { AppBottomNavigation } from '@/components/app-bottom-navigation';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { AuthProvider, useAuth } from '@/context/auth-context';
import { AIProvider } from '@/context/ai-context';
import { EventsProvider } from '@/context/events-context';
import { configureNotifications } from '@/lib/reminders';

void SplashScreen.preventAutoHideAsync();
configureNotifications();

function Navigation() {
  const { accessToken, isReady, startupError } = useAuth();
  const router = useRouter();
  const segments = useSegments();
  const pathname = usePathname();
  const firstSegment = segments[0];
  const isProposalPreview = pathname.startsWith('/apercu-arbitrage');
  const isPublicRoute = firstSegment === 'login'
    || firstSegment === 'register'
    || firstSegment === 'invitation';

  useEffect(() => {
    if (!isReady || startupError) return;
    if (!accessToken && !isPublicRoute) router.replace('/login');
    if (accessToken && (firstSegment === 'login' || firstSegment === 'register')) router.replace('/');
  }, [accessToken, firstSegment, isPublicRoute, isReady, router, startupError]);

  return (
    <View style={styles.root}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="login" />
        <Stack.Screen name="register" />
        <Stack.Screen name="events/new" />
        <Stack.Screen name="events/[id]/edit" />
        <Stack.Screen name="invitation/[token]" />
      </Stack>
      {!isReady && !isPublicRoute ? (
        <ThemedView style={styles.overlay}>
          <ActivityIndicator size="large" />
          <ThemedText>Chargement de votre session…</ThemedText>
        </ThemedView>
      ) : null}
      {startupError && !isPublicRoute ? (
        <ThemedView style={styles.overlay}>
          <ThemedText type="subtitle">Session indisponible</ThemedText>
          <ThemedText>{startupError}</ThemedText>
        </ThemedView>
      ) : null}
      {accessToken && !isPublicRoute && !startupError && !isProposalPreview ? <AppBottomNavigation /> : null}
    </View>
  );
}

export default function RootLayout() {
  const colorScheme = useColorScheme();
  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AuthProvider>
        <AIProvider>
          <EventsProvider>
            <Navigation />
          </EventsProvider>
        </AIProvider>
      </AuthProvider>
      <AnimatedSplashOverlay />
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  overlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 10,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    padding: 24
  }
});
