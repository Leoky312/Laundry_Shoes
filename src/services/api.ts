import axios from 'axios';
import { NativeModules, Platform } from 'react-native';
import parseApiError from './apiError';
import mockApi from './mockApi';
import Storage from './storage';

/**
 * Konfigurasi environment (development vs production).
 * Nilai EXPO_PUBLIC_* dibaca dari EAS Build profile atau file .env lokal.
 * Jangan menaruh secret/private key di variabel EXPO_PUBLIC_*.
 */
export const APP_ENV =
  process.env.EXPO_PUBLIC_APP_ENV ||
  process.env.APP_ENV ||
  (__DEV__ ? 'development' : 'production');

export const IS_PRODUCTION = APP_ENV === 'production';

export const DEBUG_MODE =
  process.env.EXPO_PUBLIC_DEBUG_MODE !== undefined
    ? process.env.EXPO_PUBLIC_DEBUG_MODE === 'true'
    : !IS_PRODUCTION && __DEV__;

/**
 * Atur ke true jika ingin selalu menggunakan Mock JSON tanpa menyalakan server backend.
 * Secara default: true di development, false di production (kecuali di-override EXPO_PUBLIC_USE_FORCE_MOCK).
 * Bila server offline / tidak terjangkau, otomatis fallback ke Mock JSON!
 */
export const USE_FORCE_MOCK =
  process.env.EXPO_PUBLIC_USE_FORCE_MOCK !== undefined
    ? process.env.EXPO_PUBLIC_USE_FORCE_MOCK === 'true'
    : !IS_PRODUCTION;

const getDevServerHost = () => {
  if (Platform.OS === 'web') return 'localhost';
  try {
    const scriptURL = (NativeModules.SourceCode as any)?.scriptURL;
    if (scriptURL) {
      const address = scriptURL.split('://')[1]?.split('/')[0];
      const hostname = address?.split(':')[0];
      if (hostname) {
        return hostname;
      }
    }
  } catch (_e) {
    // ignore
  }
  return 'localhost';
};

const DEV_SERVER_URL = Platform.select({
  android: `http://${getDevServerHost()}:5000`,
  ios: `http://${getDevServerHost()}:5000`,
  default: 'http://localhost:5000',
}) as string;

const ENV_API_URL = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, '');

export const BASE_SERVER_URL = ENV_API_URL || DEV_SERVER_URL;

if (IS_PRODUCTION && !USE_FORCE_MOCK && !BASE_SERVER_URL.startsWith('https://')) {
  console.error('[Security] Production BASE_SERVER_URL harus menggunakan HTTPS.');
}

export const API_URL = `${BASE_SERVER_URL}/api`;

const axiosInstance = axios.create({
  baseURL: API_URL,
  timeout: 5000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

axiosInstance.interceptors.request.use(
  async (config) => {
    try {
      const token = await Storage.getItem('@auth_token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch (e) {
      console.error('Gagal mengambil auth token dari storage:', e);
    }
    return config;
  },
  (error) => Promise.reject(parseApiError(error))
);

axiosInstance.interceptors.response.use(
  (response) => response.data,
  async (error) => {
    return Promise.reject(parseApiError(error));
  }
);

/**
 * Router Mock REST API Fallback
 * Meniru respon REST API backend saat offline
 */
const handleMockFallback = async (method: string, url: string, data?: any, params?: any): Promise<any> => {
  const cleanUrl = url.replace(/^\/api/, '').replace(/^\//, '');
  const [cleanPath, rawQuery] = cleanUrl.split('?');

  const queryParams: Record<string, string> = { ...(params || {}) };
  if (rawQuery) {
    rawQuery.split('&').forEach((pair) => {
      const [k, v] = pair.split('=');
      if (k) queryParams[decodeURIComponent(k)] = decodeURIComponent(v || '');
    });
  }

  console.log(`[Mock REST API] Fallback triggered: ${method.toUpperCase()} /${cleanPath}`);

  // 1. Services
  if (cleanPath === 'services' && method === 'GET') {
    return await mockApi.getServices(queryParams.all === 'true');
  }
  if (cleanPath === 'services' && method === 'POST') {
    return await mockApi.createService(data);
  }
  if (cleanPath.startsWith('services/') && method === 'GET') {
    const id = cleanPath.split('/')[1];
    return await mockApi.getServiceDetail(id);
  }
  if (cleanPath.startsWith('services/') && (method === 'PUT' || method === 'PATCH')) {
    const id = cleanPath.split('/')[1];
    return await mockApi.updateService(id, data);
  }
  if (cleanPath.startsWith('services/') && method === 'DELETE') {
    const id = cleanPath.split('/')[1];
    return await mockApi.deleteService(id);
  }

  // 2. Auth
  if (cleanPath === 'auth/login' && method === 'POST') {
    return await mockApi.login(data?.email, data?.password);
  }
  if (cleanPath === 'auth/register' && method === 'POST') {
    return await mockApi.register(data);
  }
  if (cleanPath === 'auth/me' && method === 'GET') {
    return await mockApi.getMe();
  }
  if (cleanPath === 'auth/logout' && method === 'POST') {
    return await mockApi.logout();
  }
  if ((cleanPath === 'auth/profile' || cleanPath === 'users/profile') && (method === 'PUT' || method === 'POST' || method === 'PATCH')) {
    return await mockApi.updateProfile(data);
  }

  // 3. Orders
  if (cleanPath === 'orders/my-orders' && method === 'GET') {
    return await mockApi.getMyOrders();
  }
  if (cleanPath === 'orders' && method === 'POST') {
    return await mockApi.createOrder(data);
  }
  if (
    (cleanPath.startsWith('orders/') && cleanPath.endsWith('/cancel') && method === 'POST') ||
    (cleanPath.startsWith('orders/') && method === 'DELETE')
  ) {
    const id = cleanPath.split('/')[1];
    return await mockApi.cancelOrder(id);
  }
  if (cleanPath.startsWith('orders/') && cleanPath.endsWith('/payment-proof') && method === 'POST') {
    const id = cleanPath.split('/')[1];
    let proofUrl = data?.proofUrl || data?.uri;
    if (!proofUrl && data && typeof data.get === 'function') {
      const field = data.get('paymentProof') || data.get('image');
      if (typeof field === 'string') proofUrl = field;
      else if (field && field.uri) proofUrl = field.uri;
    }
    return await mockApi.uploadPaymentProof(id, proofUrl);
  }
  if (cleanPath.startsWith('orders/') && method === 'GET') {
    const id = cleanPath.split('/')[1];
    return await mockApi.getOrderDetail(id);
  }

  // 4. Tracking
  if (cleanPath.startsWith('tracking/') && method === 'GET') {
    const orderNumber = cleanPath.split('/')[1];
    return await mockApi.getTrackingByOrderNumber(orderNumber);
  }

  // 5. Admin
  if (cleanPath === 'admin/dashboard' && method === 'GET') {
    return await mockApi.getAdminDashboard();
  }
  if (cleanPath === 'admin/orders' && method === 'GET') {
    return await mockApi.getAdminOrders(queryParams.status, queryParams.search);
  }
  if (
    cleanPath.startsWith('admin/orders/') &&
    cleanPath.endsWith('/status') &&
    (method === 'PUT' || method === 'PATCH')
  ) {
    const id = cleanPath.split('/')[2];
    return await mockApi.updateOrderStatus(id, data?.status, data?.notes || data?.description);
  }
  if (cleanPath.startsWith('admin/orders/') && cleanPath.endsWith('/gallery') && method === 'POST') {
    const id = cleanPath.split('/')[2];
    return await mockApi.addOrderGallery(id, data);
  }
  if (cleanPath.startsWith('admin/orders/') && method === 'DELETE') {
    const id = cleanPath.split('/')[2];
    return await mockApi.deleteAdminOrder(id);
  }
  if (cleanPath === 'admin/reports' && method === 'GET') {
    return await mockApi.getReports();
  }

  // 6. Notifications (Task 01 & Task 02)
  if (cleanPath === 'notifications/register-device' && method === 'POST') {
    return await mockApi.registerDeviceToken(data);
  }
  if (cleanPath === 'notifications/devices' && method === 'GET') {
    return await mockApi.getRegisteredDevices(queryParams.userId);
  }
  if (cleanPath === 'notifications/send' && method === 'POST') {
    return await mockApi.sendPushNotification(data);
  }
  if (cleanPath === 'notifications/logs' && method === 'GET') {
    return await mockApi.getNotificationLogs(queryParams.userId);
  }

  // Fallback generic empty success
  return { success: true, message: 'Mock response OK', data: null };
};

/**
 * Universal API Client:
 * Mendukung Real Backend REST API + Otomatis Fallback ke Mock JSON
 */
export const api = {
  async get(url: string, config?: any) {
    if (USE_FORCE_MOCK) {
      try {
        const res = await handleMockFallback('GET', url, null, config?.params);
        if (url.includes('services') && res?.data) {
          Storage.setItem('@cache_services', JSON.stringify(res.data)).catch(() => { });
        }
        return res;
      } catch (err: any) {
        if (url.includes('services')) {
          const cached = await Storage.getItem('@cache_services');
          if (cached) {
            return { success: true, fromCache: true, data: JSON.parse(cached) };
          }
        }
        throw parseApiError(err);
      }
    }
    try {
      const res = await axiosInstance.get(url, config);
      if (url.includes('services') && res?.data) {
        Storage.setItem('@cache_services', JSON.stringify(res.data)).catch(() => { });
      }
      return res;
    } catch (error: any) {
      // If server responded with an error (4xx/5xx), do not fallback to mock
      if (error?.response || (IS_PRODUCTION && url.includes('auth/'))) {
        throw parseApiError(error);
      }
      // If network is offline or server unreachable, fallback to mock/cache
      try {
        const mockRes = await handleMockFallback('GET', url, null, config?.params);
        return mockRes;
      } catch (_fallbackError) {
        if (url.includes('services')) {
          const cached = await Storage.getItem('@cache_services');
          if (cached) {
            return { success: true, fromCache: true, data: JSON.parse(cached) };
          }
        }
        throw parseApiError(error);
      }
    }
  },

  async post(url: string, data?: any, config?: any) {
    if (USE_FORCE_MOCK) {
      try {
        return await handleMockFallback('POST', url, data, config?.params);
      } catch (err) {
        throw parseApiError(err);
      }
    }
    try {
      return await axiosInstance.post(url, data, config);
    } catch (error: any) {
      if (error?.response || (IS_PRODUCTION && url.includes('auth/'))) {
        throw parseApiError(error);
      }
      try {
        return await handleMockFallback('POST', url, data, config?.params);
      } catch (_fallbackError) {
        throw parseApiError(error);
      }
    }
  },

  async put(url: string, data?: any, config?: any) {
    if (USE_FORCE_MOCK) {
      try {
        return await handleMockFallback('PUT', url, data, config?.params);
      } catch (err) {
        throw parseApiError(err);
      }
    }
    try {
      return await axiosInstance.put(url, data, config);
    } catch (error: any) {
      if (error?.response) {
        throw parseApiError(error);
      }
      try {
        return await handleMockFallback('PUT', url, data, config?.params);
      } catch (_fallbackError) {
        throw parseApiError(error);
      }
    }
  },

  async patch(url: string, data?: any, config?: any) {
    if (USE_FORCE_MOCK) {
      try {
        return await handleMockFallback('PATCH', url, data, config?.params);
      } catch (err) {
        throw parseApiError(err);
      }
    }
    try {
      return await axiosInstance.patch(url, data, config);
    } catch (error: any) {
      if (error?.response) {
        throw parseApiError(error);
      }
      try {
        return await handleMockFallback('PATCH', url, data, config?.params);
      } catch (_fallbackError) {
        throw parseApiError(error);
      }
    }
  },

  async delete(url: string, config?: any) {
    if (USE_FORCE_MOCK) {
      try {
        return await handleMockFallback('DELETE', url, null, config?.params);
      } catch (err) {
        throw parseApiError(err);
      }
    }
    try {
      return await axiosInstance.delete(url, config);
    } catch (error: any) {
      if (error?.response) {
        throw parseApiError(error);
      }
      try {
        return await handleMockFallback('DELETE', url, null, config?.params);
      } catch (_fallbackError) {
        throw parseApiError(error);
      }
    }
  },
};

export const getImageUrl = (imagePath?: string | null) => {
  if (!imagePath) return null;
  if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) {
    return imagePath;
  }
  return `${BASE_SERVER_URL}${imagePath}`;
};

export default api;
