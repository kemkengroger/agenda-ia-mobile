import { SymbolView } from 'expo-symbols';
import { usePathname, useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppDesign } from '@/constants/app-design';

const tabs = [
  { href: '/', label: 'Calendrier', icon: { ios: 'calendar', android: 'calendar_month', web: 'calendar_month' } },
  { href: '/demande-ia', label: 'Assistant', icon: { ios: 'sparkle', android: 'auto_awesome', web: 'auto_awesome' } },
  { href: '/settings', label: 'Réglages', icon: { ios: 'gearshape', android: 'settings', web: 'settings' } },
] as const;

function isSelected(pathname: string, href: (typeof tabs)[number]['href']): boolean {
  if (href === '/') return pathname === '/' || pathname.startsWith('/events/');
  if (href === '/demande-ia') return pathname === href || pathname.startsWith('/apercu-arbitrage');
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppBottomNavigation() {
  const pathname = usePathname();
  const router = useRouter();

  return (
    <SafeAreaView edges={['bottom']} style={styles.safeArea}>
      <View style={styles.bar}>
        {tabs.map((tab) => {
          const selected = isSelected(pathname, tab.href);
          return (
            <Pressable
              key={tab.href}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              onPress={() => router.replace(tab.href)}
              style={({ pressed }) => [styles.tab, pressed ? styles.pressed : null]}>
              <SymbolView
                name={tab.icon}
                size={21}
                tintColor={selected ? AppDesign.accentDark : AppDesign.textMuted}
              />
              <Text style={[styles.label, selected ? styles.labelSelected : null]}>{tab.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: AppDesign.surface,
    borderTopColor: AppDesign.border,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  bar: {
    minHeight: 62,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 6,
    paddingTop: 6,
    backgroundColor: AppDesign.surface,
  },
  tab: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  label: {
    color: AppDesign.textMuted,
    fontSize: 10,
    fontWeight: '500',
  },
  labelSelected: {
    color: AppDesign.accentDark,
    fontWeight: '700',
  },
  pressed: { opacity: 0.65 },
});
