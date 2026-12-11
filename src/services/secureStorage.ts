import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const AUTH_TOKEN_KEY = 'shoefresh_auth_token';
const memoryFallback = new Map<string, string>();

/**
 * Sanitasi key agar sesuai aturan karakter Expo SecureStore
 * (hanya boleh alphanumeric, '.', '-', dan '_')
 */
const sanitizeKey = (key: string): string => key.replace(/[^a-zA-Z0-9._-]/g, '_');

/**
 * Menyimpan nilai token secara aman ke Expo SecureStore (Mobile)
 * atau localStorage/memory fallback saat dijalankan di Web.
 */
export async function saveToken(value: string, key: string = AUTH_TOKEN_KEY): Promise<void> {
  const safeKey = sanitizeKey(key);
  try {
    memoryFallback.set(safeKey, value);
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(safeKey, value);
      }
      return;
    }
    await SecureStore.setItemAsync(safeKey, value);
  } catch (error) {
    console.error('[SecureStorage] Gagal menyimpan token:', error);
  }
}

/**
 * Mengambil token autentikasi dari Expo SecureStore.
 */
export async function getToken(key: string = AUTH_TOKEN_KEY): Promise<string | null> {
  const safeKey = sanitizeKey(key);
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage.getItem(safeKey);
      }
      return memoryFallback.get(safeKey) || null;
    }
    return await SecureStore.getItemAsync(safeKey);
  } catch (error) {
    console.error('[SecureStorage] Gagal mengambil token:', error);
    return memoryFallback.get(safeKey) || null;
  }
}

/**
 * Menghapus token autentikasi dari Expo SecureStore.
 */
export async function deleteToken(key: string = AUTH_TOKEN_KEY): Promise<void> {
  const safeKey = sanitizeKey(key);
  try {
    memoryFallback.delete(safeKey);
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(safeKey);
      }
      return;
    }
    await SecureStore.deleteItemAsync(safeKey);
  } catch (error) {
    console.error('[SecureStorage] Gagal menghapus token:', error);
  }
}

/**
 * Adapter storage untuk Supabase Auth client agar session & token
 * otomatis tersimpan di Expo SecureStore (bukan AsyncStorage biasa).
 */
export const SupabaseSecureStoreAdapter = {
  getItem: (key: string) => getToken(key),
  setItem: (key: string, value: string) => saveToken(value, key),
  removeItem: (key: string) => deleteToken(key),
};

export const secureStorage = {
  saveToken,
  getToken,
  deleteToken,
  AUTH_TOKEN_KEY,
};

export default secureStorage;
