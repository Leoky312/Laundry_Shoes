/*
============================================================
TABLE OF CONTENTS — CONTACT & CALL SERVICE (EXPO-LINKING + EXPO-DEVICE)
1.1 IMPORTS SECTION
1.2 TYPES & CONSTANTS SECTION
1.3 FETCH & SYNC ADMIN CONTACT FUNCTION
1.4 NATIVE PHONE CALL & WHATSAPP LINKING FUNCTIONS
============================================================
*/

// 1.1 IMPORTS SECTION
import { Alert, Platform } from 'react-native';
import * as Linking from 'expo-linking';
import * as Device from 'expo-device';
import Storage from './storage';
import supabase, { isSupabaseConfigured } from './supabase';

// 1.2 TYPES & CONSTANTS SECTION
export interface ShopAdminContact {
  name: string;
  phone: string;
  address: string;
}

const ADMIN_CONTACT_STORAGE_KEY = '@shoefresh_admin_contact';

const DEFAULT_ADMIN_CONTACT: ShopAdminContact = {
  name: 'Admin Shoes',
  phone: '081344698193',
  address: 'Workshop ShoeFresh, Lowokwaru, Malang',
};

// 1.3 FETCH & SYNC ADMIN CONTACT FUNCTION
export async function cacheAdminContact(contact: Partial<ShopAdminContact>): Promise<void> {
  try {
    const existingRaw = await Storage.getItem(ADMIN_CONTACT_STORAGE_KEY);
    const existing: ShopAdminContact = existingRaw
      ? JSON.parse(existingRaw)
      : DEFAULT_ADMIN_CONTACT;

    const updated: ShopAdminContact = {
      name: contact.name ?? existing.name,
      phone: contact.phone ?? existing.phone,
      address: contact.address ?? existing.address,
    };

    await Storage.setItem(ADMIN_CONTACT_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Abaikan error penyimpanan cache lokal
  }
}

export async function fetchAdminContact(): Promise<ShopAdminContact> {
  // 1. Coba ambil nomor telepon Admin terbaru langsung dari tabel profiles Supabase
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('name, phone, address')
        .eq('role', 'ADMIN')
        .order('updated_at', { ascending: false })
        .limit(1);

      if (!error && data && data.length > 0 && data[0].phone) {
        const liveContact: ShopAdminContact = {
          name: data[0].name || DEFAULT_ADMIN_CONTACT.name,
          phone: data[0].phone,
          address: data[0].address || DEFAULT_ADMIN_CONTACT.address,
        };
        await cacheAdminContact(liveContact);
        return liveContact;
      }
    } catch {
      // Lanjut ke cache lokal bila jaringan offline atau RLS belum dibuka
    }
  }

  // 2. Fallback ke cache kontak Admin terakhir yang tersimpan di perangkat
  try {
    const cachedRaw = await Storage.getItem(ADMIN_CONTACT_STORAGE_KEY);
    if (cachedRaw) {
      const cached = JSON.parse(cachedRaw) as ShopAdminContact;
      if (cached?.phone) {
        return cached;
      }
    }
  } catch {
    // Lanjut ke default
  }

  return DEFAULT_ADMIN_CONTACT;
}

// 1.4 NATIVE PHONE CALL & WHATSAPP LINKING FUNCTIONS
function sanitizePhone(phone: string): string {
  return phone.replace(/[^0-9+]/g, '');
}

function toWhatsappNumber(phone: string): string {
  const digits = phone.replace(/[^0-9]/g, '');
  if (digits.startsWith('0')) {
    return `62${digits.slice(1)}`;
  }
  return digits;
}

export async function makePhoneCall(rawPhone: string): Promise<void> {
  const cleanPhone = sanitizePhone(rawPhone);
  if (!cleanPhone) {
    Alert.alert('Nomor Tidak Valid', 'Nomor telepon Admin belum diatur.');
    return;
  }

  const telUrl = `tel:${cleanPhone}`;

  if (Platform.OS === 'web') {
    window.open(telUrl, '_self');
    return;
  }

  try {
    // Mengecek informasi hardware perangkat menggunakan expo-device
    const deviceLabel = Device.modelName
      ? `${Device.brand || ''} ${Device.modelName}`.trim()
      : 'perangkat ini';

    const supported = await Linking.canOpenURL(telUrl);
    if (!supported && !Device.isDevice) {
      Alert.alert(
        'Panggilan Tidak Didukung',
        `Emulator (${deviceLabel}) tidak memiliki aplikasi Telepon. Hubungi nomor: ${cleanPhone}`
      );
      return;
    }

    // Membuka Native Phone Dialer perangkat menggunakan expo-linking
    await Linking.openURL(telUrl);
  } catch {
    Alert.alert(
      'Gagal Membuka Telepon',
      `Tidak dapat membuka aplikasi telepon pada perangkat. Silakan hubungi manual ke ${cleanPhone}.`
    );
  }
}

export async function openWhatsappChat(rawPhone: string, message?: string): Promise<void> {
  const waPhone = toWhatsappNumber(rawPhone);
  if (!waPhone) {
    Alert.alert('Nomor Tidak Valid', 'Nomor WhatsApp Admin belum diatur.');
    return;
  }

  const encodedMsg = message ? `?text=${encodeURIComponent(message)}` : '';
  const waUrl = `https://wa.me/${waPhone}${encodedMsg}`;

  try {
    await Linking.openURL(waUrl);
  } catch {
    Alert.alert('Gagal Membuka WhatsApp', `Silakan hubungi WhatsApp Admin di ${rawPhone}.`);
  }
}

export async function promptContactAdmin(orderNumber?: string): Promise<void> {
  const admin = await fetchAdminContact();
  const waText = orderNumber
    ? `Halo ${admin.name} (ShoeFresh), saya ingin menanyakan pesanan #${orderNumber}.`
    : `Halo ${admin.name} (ShoeFresh), saya membutuhkan bantuan terkait layanan laundry sepatu.`;

  if (Platform.OS === 'web') {
    const useWa = window.confirm(
      `Hubungi ${admin.name}\nNomor Admin: ${admin.phone}\n\nKlik OK untuk buka WhatsApp, atau Cancel untuk panggilan telepon.`
    );
    if (useWa) {
      await openWhatsappChat(admin.phone, waText);
    } else {
      await makePhoneCall(admin.phone);
    }
    return;
  }

  Alert.alert(
    'Hubungi Admin ShoeFresh',
    `${admin.name}\nNomor: ${admin.phone}\n${admin.address}`,
    [
      { text: 'Tutup', style: 'cancel' },
      {
        text: 'Chat WhatsApp',
        onPress: () => openWhatsappChat(admin.phone, waText),
      },
      {
        text: 'Panggil Telepon',
        onPress: () => makePhoneCall(admin.phone),
      },
    ]
  );
}

