/*
============================================================
TABLE OF CONTENTS — LOCATION SERVICE (EXPO-LOCATION)
1.1 IMPORTS SECTION
1.2 TYPES & CONSTANTS SECTION
1.3 HELPER FUNCTIONS SECTION (HAVERSINE & ONGKIR)
1.4 MAIN DEVICE ACCESS FUNCTION (DETECT PICKUP LOCATION)
============================================================
*/

// 1.1 IMPORTS SECTION
import { Platform } from 'react-native';
import * as Location from 'expo-location';

// 1.2 TYPES & CONSTANTS SECTION
export interface PickupLocationData {
  locationObject: Location.LocationObject;
  latitude: number;
  longitude: number;
  accuracy: number | null;
  formattedAddress: string;
  distanceKm: number;
  deliveryFee: number;
}

export interface PickupLocationResult {
  granted: boolean;
  status: Location.PermissionStatus;
  data: PickupLocationData | null;
  errorMessage?: string;
}

// Titik Koordinat Outlet Utama ShoeFresh (Lowokwaru, Kota Malang)
export const SHOEFRESH_OUTLET = {
  name: 'ShoeFresh Outlet Lowokwaru, Malang',
  latitude: -7.9467,
  longitude: 112.6157,
};

// 1.3 HELPER FUNCTIONS SECTION (HAVERSINE & ONGKIR)
export function calculateDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const earthRadiusKm = 6371;

  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = earthRadiusKm * c;
  return Math.round(distance * 100) / 100;
}

export function calculateDeliveryFee(distanceKm: number): number {
  // Tarif dasar Rp 8.000 untuk <= 2 km, tambah Rp 2.000/km berikutnya (maks Rp 25.000)
  if (distanceKm <= 2) {
    return 8000;
  }
  const extraKm = Math.ceil(distanceKm - 2);
  const totalFee = 8000 + extraKm * 2000;
  return Math.min(totalFee, 25000);
}

function formatGeocodedAddress(
  place: Location.LocationGeocodedAddress,
  latitude: number,
  longitude: number
): string {
  const parts = [
    place.street
      ? `${place.street}${place.streetNumber ? ` No. ${place.streetNumber}` : ''}`
      : place.name,
    place.district,
    place.subregion || place.city,
    place.region,
  ].filter(Boolean);

  if (parts.length > 0) {
    return parts.join(', ');
  }

  return `Titik GPS (${latitude.toFixed(5)}, ${longitude.toFixed(5)})`;
}

// 1.4 MAIN DEVICE ACCESS FUNCTION (DETECT PICKUP LOCATION)
export async function detectPickupLocation(): Promise<PickupLocationResult> {
  try {
    // Step 1: Meminta foreground location permission ke Sistem Operasi
    const { status } = await Location.requestForegroundPermissionsAsync();

    // Step 2: Periksa apakah status permission adalah "granted"
    if (status !== 'granted') {
      return {
        granted: false,
        status,
        data: null,
        errorMessage:
          'Izin akses lokasi ditolak. Aktifkan izin lokasi di pengaturan perangkat untuk mendeteksi alamat penjemputan otomatis.',
      };
    }

    // Step 3: Mengambil posisi koordinat perangkat saat ini (LocationObject)
    const currentLocation = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });

    const { latitude, longitude, accuracy } = currentLocation.coords;

    // Step 4: Konversi koordinat menjadi teks alamat (Reverse Geocoding)
    let formattedAddress = `Titik Penjemputan GPS (${latitude.toFixed(5)}, ${longitude.toFixed(5)})`;

    if (Platform.OS !== 'web') {
      try {
        const geocodeList = await Location.reverseGeocodeAsync({
          latitude,
          longitude,
        });
        if (geocodeList && geocodeList.length > 0) {
          formattedAddress = formatGeocodedAddress(geocodeList[0], latitude, longitude);
        }
      } catch {
        // Gunakan fallback koordinat jika layanan geocoder OS sedang tidak merespons
      }
    }

    // Step 5: Hitung jarak ke Outlet ShoeFresh & estimasi ongkir penjemputan
    const distanceKm = calculateDistanceKm(
      latitude,
      longitude,
      SHOEFRESH_OUTLET.latitude,
      SHOEFRESH_OUTLET.longitude
    );
    const deliveryFee = calculateDeliveryFee(distanceKm);

    return {
      granted: true,
      status,
      data: {
        locationObject: currentLocation,
        latitude,
        longitude,
        accuracy: accuracy ?? null,
        formattedAddress,
        distanceKm,
        deliveryFee,
      },
    };
  } catch (error: any) {
    return {
      granted: false,
      status: Location.PermissionStatus.UNDETERMINED,
      data: null,
      errorMessage:
        error?.message || 'Gagal mengambil lokasi perangkat. Pastikan GPS perangkat Anda aktif.',
    };
  }
}

