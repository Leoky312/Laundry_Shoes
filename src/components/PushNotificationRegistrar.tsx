import { useCallback, useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import {
  addNotificationReceivedListener,
  addNotificationResponseReceivedListener,
  clearLastNotificationResponse,
  extractNotificationResponsePayload,
  getLastNotificationResponse,
  recordReceivedNotification,
  registerDeviceForPushNotifications,
  resolveNotificationTarget,
  type NotificationResponse,
} from '@/services/notifications';

/**
 * Komponen non-visual yang mengelola siklus hidup Push Notification:
 * - Task 01: Registrasi perangkat & Expo Push Token saat user terautentikasi
 * - Task 02: Listener penerimaan notifikasi saat aplikasi di foreground
 * - Task 03: Listener interaksi tap notifikasi (foreground, background, & terminated) + navigasi ke layar tujuan
 */
export default function PushNotificationRegistrar() {
  const { isLoading, isAuthenticated, isAdmin, user } = useAuth();
  const router = useRouter();
  const lastRegisteredUserIdRef = useRef<number | string | null>(null);
  const handledResponseIdsRef = useRef<Set<string>>(new Set());

  const handleNotificationNavigation = useCallback(
    (response: NotificationResponse | null) => {
      if (!response || !isAuthenticated) return;

      const { identifier, data } = extractNotificationResponsePayload(response);
      if (identifier && handledResponseIdsRef.current.has(identifier)) {
        return;
      }

      const target = resolveNotificationTarget(data, isAdmin);
      if (!target) return;

      if (identifier) {
        handledResponseIdsRef.current.add(identifier);
      }

      try {
        router.push(target as any);
      } catch (err) {
        console.warn('[PushNotification] Gagal navigasi dari notifikasi:', err);
      } finally {
        if (Platform.OS !== 'web') {
          clearLastNotificationResponse();
        }
      }
    },
    [isAuthenticated, isAdmin, router]
  );

  // Task 01: Registrasi perangkat saat sesi pengguna aktif
  useEffect(() => {
    if (isLoading) return;

    if (!isAuthenticated || !user?.id) {
      lastRegisteredUserIdRef.current = null;
      return;
    }

    if (lastRegisteredUserIdRef.current === user.id) {
      return;
    }

    lastRegisteredUserIdRef.current = user.id;

    registerDeviceForPushNotifications(user.id).catch((err) => {
      console.warn('[PushNotificationRegistrar] Error:', err);
    });
  }, [isLoading, isAuthenticated, user?.id]);

  // Task 02 & Task 03: Listener notifikasi masuk & respons tap pengguna
  useEffect(() => {
    if (Platform.OS === 'web') return;

    const receivedSubscription = addNotificationReceivedListener((notification) => {
      recordReceivedNotification(notification).catch(() => {});
      console.log('[PushNotification] Notifikasi diterima (foreground):', notification.request.content);
    });

    const responseSubscription = addNotificationResponseReceivedListener((response) => {
      handleNotificationNavigation(response);
    });

    return () => {
      receivedSubscription.remove();
      responseSubscription.remove();
    };
  }, [handleNotificationNavigation]);

  // Task 03: Menangani tap notifikasi saat aplikasi dibuka dari kondisi terminated
  useEffect(() => {
    if (Platform.OS === 'web' || isLoading || !isAuthenticated) return;

    const lastResponse = getLastNotificationResponse();
    if (lastResponse) {
      handleNotificationNavigation(lastResponse);
    }
  }, [isLoading, isAuthenticated, handleNotificationNavigation]);

  return null;
}
