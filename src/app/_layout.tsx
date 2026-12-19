import React, { useEffect, useRef } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppState, type AppStateStatus, Platform } from 'react-native';
import { AuthProvider } from '@/context/AuthContext';
import { CartProvider } from '@/context/CartContext';
import { NetworkProvider } from '@/context/NetworkContext';
import OfflineBanner from '@/components/OfflineBanner';
import PushNotificationRegistrar from '@/components/PushNotificationRegistrar';
import Storage from '@/services/storage';

import { useRouter, useSegments } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { DEBUG_MODE } from '@/services/api';

// Nonaktifkan log diagnostik verbose pada build production agar tidak membocorkan data internal
if (!DEBUG_MODE) {
  const noop = () => {};
  console.log = noop;
  console.info = noop;
  console.debug = noop;
  console.warn = noop;
}

const DEBUG_ROUTES = new Set([
  'performance-monitor',
  'rendering-optimization',
  'memory-leak-prevention',
]);

function AuthGate({ children }: { children: React.ReactNode }) {
  const { isLoading, isAuthenticated, isAdmin } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;
    const inAuthGroup = segments[0] === '(auth)';
    if (!isAuthenticated && !inAuthGroup && segments[0]) {
      router.replace('/(auth)/login');
    } else if (isAuthenticated) {
      // Blokir akses rute debug internal saat berjalan di mode production
      if (!DEBUG_MODE && segments[0] && DEBUG_ROUTES.has(segments[0])) {
        router.replace(isAdmin ? '/(admin)/(tabs)' : '/(customer)/(tabs)');
        return;
      }
      // Role protection: Customer biasa tidak boleh masuk ke rute (admin)
      if (!isAdmin && segments[0] === '(admin)') {
        router.replace('/(customer)/(tabs)');
      }
      // Jika admin masih di grup (auth), arahkan ke dashboard admin
      if (isAdmin && inAuthGroup) {
        router.replace('/(admin)/(tabs)');
      }
    }
  }, [isLoading, isAuthenticated, isAdmin, segments, router]);

  return <>{children}</>;
}

export default function RootLayout() {
  const appStateRef = useRef<AppStateStatus>(AppState.currentState as AppStateStatus);

  // Task 03: Pantau perubahan AppState (active, inactive, background) & bersihkan listener
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextAppState) => {
      const prevState = appStateRef.current;

      if (prevState !== nextAppState) {
        console.log(`[AppLifecycle] AppState: ${prevState} -> ${nextAppState}`);
      }

      if (nextAppState === 'background' || nextAppState === 'inactive') {
        Storage.setItem(
          '@app_last_state',
          JSON.stringify({
            state: nextAppState,
            updatedAt: new Date().toISOString(),
          })
        ).catch(() => {});
      } else if (
        (prevState === 'background' || prevState === 'inactive') &&
        nextAppState === 'active'
      ) {
        Storage.setItem(
          '@app_last_state',
          JSON.stringify({
            state: 'active',
            resumedAt: new Date().toISOString(),
          })
        ).catch(() => {});
      }

      appStateRef.current = nextAppState;
    });

    return () => {
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const fontLinkId = 'shoefresh-google-fonts';
      if (!document.getElementById(fontLinkId)) {
        const link = document.createElement('link');
        link.id = fontLinkId;
        link.rel = 'stylesheet';
        link.href =
          'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800;900&family=Poppins:wght@600;700;800;900&family=Nunito:wght@700;800;900&display=swap';
        document.head.appendChild(link);

        const style = document.createElement('style');
        style.id = 'shoefresh-global-font-style';
        style.textContent = `
          * {
            font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
          }
        `;
        document.head.appendChild(style);
      }
    }
  }, []);

  return (
    <SafeAreaProvider>
      <NetworkProvider>
        <AuthProvider>
          <CartProvider>
            <AuthGate>
              <PushNotificationRegistrar />
              <StatusBar style="dark" />
              <OfflineBanner />
              <Stack id="root" screenOptions={{ headerShown: false }}>
                <Stack.Screen name="index" />
                <Stack.Screen name="(auth)" />
                <Stack.Screen name="(customer)" />
                <Stack.Screen name="(admin)" />
              </Stack>
            </AuthGate>
          </CartProvider>
        </AuthProvider>
      </NetworkProvider>
    </SafeAreaProvider>
  );
}
