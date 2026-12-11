import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { Session, User as SupabaseUser } from '@supabase/supabase-js';
import Storage from '../services/storage';
import secureStorage from '../services/secureStorage';
import supabase, { isSupabaseConfigured } from '../services/supabase';
import api from '../services/api';
import { cacheAdminContact } from '../services/contactService';

export interface User {
  id: string | number;
  name: string;
  email: string;
  phone?: string;
  address?: string;
  role: 'CUSTOMER' | 'ADMIN';
  avatar?: string;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  session: Session | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  login: (email: string, password: string) => Promise<{ success: boolean; user?: User; message?: string }>;
  register: (data: { name: string; email: string; password: string; phone?: string; address?: string }) => Promise<{ success: boolean; user?: User; message?: string }>;
  logout: () => Promise<void>;
  updateProfile: (formData: any) => Promise<{ success: boolean; data?: any; message?: string }>;
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

const DEFAULT_AVATAR =
  'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=200&h=200&fit=crop';

/**
 * Mengambil profil user dari tabel `profiles` Supabase atau membentuk fallback dari metadata Auth.
 */
const fetchOrBuildProfile = async (sbUser: SupabaseUser): Promise<User> => {
  const fallbackUser: User = {
    id: sbUser.id,
    name: sbUser.user_metadata?.name || sbUser.email?.split('@')[0] || 'Customer',
    email: sbUser.email || '',
    phone: sbUser.user_metadata?.phone || '',
    address: sbUser.user_metadata?.address || '',
    role: sbUser.user_metadata?.role === 'ADMIN' ? 'ADMIN' : 'CUSTOMER',
    avatar: sbUser.user_metadata?.avatar || DEFAULT_AVATAR,
  };

  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', sbUser.id)
      .single();

    if (!error && data) {
      return {
        id: data.id,
        name: data.name || fallbackUser.name,
        email: data.email || fallbackUser.email,
        phone: data.phone || '',
        address: data.address || '',
        role: data.role === 'ADMIN' ? 'ADMIN' : 'CUSTOMER',
        avatar: data.avatar || DEFAULT_AVATAR,
      };
    }
  } catch (e) {
    // Gunakan fallback jika tabel profiles belum tersedia
  }

  return fallbackUser;
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    let authSubscription: { unsubscribe: () => void } | null = null;

    const initializeAuth = async () => {
      try {
        if (isSupabaseConfigured()) {
          // 1. Cek session aktif dari Supabase (tersimpan aman di Expo SecureStore)
          const {
            data: { session: currentSession },
          } = await supabase.auth.getSession();

          if (currentSession?.user && isMounted) {
            const profile = await fetchOrBuildProfile(currentSession.user);
            setSession(currentSession);
            setToken(currentSession.access_token);
            setUser(profile);
            if (profile.role === 'ADMIN') {
              await cacheAdminContact(profile);
            }
            await secureStorage.saveToken(currentSession.access_token);
            await Storage.setItem('@auth_user', JSON.stringify(profile));
          } else {
            // Cek token tersimpan di SecureStore bila session belum termuat
            const savedToken = await secureStorage.getToken();
            const savedUser = await Storage.getItem('@auth_user');
            if (savedToken && savedUser && !currentSession && isMounted) {
              // Session sudah kadaluarsa di Supabase, bersihkan state
              await secureStorage.deleteToken();
              await Storage.removeItem('@auth_user');
            }
          }

          // 2. Session Subscription Real-Time dari Supabase
          const { data } = supabase.auth.onAuthStateChange(async (_event, newSession) => {
            if (!isMounted) return;
            if (newSession?.user) {
              const profile = await fetchOrBuildProfile(newSession.user);
              setSession(newSession);
              setToken(newSession.access_token);
              setUser(profile);
              await secureStorage.saveToken(newSession.access_token);
              await Storage.setItem('@auth_user', JSON.stringify(profile));
            } else {
              setSession(null);
              setToken(null);
              setUser(null);
              await secureStorage.deleteToken();
              await Storage.removeItem('@auth_user');
            }
            setIsLoading(false);
          });

          authSubscription = data.subscription;
        } else {
          // Fallback mode jika .env Supabase belum dikonfigurasi
          const storedToken = await secureStorage.getToken();
          const storedUser = await Storage.getItem('@auth_user');
          if (storedToken && storedUser && isMounted) {
            setToken(storedToken);
            setUser(JSON.parse(storedUser));
          }
        }
      } catch (e) {
        console.error('[AuthContext] Gagal memuat sesi:', e);
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    initializeAuth();

    return () => {
      isMounted = false;
      authSubscription?.unsubscribe();
    };
  }, []);

  const login = async (email: string, password: string) => {
    try {
      const cleanEmail = email.trim();
      if (!cleanEmail || !password) {
        return { success: false, message: 'Email dan password wajib diisi.' };
      }

      if (isSupabaseConfigured()) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });

        if (error) {
          const msg =
            error.message === 'Invalid login credentials'
              ? 'Email atau password salah.'
              : error.message;
          return { success: false, message: msg };
        }

        if (data.session && data.user) {
          const loggedInUser = await fetchOrBuildProfile(data.user);
          setSession(data.session);
          setToken(data.session.access_token);
          setUser(loggedInUser);
          if (loggedInUser.role === 'ADMIN') {
            await cacheAdminContact(loggedInUser);
          }
          await secureStorage.saveToken(data.session.access_token);
          await Storage.setItem('@auth_user', JSON.stringify(loggedInUser));
          return { success: true, user: loggedInUser };
        }

        return { success: false, message: 'Gagal membuat sesi login.' };
      }

      // Fallback API / Mock lokal jika .env Supabase belum diisi
      const res: any = await api.post('/auth/login', { email: cleanEmail, password });
      const { user: loggedInUser, token: authToken } = res.data;

      setToken(authToken);
      setUser(loggedInUser);

      await secureStorage.saveToken(authToken);
      await Storage.setItem('@auth_user', JSON.stringify(loggedInUser));

      return { success: true, user: loggedInUser };
    } catch (error: any) {
      return { success: false, message: error.message || 'Gagal melakukan login.' };
    }
  };

  const register = async ({
    name,
    email,
    password,
    phone,
    address,
  }: {
    name: string;
    email: string;
    password: string;
    phone?: string;
    address?: string;
  }) => {
    try {
      const cleanEmail = email.trim();
      const cleanName = name.trim();
      if (!cleanName || !cleanEmail || !password) {
        return { success: false, message: 'Nama, email, dan password wajib diisi.' };
      }
      if (password.length < 6) {
        return { success: false, message: 'Password minimal 6 karakter.' };
      }

      if (isSupabaseConfigured()) {
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: {
              name: cleanName,
              phone: phone || '',
              address: address || '',
              role: 'CUSTOMER',
            },
          },
        });

        if (error) {
          return { success: false, message: error.message };
        }

        if (data.user) {
          const newUser = await fetchOrBuildProfile(data.user);
          if (data.session) {
            setSession(data.session);
            setToken(data.session.access_token);
            setUser(newUser);
            await secureStorage.saveToken(data.session.access_token);
            await Storage.setItem('@auth_user', JSON.stringify(newUser));
            return { success: true, user: newUser };
          }

          return {
            success: false,
            message:
              'Registrasi berhasil! Silakan periksa email Anda untuk verifikasi akun sebelum login.',
          };
        }

        return { success: false, message: 'Registrasi gagal. Silakan coba lagi.' };
      }

      // Fallback API / Mock lokal jika .env Supabase belum diisi
      const res: any = await api.post('/auth/register', {
        name: cleanName,
        email: cleanEmail,
        password,
        phone,
        address,
      });
      const { user: newUser, token: authToken } = res.data;

      setToken(authToken);
      setUser(newUser);

      await secureStorage.saveToken(authToken);
      await Storage.setItem('@auth_user', JSON.stringify(newUser));

      return { success: true, user: newUser };
    } catch (error: any) {
      return { success: false, message: error.message || 'Gagal melakukan registrasi.' };
    }
  };

  const logout = async () => {
    try {
      if (isSupabaseConfigured()) {
        await supabase.auth.signOut();
      } else {
        try {
          await api.post('/auth/logout');
        } catch (err) {
          // Abaikan jika server offline
        }
      }
      await secureStorage.deleteToken();
      await Storage.removeItem('@auth_user');
      setSession(null);
      setToken(null);
      setUser(null);
    } catch (e) {
      console.error('Error saat logout:', e);
    }
  };

  const updateProfile = async (formData: any) => {
    try {
      if (isSupabaseConfigured() && user) {
        const updates: Record<string, any> = {
          updated_at: new Date().toISOString(),
        };
        if (formData?.name !== undefined) updates.name = formData.name;
        if (formData?.phone !== undefined) updates.phone = formData.phone;
        if (formData?.address !== undefined) updates.address = formData.address;
        if (formData?.avatar !== undefined) updates.avatar = formData.avatar;

        const { data, error } = await supabase
          .from('profiles')
          .update(updates)
          .eq('id', user.id)
          .select()
          .single();

        if (error) throw new Error(error.message);
        if (data) {
          const updatedUser: User = { ...user, ...data };
          setUser(updatedUser);
          if (updatedUser.role === 'ADMIN') {
            await cacheAdminContact(updatedUser);
          }
          await Storage.setItem('@auth_user', JSON.stringify(updatedUser));
          return { success: true, data: updatedUser };
        }
      }

      const res: any = await api.put('/auth/profile', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (res?.data) {
        setUser(res.data);
        await Storage.setItem('@auth_user', JSON.stringify(res.data));
        return { success: true, data: res.data };
      }

      if (user && formData && typeof formData === 'object' && !(formData instanceof FormData)) {
        const mergedUser: User = {
          ...user,
          ...(formData.name !== undefined ? { name: formData.name } : {}),
          ...(formData.phone !== undefined ? { phone: formData.phone } : {}),
          ...(formData.address !== undefined ? { address: formData.address } : {}),
          ...(formData.avatar !== undefined ? { avatar: formData.avatar } : {}),
        };
        setUser(mergedUser);
        if (mergedUser.role === 'ADMIN') {
          await cacheAdminContact(mergedUser);
        }
        await Storage.setItem('@auth_user', JSON.stringify(mergedUser));
        return { success: true, data: mergedUser };
      }

      return { success: true, data: res?.data };
    } catch (error: any) {
      return { success: false, message: error.message };
    }
  };

  const isAuthenticated = !!token && !!user;
  const isAdmin = user?.role === 'ADMIN';

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        session,
        isLoading,
        isAuthenticated,
        isAdmin,
        login,
        register,
        logout,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export default AuthContext;
