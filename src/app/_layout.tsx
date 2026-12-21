import React, { useEffect, useRef } from 'react';
import { Stack, type ErrorBoundaryProps, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppState, type AppStateStatus, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { AuthProvider } from '@/context/AuthContext';
import { CartProvider } from '@/context/CartContext';
import { NetworkProvider } from '@/context/NetworkContext';
import OfflineBanner from '@/components/OfflineBanner';
import PushNotificationRegistrar from '@/components/PushNotificationRegistrar';
import Storage from '@/services/storage';

import { useAuth } from '@/context/AuthContext';
import { DEBUG_MODE } from '@/services/api';

// Nonaktifkan log diagnostik verbose pada build production agar tidak membocorkan data internal
if (!DEBUG_MODE) {
  const noop = () => {};
  console.log = noop;
  console.info = noop;
  console.debug = noop;
  console.warn = noop;
  console.error = noop;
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

/**
 * Menangkap error UI tak terduga pada level root agar aplikasi tidak langsung crash,
 * menyembunyikan detail teknis di production, dan menyediakan tombol pemulihan.
 */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <View style={errorStyles.container}>
      <View style={errorStyles.card}>
        <Text style={errorStyles.title}>Terjadi Kendala</Text>
        <Text style={errorStyles.message}>
          Aplikasi mengalami kondisi tidak terduga. Silakan coba muat ulang halaman.
        </Text>
        {DEBUG_MODE && error?.message ? (
          <Text style={errorStyles.debugText} numberOfLines={4}>
            {error.message}
          </Text>
        ) : null}
        <TouchableOpacity style={errorStyles.button} onPress={retry} activeOpacity={0.85}>
          <Text style={errorStyles.buttonText}>Coba Lagi</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const errorStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7FA',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#14234D',
    marginBottom: 8,
  },
  message: {
    fontSize: 14,
    lineHeight: 20,
    color: '#475569',
    textAlign: 'center',
    marginBottom: 16,
  },
  debugText: {
    fontSize: 12,
    color: '#B4232D',
    backgroundColor: '#FFF0EF',
    padding: 10,
    borderRadius: 8,
    width: '100%',
    marginBottom: 16,
  },
  button: {
    backgroundColor: '#236B38',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 10,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
