import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { SupabaseSecureStoreAdapter } from './secureStorage';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '';

/**
 * Memeriksa apakah kredensial Supabase pada file .env sudah diisi dengan valid.
 */
export const isSupabaseConfigured = (): boolean => {
  return (
    Boolean(supabaseUrl) &&
    Boolean(supabaseAnonKey) &&
    supabaseUrl.startsWith('https://') &&
    !supabaseUrl.includes('your-project-ref') &&
    !supabaseAnonKey.includes('your-supabase-anon-key')
  );
};

// Gunakan fallback URL valid hanya untuk mencegah error inisialisasi saat .env belum diisi
const effectiveUrl = isSupabaseConfigured()
  ? supabaseUrl
  : 'https://placeholder-project.supabase.co';
const effectiveKey = isSupabaseConfigured()
  ? supabaseAnonKey
  : 'placeholder-anon-key';

/**
 * Singleton Supabase Client yang terintegrasi dengan Expo SecureStore
 * untuk penyimpanan token sesi secara aman.
 */
export const supabase: SupabaseClient = createClient(effectiveUrl, effectiveKey, {
  auth: {
    storage: SupabaseSecureStoreAdapter,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

export default supabase;
