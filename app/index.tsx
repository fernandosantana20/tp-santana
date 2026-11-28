import React, { useEffect } from 'react';
import { ActivityIndicator, Image, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { getDatabase } from '@/db/database';
import { useSettings } from '@/store/SettingsContext';
import { useTheme } from '@/theme/ThemeContext';

const APP_LOGO = require('../assets/icon.png');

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
      <View style={[styles.logoFrame, { borderColor: colors.borderStrong }]}>
        <Image source={APP_LOGO} style={styles.logoImage} resizeMode="cover" />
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
  logoFrame: {
    width: 108,
    height: 108,
    borderRadius: 26,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: 22,
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  brand: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: 2.4,
  },
  subtitle: {
    fontSize: 14,
    marginTop: 8,
    letterSpacing: 0.3,
  },
});
