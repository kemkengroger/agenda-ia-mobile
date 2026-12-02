import { DarkTheme, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import AppTabs from '@/components/app-tabs';
import { AIProvider } from '@/context/ai-context';

SplashScreen.preventAutoHideAsync();

export default function TabLayout() {
  return (
    <ThemeProvider value={DarkTheme}>
      <AIProvider>
        <AnimatedSplashOverlay />
        <AppTabs />
      </AIProvider>
    </ThemeProvider>
  );
}
