/*
============================================================
TABLE OF CONTENTS — BIOMETRIC SERVICE (EXPO-LOCAL-AUTHENTICATION)
1.1 IMPORTS SECTION
1.2 TYPES SECTION
1.3 HARDWARE & ENROLLMENT CHECK FUNCTION
1.4 BIOMETRIC AUTHENTICATION EXECUTION FUNCTION
============================================================
*/

// 1.1 IMPORTS SECTION
import { Platform } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';

// 1.2 TYPES SECTION
export interface BiometricCapability {
  isSupportedPlatform: boolean;
  hasHardware: boolean;
  isEnrolled: boolean;
  securityLevel: LocalAuthentication.SecurityLevel;
  supportedTypes: LocalAuthentication.AuthenticationType[];
  biometricLabel: string;
}

export interface BiometricVerifyResult {
  verified: boolean;
  available: boolean;
  fallbackRequired: boolean;
  biometricLabel: string;
  errorCode?: string;
  message: string;
}

// 1.3 HARDWARE & ENROLLMENT CHECK FUNCTION
export async function checkBiometricCapability(): Promise<BiometricCapability> {
  if (Platform.OS === 'web') {
    return {
      isSupportedPlatform: false,
      hasHardware: false,
      isEnrolled: false,
      securityLevel: LocalAuthentication.SecurityLevel.NONE,
      supportedTypes: [],
      biometricLabel: 'Tidak Tersedia di Web',
    };
  }

  try {
    const hasHardware = await LocalAuthentication.hasHardwareAsync();
    const isEnrolled = await LocalAuthentication.isEnrolledAsync();
    const securityLevel = await LocalAuthentication.getEnrolledLevelAsync();
    const supportedTypes = await LocalAuthentication.supportedAuthenticationTypesAsync();

    const labels: string[] = [];
    if (supportedTypes.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) {
      labels.push('Sidik Jari');
    }
    if (supportedTypes.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) {
      labels.push('Face ID');
    }
    if (supportedTypes.includes(LocalAuthentication.AuthenticationType.IRIS)) {
      labels.push('Pemindai Iris');
    }

    return {
      isSupportedPlatform: true,
      hasHardware,
      isEnrolled,
      securityLevel,
      supportedTypes,
      biometricLabel: labels.length > 0 ? labels.join(' / ') : 'Biometrik / PIN Perangkat',
    };
  } catch {
    return {
      isSupportedPlatform: false,
      hasHardware: false,
      isEnrolled: false,
      securityLevel: LocalAuthentication.SecurityLevel.NONE,
      supportedTypes: [],
      biometricLabel: 'Biometrik Tidak Terdeteksi',
    };
  }
}

// 1.4 BIOMETRIC AUTHENTICATION EXECUTION FUNCTION
export async function verifyWithBiometrics(
  promptMessage = 'Verifikasi identitas Anda untuk melanjutkan'
): Promise<BiometricVerifyResult> {
  const capability = await checkBiometricCapability();

  // Jika dijalankan di Web atau perangkat tidak memiliki sensor / belum mendaftarkan biometrik
  if (!capability.isSupportedPlatform || !capability.hasHardware || !capability.isEnrolled) {
    return {
      verified: false,
      available: false,
      fallbackRequired: true,
      biometricLabel: capability.biometricLabel,
      message: !capability.hasHardware
        ? 'Perangkat ini tidak memiliki sensor biometrik.'
        : 'Belum ada data sidik jari atau Face ID yang terdaftar pada perangkat ini.',
    };
  }

  try {
    const authResult: LocalAuthentication.LocalAuthenticationResult =
      await LocalAuthentication.authenticateAsync({
        promptMessage,
        cancelLabel: 'Batal',
        fallbackLabel: 'Gunakan PIN / Pola Perangkat',
        disableDeviceFallback: false,
      });

    if (authResult.success) {
      return {
        verified: true,
        available: true,
        fallbackRequired: false,
        biometricLabel: capability.biometricLabel,
        message: `Verifikasi ${capability.biometricLabel} berhasil.`,
      };
    }

    // Pemetaan pesan error dari union type LocalAuthenticationResult
    const errCode = 'error' in authResult && authResult.error ? authResult.error : 'unknown';
    let userMessage = 'Verifikasi biometrik gagal dilakukan.';

    if (errCode === 'user_cancel' || errCode === 'system_cancel' || errCode === 'app_cancel') {
      userMessage = 'Verifikasi biometrik dibatalkan oleh pengguna.';
    } else if (errCode === 'lockout') {
      userMessage = 'Terlalu banyak percobaan gagal. Sensor biometrik dikunci sementara.';
    } else if (errCode === 'not_enrolled') {
      userMessage = 'Sidik jari atau Face ID belum didaftarkan di pengaturan perangkat.';
    }

    return {
      verified: false,
      available: true,
      fallbackRequired: false,
      biometricLabel: capability.biometricLabel,
      errorCode: errCode,
      message: userMessage,
    };
  } catch (error: any) {
    return {
      verified: false,
      available: false,
      fallbackRequired: true,
      biometricLabel: capability.biometricLabel,
      errorCode: 'exception',
      message: error?.message || 'Terjadi kesalahan saat memanggil sensor biometrik.',
    };
  }
}

