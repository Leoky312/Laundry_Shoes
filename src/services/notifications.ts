import Constants from 'expo-constants';
import * as Device from 'expo-device';
import {
  addNotificationReceivedListener,
  addNotificationResponseReceivedListener,
  AndroidImportance,
  clearLastNotificationResponse,
  getExpoPushTokenAsync,
  getLastNotificationResponse,
  getPermissionsAsync,
  requestPermissionsAsync,
  scheduleNotificationAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
  type Notification,
  type NotificationResponse,
} from 'expo-notifications';
import { Platform } from 'react-native';
import { api } from './api';
import { Storage } from './storage';

const PUSH_REGISTRATION_STORAGE_KEY = '@push_device_registration';
const RECEIVED_NOTIFICATIONS_STORAGE_KEY = '@received_notifications_history';
const EXPO_PUSH_ENDPOINT = 'https://exp.host/--/api/v2/push/send';

export interface PushRegistrationRecord {
  userId: number | string | null;
  token: string;
  provider: 'expo';
  platform: string;
  deviceName: string;
  deviceModel: string | null;
  brand: string | null;
  osVersion: string | null;
  isDevice: boolean;
  permissionStatus: string;
  registeredAt: string;
  syncedToServer: boolean;
}

export interface PushRegistrationResult {
  success: boolean;
  status: 'registered' | 'denied' | 'unsupported' | 'error';
  permissionStatus: string;
  token: string | null;
  message: string;
  registration?: PushRegistrationRecord | null;
}

export interface NotificationPayloadData {
  screen?: string;
  url?: string;
  orderId?: number | string;
  orderNumber?: string;
  serviceId?: number | string;
  id?: number | string;
  [key: string]: unknown;
}

export interface SendPushNotificationInput {
  to?: string | string[];
  userId?: number | string | null;
  title: string;
  body: string;
  data?: NotificationPayloadData;
  channelId?: string;
  triggerLocalFallback?: boolean;
}

export interface SendPushNotificationResult {
  success: boolean;
  deliveryMode: 'expo-push' | 'local-fallback' | 'server';
  message: string;
  ticket?: unknown;
}

export interface ReceivedNotificationItem {
  id: string;
  title: string;
  body: string;
  data: NotificationPayloadData;
  receivedAt: string;
}

export type NotificationRouteTarget =
  | string
  | {
      pathname: string;
      params?: Record<string, string>;
    };

// Konfigurasi handler notifikasi untuk platform mobile (Android / iOS)
if (Platform.OS !== 'web') {
  setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: true,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

/**
 * Menyiapkan Android Notification Channel sebelum meminta permission
 */
export async function ensureAndroidNotificationChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;

  await setNotificationChannelAsync('default', {
    name: 'Notifikasi ShoeFresh',
    importance: AndroidImportance.MAX,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: '#236B38',
  });
}

/**
 * Memeriksa dan meminta izin notifikasi runtime kepada pengguna
 */
export async function requestNotificationPermission(): Promise<string> {
  if (Platform.OS === 'web') {
    return 'unsupported';
  }

  const { status: existingStatus } = await getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const { status } = await requestPermissionsAsync();
    finalStatus = status;
  }

  return finalStatus;
}

/**
 * Mengambil Expo Push Token perangkat
 */
export async function getExpoPushTokenValue(): Promise<string> {
  const projectId =
    Constants?.expoConfig?.extra?.eas?.projectId ??
    Constants?.easConfig?.projectId ??
    process.env.EXPO_PUBLIC_EAS_PROJECT_ID;

  const tokenData = projectId
    ? await getExpoPushTokenAsync({ projectId })
    : await getExpoPushTokenAsync();

  return tokenData.data;
}

/**
 * Membaca status registrasi perangkat yang tersimpan secara lokal
 */
export async function getStoredPushRegistration(): Promise<PushRegistrationRecord | null> {
  try {
    const raw = await Storage.getItem(PUSH_REGISTRATION_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as PushRegistrationRecord) : null;
  } catch {
    return null;
  }
}

/**
 * Menghapus cache registrasi perangkat lokal
 */
export async function clearStoredPushRegistration(): Promise<void> {
  try {
    await Storage.removeItem(PUSH_REGISTRATION_STORAGE_KEY);
  } catch {
    // ignore
  }
}

/**
 * Task 01: Register Device for Notification
 * 1. Setup Android notification channel
 * 2. Request notification permission
 * 3. Retrieve Expo Push Token
 * 4. Send & persist device token to backend server
 */
export async function registerDeviceForPushNotifications(
  userId?: number | string | null
): Promise<PushRegistrationResult> {
  if (Platform.OS === 'web') {
    return {
      success: false,
      status: 'unsupported',
      permissionStatus: 'unsupported',
      token: null,
      message: 'Expo Push Notification hanya didukung pada perangkat Android dan iOS.',
      registration: null,
    };
  }

  try {
    await ensureAndroidNotificationChannel();

    const permissionStatus = await requestNotificationPermission();
    if (permissionStatus !== 'granted') {
      return {
        success: false,
        status: 'denied',
        permissionStatus,
        token: null,
        message: 'Izin notifikasi ditolak oleh pengguna.',
        registration: null,
      };
    }

    const pushToken = await getExpoPushTokenValue();
    if (!pushToken) {
      return {
        success: false,
        status: 'error',
        permissionStatus,
        token: null,
        message: 'Gagal mendapatkan Expo Push Token dari perangkat.',
        registration: null,
      };
    }

    const devicePayload = {
      userId: userId ?? null,
      token: pushToken,
      provider: 'expo' as const,
      platform: Platform.OS,
      deviceName: Device.deviceName || Device.modelName || `${Platform.OS} Device`,
      deviceModel: Device.modelName || null,
      brand: Device.brand || null,
      osVersion: Device.osVersion || null,
      isDevice: Device.isDevice,
    };

    let syncedToServer = false;
    try {
      const response: any = await api.post('/notifications/register-device', devicePayload);
      syncedToServer = response?.success !== false;
    } catch (apiError: any) {
      console.warn('[PushNotification] Gagal sinkron token ke server:', apiError?.message || apiError);
    }

    const record: PushRegistrationRecord = {
      ...devicePayload,
      permissionStatus,
      registeredAt: new Date().toISOString(),
      syncedToServer,
    };

    await Storage.setItem(PUSH_REGISTRATION_STORAGE_KEY, JSON.stringify(record));
    console.log('[PushNotification] Expo Push Token:', pushToken);

    return {
      success: true,
      status: 'registered',
      permissionStatus,
      token: pushToken,
      message: syncedToServer
        ? 'Perangkat berhasil terdaftar dan push token tersimpan di server.'
        : 'Push token berhasil didapatkan, menunggu sinkronisasi ke server.',
      registration: record,
    };
  } catch (error: any) {
    const errorMessage = error?.message || 'Gagal mendaftarkan perangkat untuk notifikasi.';
    console.warn('[PushNotification] Registrasi perangkat gagal:', errorMessage);

    return {
      success: false,
      status: 'error',
      permissionStatus: 'unknown',
      token: null,
      message: !Device.isDevice
        ? `${errorMessage} (Gunakan perangkat fisik atau emulator dengan Google Play Services / EAS projectId).`
        : errorMessage,
      registration: null,
    };
  }
}

/**
 * Task 02: Mengirim notifikasi langsung ke Expo Push Service API
 */
export async function sendPushNotificationToExpo(
  input: SendPushNotificationInput
): Promise<unknown> {
  const targets = Array.isArray(input.to) ? input.to : input.to ? [input.to] : [];
  const validTargets = targets.filter((t) => typeof t === 'string' && t.trim().length > 0);

  if (validTargets.length === 0) {
    throw new Error('Tidak ada Expo Push Token tujuan yang valid.');
  }

  const messages = validTargets.map((token) => ({
    to: token,
    sound: 'default',
    title: input.title,
    body: input.body,
    data: input.data || {},
    channelId: input.channelId || 'default',
  }));

  const response = await fetch(EXPO_PUSH_ENDPOINT, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Accept-encoding': 'gzip, deflate',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(messages.length === 1 ? messages[0] : messages),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(`Expo Push API merespons ${response.status}: ${text || 'Gagal mengirim notifikasi.'}`);
  }

  return await response.json();
}

/**
 * Task 02: Menampilkan notifikasi lokal sebagai fallback / pengujian perangkat
 */
export async function scheduleLocalTestNotification(
  title: string,
  body: string,
  data?: NotificationPayloadData
): Promise<string | null> {
  if (Platform.OS === 'web') return null;

  await ensureAndroidNotificationChannel();
  const permissionStatus = await requestNotificationPermission();
  if (permissionStatus !== 'granted') {
    throw new Error('Izin notifikasi belum disetujui pada perangkat.');
  }

  return await scheduleNotificationAsync({
    content: {
      title,
      body,
      data: data || {},
      sound: 'default',
    },
    trigger: null,
  });
}

/**
 * Task 02: Mengirim Push Notification dari Server / Provider ke Perangkat
 */
export async function sendPushNotification(
  input: SendPushNotificationInput
): Promise<SendPushNotificationResult> {
  const title = input.title.trim();
  const body = input.body.trim();

  if (!title || !body) {
    throw new Error('Judul dan isi pesan notifikasi wajib diisi.');
  }

  let targetTokens: string[] = [];
  if (Array.isArray(input.to)) {
    targetTokens = input.to.filter(Boolean);
  } else if (typeof input.to === 'string' && input.to.trim()) {
    targetTokens = [input.to.trim()];
  } else {
    const stored = await getStoredPushRegistration();
    if (stored?.token) {
      targetTokens = [stored.token];
    }
  }

  const serverPayload = {
    to: targetTokens.length === 1 ? targetTokens[0] : targetTokens,
    userId: input.userId ?? null,
    title,
    body,
    data: input.data || {},
  };

  let serverRes: any = null;
  try {
    serverRes = await api.post('/notifications/send', serverPayload);
  } catch (err: any) {
    console.warn('[PushNotification] Server send error:', err?.message || err);
  }

  if (targetTokens.length > 0) {
    try {
      const expoTicket =
        serverRes?.data?.expoTicket ||
        (await sendPushNotificationToExpo({
          ...input,
          to: targetTokens,
          title,
          body,
        }));
      return {
        success: true,
        deliveryMode: 'expo-push',
        message: 'Notifikasi berhasil dikirim melalui Expo Push Service ke perangkat terdaftar.',
        ticket: expoTicket,
      };
    } catch (expoErr: any) {
      console.warn('[PushNotification] Expo Push fallback ke lokal:', expoErr?.message || expoErr);
    }
  }

  if (input.triggerLocalFallback !== false && Platform.OS !== 'web') {
    const localId = await scheduleLocalTestNotification(title, body, input.data);
    return {
      success: true,
      deliveryMode: 'local-fallback',
      message: 'Notifikasi uji berhasil dikirim ke perangkat menggunakan notifikasi lokal.',
      ticket: localId,
    };
  }

  if (serverRes?.success) {
    return {
      success: true,
      deliveryMode: 'server',
      message: serverRes.message || 'Permintaan notifikasi telah dicatat oleh server.',
      ticket: serverRes.data,
    };
  }

  throw new Error('Belum ada push token terdaftar untuk mengirim notifikasi.');
}

/**
 * Menyimpan riwayat notifikasi yang diterima perangkat (Task 02)
 */
export async function recordReceivedNotification(
  notification: Notification
): Promise<ReceivedNotificationItem> {
  const content = notification.request.content;
  const item: ReceivedNotificationItem = {
    id: notification.request.identifier || String(Date.now()),
    title: content.title || 'Notifikasi ShoeFresh',
    body: content.body || '',
    data: (content.data || {}) as NotificationPayloadData,
    receivedAt: new Date().toISOString(),
  };

  try {
    const existing = await getReceivedNotifications();
    const filtered = existing.filter((entry) => entry.id !== item.id);
    const updated = [item, ...filtered].slice(0, 20);
    await Storage.setItem(RECEIVED_NOTIFICATIONS_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }

  return item;
}

export async function getReceivedNotifications(): Promise<ReceivedNotificationItem[]> {
  try {
    const raw = await Storage.getItem(RECEIVED_NOTIFICATIONS_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as ReceivedNotificationItem[]) : [];
  } catch {
    return [];
  }
}

/**
 * Task 03: Memetakan payload data notifikasi ke rute layar Expo Router yang sesuai
 */
export function resolveNotificationTarget(
  rawData: unknown,
  isAdmin: boolean
): NotificationRouteTarget | null {
  if (!rawData || typeof rawData !== 'object') return null;

  const data = rawData as NotificationPayloadData;

  if (typeof data.url === 'string' && data.url.startsWith('/')) {
    return data.url;
  }

  const normalizedScreen = String(data.screen || '')
    .trim()
    .toLowerCase();

  const orderId = data.orderId ?? data.id;
  const orderNumber = data.orderNumber ? String(data.orderNumber) : undefined;
  const serviceId = data.serviceId ?? (normalizedScreen.includes('service') ? data.id : undefined);

  if (
    normalizedScreen === 'order-tracking' ||
    normalizedScreen === 'order_tracking' ||
    normalizedScreen === 'ordertracking' ||
    normalizedScreen === 'order' ||
    normalizedScreen === 'announcement'
  ) {
    if (isAdmin) {
      return {
        pathname: '/(admin)/(tabs)/orders',
        params: {
          ...(orderId ? { orderId: String(orderId) } : {}),
          ...(orderNumber ? { orderNumber } : {}),
        },
      };
    }

    if (orderId || orderNumber) {
      return {
        pathname: '/(customer)/order-tracking',
        params: {
          ...(orderId ? { orderId: String(orderId) } : {}),
          ...(orderNumber ? { orderNumber } : {}),
        },
      };
    }

    return '/(customer)/(tabs)/history';
  }

  if (
    normalizedScreen === 'detail-service' ||
    normalizedScreen === 'detail_service' ||
    normalizedScreen === 'detailservice' ||
    normalizedScreen === 'service'
  ) {
    if (isAdmin) {
      return '/(admin)/(tabs)/services';
    }
    return {
      pathname: '/(customer)/detail-service',
      params: {
        serviceId: String(serviceId || 1),
      },
    };
  }

  if (normalizedScreen === 'history' || normalizedScreen === 'historytab' || normalizedScreen === 'orders') {
    return isAdmin ? '/(admin)/(tabs)/orders' : '/(customer)/(tabs)/history';
  }

  if (normalizedScreen === 'booking') {
    return isAdmin ? '/(admin)/(tabs)/orders' : '/(customer)/booking';
  }

  if (normalizedScreen === 'cart') {
    return isAdmin ? '/(admin)/(tabs)' : '/(customer)/cart';
  }

  if (normalizedScreen === 'profile') {
    return isAdmin ? '/(admin)/(tabs)/profile' : '/(customer)/(tabs)/profile';
  }

  if (normalizedScreen === 'reports' || normalizedScreen === 'report') {
    return isAdmin ? '/(admin)/(tabs)/reports' : '/(customer)/(tabs)/history';
  }

  if (normalizedScreen === 'dashboard' || normalizedScreen === 'home') {
    return isAdmin ? '/(admin)/(tabs)' : '/(customer)/(tabs)';
  }

  if (orderId || orderNumber) {
    return isAdmin
      ? {
          pathname: '/(admin)/(tabs)/orders',
          params: {
            ...(orderId ? { orderId: String(orderId) } : {}),
            ...(orderNumber ? { orderNumber } : {}),
          },
        }
      : {
          pathname: '/(customer)/order-tracking',
          params: {
            ...(orderId ? { orderId: String(orderId) } : {}),
            ...(orderNumber ? { orderNumber } : {}),
          },
        };
  }

  if (serviceId) {
    return isAdmin
      ? '/(admin)/(tabs)/services'
      : {
          pathname: '/(customer)/detail-service',
          params: { serviceId: String(serviceId) },
        };
  }

  return null;
}

/**
 * Mengekstrak identifier unik dan data payload dari NotificationResponse
 */
export function extractNotificationResponsePayload(response: NotificationResponse) {
  const request = response.notification.request;
  return {
    identifier: request.identifier,
    title: request.content.title || '',
    body: request.content.body || '',
    data: (request.content.data || {}) as NotificationPayloadData,
  };
}

export {
  addNotificationReceivedListener,
  addNotificationResponseReceivedListener,
  clearLastNotificationResponse,
  getLastNotificationResponse,
  type Notification,
  type NotificationResponse,
};
