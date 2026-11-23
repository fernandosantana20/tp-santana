import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { getDatabase } from '@/db/database';
import { useSettings } from '@/store/SettingsContext';
import { useTheme } from '@/theme/ThemeContext';

export default function SplashScreenRoute() {
  const router = useRouter();
  const { colors } = useTheme();
  const { settings, loaded } = useSettings();

  useEffect(() => {
    if (!loaded) return;
    let mounted = true;

    const boot = async () => {
      await getDatabase();
      await new Promise((r) => setTimeout(r, 650));
      if (!mounted) return;
      if (settings.general.onboardingCompleted) {
        router.replace('/(tabs)');
      } else {
        router.replace('/onboarding');
      }
    };

    void boot();
    return () => {
      mounted = false;
    };
  }, [loaded, router, settings.general.onboardingCompleted]);

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <View style={[styles.logoBox, { backgroundColor: colors.bgElevated, borderColor: colors.border }]}>
        <Ionicons name="mic" size={38} color={colors.accent} />
      </View>
      <Text style={[styles.brand, { color: colors.text }]}>TP SANTANA</Text>
      <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
        Teleprompter Inteligente por Voz
      </Text>
      <ActivityIndicator size="small" color={colors.accent} style={{ marginTop: 32 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  logoBox: {
    width: 82,
    height: 82,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  brand: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: 2.2,
  },
  subtitle: {
    fontSize: 14,
    marginTop: 8,
    letterSpacing: 0.3,
  },
});
