import axios from 'axios';
import { Platform, NativeModules } from 'react-native';
import secureStorage from './secureStorage';
import { isSupabaseConfigured } from './supabase';
import supabaseDb from './supabaseDb';
import mockApi from './mockApi';

/**
 * Atur ke true jika ingin selalu menggunakan Mock JSON saat Supabase .env belum diisi.
 * Jika file .env sudah diisi dengan URL & Anon Key Supabase, aplikasi otomatis memakai Supabase.
 */
export const USE_FORCE_MOCK = true;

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
  } catch (e) {
    // ignore
  }
  return 'localhost';
};

export const BASE_SERVER_URL = Platform.select({
  android: `http://${getDevServerHost()}:5000`,
  ios: `http://${getDevServerHost()}:5000`,
  default: 'http://localhost:5000',
}) as string;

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
      const token = await secureStorage.getToken();
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch (e) {
      console.error('Gagal mengambil auth token dari SecureStore:', e);
    }
    return config;
  },
  (error) => Promise.reject(error)
);

axiosInstance.interceptors.response.use(
  (response) => response.data,
  async (error) => {
    return Promise.reject(error);
  }
);

/**
 * Router Supabase Database Handler (Modul 4):
 * Meneruskan operasi CRUD dari fitur lama langsung ke Supabase PostgreSQL + RLS.
 */
const handleSupabaseRequest = async (
  method: string,
  url: string,
  data?: any,
  params?: any
): Promise<any | null> => {
  const [pathOnly, queryString] = url.split('?');
  const cleanUrl = pathOnly.replace(/^\/api/, '').replace(/^\//, '');
  const upperMethod = method.toUpperCase();

  // 1. SERVICES (SELECT, INSERT, UPDATE, DELETE)
  if (cleanUrl === 'services' && upperMethod === 'GET') {
    const includeAll = queryString?.includes('all=true') || params?.all === true;
    return await supabaseDb.getServices(Boolean(includeAll));
  }
  if (cleanUrl.startsWith('services/') && upperMethod === 'GET') {
    const id = cleanUrl.split('/')[1];
    return await supabaseDb.getServiceDetail(id);
  }
  if (cleanUrl === 'services' && upperMethod === 'POST') {
    return await supabaseDb.createService(data);
  }
  if (cleanUrl.startsWith('services/') && upperMethod === 'PUT') {
    const id = cleanUrl.split('/')[1];
    return await supabaseDb.updateService(id, data);
  }
  if (cleanUrl.startsWith('services/') && upperMethod === 'DELETE') {
    const id = cleanUrl.split('/')[1];
    return await supabaseDb.deleteService(id);
  }

  // 2. ORDERS CUSTOMER (SELECT, INSERT, UPDATE, DELETE)
  if (cleanUrl === 'orders/my-orders' && upperMethod === 'GET') {
    return await supabaseDb.getMyOrders();
  }
  if (cleanUrl === 'orders' && upperMethod === 'POST') {
    return await supabaseDb.createOrder(data);
  }
  if (cleanUrl.startsWith('orders/') && cleanUrl.endsWith('/cancel') && upperMethod === 'POST') {
    const id = cleanUrl.split('/')[1];
    return await supabaseDb.cancelOrder(id);
  }
  if (cleanUrl.startsWith('orders/') && upperMethod === 'DELETE') {
    const id = cleanUrl.split('/')[1];
    const isPermanent = queryString?.includes('permanent=true') || params?.permanent === true;
    if (isPermanent) {
      return await supabaseDb.deleteOrder(id);
    }
    return await supabaseDb.cancelOrder(id);
  }
  if (cleanUrl.startsWith('orders/') && upperMethod === 'GET') {
    const id = cleanUrl.split('/')[1];
    return await supabaseDb.getOrderDetail(id);
  }

  // 3. TRACKING
  if (cleanUrl.startsWith('tracking/') && upperMethod === 'GET') {
    const orderNumber = cleanUrl.split('/')[1];
    return await supabaseDb.getOrderDetail(orderNumber);
  }

  // 4. ADMIN
  if (cleanUrl === 'admin/dashboard' && upperMethod === 'GET') {
    return await supabaseDb.getAdminDashboard();
  }
  if (cleanUrl === 'admin/orders' && upperMethod === 'GET') {
    const statusMatch = queryString?.match(/status=([^&]+)/);
    const status = params?.status || (statusMatch ? decodeURIComponent(statusMatch[1]) : undefined);
    return await supabaseDb.getAdminOrders(status, params?.search);
  }
  if (
    cleanUrl.startsWith('admin/orders/') &&
    cleanUrl.endsWith('/status') &&
    (upperMethod === 'PUT' || upperMethod === 'PATCH')
  ) {
    const id = cleanUrl.split('/')[2];
    return await supabaseDb.updateOrderStatus(id, data?.status, data?.notes || data?.description);
  }
  if (cleanUrl === 'admin/reports' && upperMethod === 'GET') {
    return await supabaseDb.getReports();
  }

  return null;
};

/**
 * Router Mock REST API Fallback
 * Meniru respon REST API backend saat offline / .env belum diisi
 */
const handleMockFallback = async (method: string, url: string, data?: any, params?: any): Promise<any> => {
  const cleanUrl = url.split('?')[0].replace(/^\/api/, '').replace(/^\//, '');

  console.log(`[Mock REST API] Fallback triggered: ${method.toUpperCase()} /${cleanUrl}`);

  // 1. Services
  if (cleanUrl === 'services' && method === 'GET') {
    return await mockApi.getServices();
  }
  if (cleanUrl.startsWith('services/') && method === 'GET') {
    const id = cleanUrl.split('/')[1];
    return await mockApi.getServiceDetail(id);
  }

  // 2. Auth
  if (cleanUrl === 'auth/login' && method === 'POST') {
    return await mockApi.login(data?.email, data?.password);
  }
  if (cleanUrl === 'auth/register' && method === 'POST') {
    return await mockApi.register(data);
  }
  if (cleanUrl === 'auth/me' && method === 'GET') {
    return await mockApi.getMe();
  }
  if (cleanUrl === 'auth/logout' && method === 'POST') {
    return await mockApi.logout();
  }

  // 3. Orders
  if (cleanUrl === 'orders/my-orders' && method === 'GET') {
    return await mockApi.getMyOrders();
  }
  if (cleanUrl === 'orders' && method === 'POST') {
    return await mockApi.createOrder(data);
  }
  if (cleanUrl.startsWith('orders/') && cleanUrl.endsWith('/cancel') && method === 'POST') {
    const id = cleanUrl.split('/')[1];
    return await mockApi.cancelOrder(id);
  }
  if (cleanUrl.startsWith('orders/') && method === 'DELETE') {
    const id = cleanUrl.split('/')[1];
    return await mockApi.cancelOrder(id);
  }
  if (cleanUrl.startsWith('orders/') && cleanUrl.endsWith('/payment-proof') && method === 'POST') {
    const id = cleanUrl.split('/')[1];
    return await mockApi.uploadPaymentProof(id);
  }
  if (cleanUrl.startsWith('orders/') && method === 'GET') {
    const id = cleanUrl.split('/')[1];
    return await mockApi.getOrderDetail(id);
  }

  // 4. Tracking
  if (cleanUrl.startsWith('tracking/') && method === 'GET') {
    const orderNumber = cleanUrl.split('/')[1];
    return await mockApi.getTrackingByOrderNumber(orderNumber);
  }

  // 5. Admin
  if (cleanUrl === 'admin/dashboard' && method === 'GET') {
    return await mockApi.getAdminDashboard();
  }
  if (cleanUrl === 'admin/orders' && method === 'GET') {
    return await mockApi.getAdminOrders(params?.status, params?.search);
  }
  if (
    cleanUrl.startsWith('admin/orders/') &&
    cleanUrl.endsWith('/status') &&
    (method === 'PUT' || method === 'PATCH')
  ) {
    const id = cleanUrl.split('/')[2];
    return await mockApi.updateOrderStatus(id, data?.status, data?.notes || data?.description);
  }
  if (cleanUrl === 'admin/reports' && method === 'GET') {
    return await mockApi.getReports();
  }

  // Fallback generic empty success
  return { success: true, message: 'Mock response OK', data: null };
};

/**
 * Universal API Client:
 * Mendukung Supabase PostgreSQL (bila .env terkonfigurasi),
 * Real Backend REST API, serta Fallback ke Mock JSON.
 */
export const api = {
  async get(url: string, config?: any) {
    if (isSupabaseConfigured()) {
      const sbRes = await handleSupabaseRequest('GET', url, null, config?.params);
      if (sbRes !== null) return sbRes;
    }
    if (USE_FORCE_MOCK) {
      return await handleMockFallback('GET', url, null, config?.params);
    }
    try {
      return await axiosInstance.get(url, config);
    } catch (error: any) {
      return await handleMockFallback('GET', url, null, config?.params);
    }
  },

  async post(url: string, data?: any, config?: any) {
    if (isSupabaseConfigured()) {
      const sbRes = await handleSupabaseRequest('POST', url, data, config?.params);
      if (sbRes !== null) return sbRes;
    }
    if (USE_FORCE_MOCK) {
      return await handleMockFallback('POST', url, data, config?.params);
    }
    try {
      return await axiosInstance.post(url, data, config);
    } catch (error: any) {
      return await handleMockFallback('POST', url, data, config?.params);
    }
  },

  async put(url: string, data?: any, config?: any) {
    if (isSupabaseConfigured()) {
      const sbRes = await handleSupabaseRequest('PUT', url, data, config?.params);
      if (sbRes !== null) return sbRes;
    }
    if (USE_FORCE_MOCK) {
      return await handleMockFallback('PUT', url, data, config?.params);
    }
    try {
      return await axiosInstance.put(url, data, config);
    } catch (error: any) {
      return await handleMockFallback('PUT', url, data, config?.params);
    }
  },

  async patch(url: string, data?: any, config?: any) {
    if (isSupabaseConfigured()) {
      const sbRes = await handleSupabaseRequest('PATCH', url, data, config?.params);
      if (sbRes !== null) return sbRes;
    }
    if (USE_FORCE_MOCK) {
      return await handleMockFallback('PATCH', url, data, config?.params);
    }
    try {
      return await axiosInstance.patch(url, data, config);
    } catch (error: any) {
      return await handleMockFallback('PATCH', url, data, config?.params);
    }
  },

  async delete(url: string, config?: any) {
    if (isSupabaseConfigured()) {
      const sbRes = await handleSupabaseRequest('DELETE', url, null, config?.params);
      if (sbRes !== null) return sbRes;
    }
    if (USE_FORCE_MOCK) {
      return await handleMockFallback('DELETE', url, null, config?.params);
    }
    try {
      return await axiosInstance.delete(url, config);
    } catch (error: any) {
      return await handleMockFallback('DELETE', url, null, config?.params);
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
