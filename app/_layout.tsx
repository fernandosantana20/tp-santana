import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { getDatabase } from '@/db/database';
import { SettingsProvider, useSettings } from '@/store/SettingsContext';
import { useTheme } from '@/theme/ThemeContext';

void SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { colors, isDark } = useTheme();
  const { loaded } = useSettings();

  useEffect(() => {
    void getDatabase();
  }, []);

  useEffect(() => {
    if (loaded) {
      void SplashScreen.hideAsync();
    }
  }, [loaded]);

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.bg },
          animation: 'fade_from_bottom',
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="onboarding" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="script/new" options={{ presentation: 'card' }} />
        <Stack.Screen name="script/[id]" options={{ presentation: 'card' }} />
        <Stack.Screen name="reading-settings" options={{ presentation: 'modal' }} />
        <Stack.Screen name="import-batch" options={{ presentation: 'modal' }} />
        <Stack.Screen name="prompter/[id]" options={{ gestureEnabled: false }} />
        <Stack.Screen name="record/[id]" options={{ gestureEnabled: false }} />
        <Stack.Screen name="recording/[id]" options={{ presentation: 'card' }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <SettingsProvider>
          <RootNavigator />
        </SettingsProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
