import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { Colors } from '@/constants/colors';
import { useAuth } from '@/context/AuthContext';
import {
  getReceivedNotifications,
  getStoredPushRegistration,
  PushRegistrationRecord,
  ReceivedNotificationItem,
  registerDeviceForPushNotifications,
  sendPushNotification,
} from '@/services/notifications';

interface PushNotificationStatusModalProps {
  visible: boolean;
  onClose: () => void;
}

const TARGET_SCREEN_OPTIONS = [
  {
    key: 'order-tracking',
    label: 'Detail / Lacak Pesanan',
    payload: { screen: 'order-tracking', orderId: '1', orderNumber: 'SF-20261006-001' },
  },
  {
    key: 'detail-service',
    label: 'Detail Layanan',
    payload: { screen: 'detail-service', serviceId: '1' },
  },
  {
    key: 'history',
    label: 'Riwayat Pesanan',
    payload: { screen: 'history' },
  },
];

export default function PushNotificationStatusModal({
  visible,
  onClose,
}: PushNotificationStatusModalProps) {
  const { user } = useAuth();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 768;

  const [registration, setRegistration] = useState<PushRegistrationRecord | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [isRegistering, setIsRegistering] = useState(false);

  // Task 02 & Task 03 Test Form
  const [testTitle, setTestTitle] = useState('Status Pesanan Diperbarui');
  const [testBody, setTestBody] = useState('Sepatu Anda sudah masuk tahap finishing dan siap dicek.');
  const [selectedTargetKey, setSelectedTargetKey] = useState('order-tracking');
  const [isSendingTest, setIsSendingTest] = useState(false);
  const [sendFeedback, setSendFeedback] = useState('');
  const [receivedHistory, setReceivedHistory] = useState<ReceivedNotificationItem[]>([]);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    Promise.all([getStoredPushRegistration(), getReceivedNotifications()]).then(
      ([stored, history]) => {
        if (!active) return;
        setRegistration(stored);
        setReceivedHistory(history);
        setStatusMessage('');
        setSendFeedback('');
      }
    );
    return () => {
      active = false;
    };
  }, [visible]);

  const handleRegisterDevice = async () => {
    setIsRegistering(true);
    setStatusMessage('');
    try {
      const result = await registerDeviceForPushNotifications(user?.id);
      if (result.registration) {
        setRegistration(result.registration);
      } else {
        const stored = await getStoredPushRegistration();
        setRegistration(stored);
      }
      setStatusMessage(result.message);
    } finally {
      setIsRegistering(false);
    }
  };

  const handleSendTestNotification = async () => {
    setIsSendingTest(true);
    setSendFeedback('');
    try {
      const targetOption =
        TARGET_SCREEN_OPTIONS.find((opt) => opt.key === selectedTargetKey) ||
        TARGET_SCREEN_OPTIONS[0];

      const res = await sendPushNotification({
        to: registration?.token,
        userId: user?.id,
        title: testTitle,
        body: testBody,
        data: targetOption.payload,
        triggerLocalFallback: true,
      });
      setSendFeedback(res.message);

      const history = await getReceivedNotifications();
      setReceivedHistory(history);
    } catch (err: any) {
      setSendFeedback(err?.message || 'Gagal mengirim notifikasi uji.');
    } finally {
      setIsSendingTest(false);
    }
  };

  const handleCopyToken = async () => {
    if (!registration?.token) return;
    try {
      await Clipboard.setStringAsync(registration.token);
      setStatusMessage('Expo Push Token berhasil disalin ke clipboard.');
    } catch {
      setStatusMessage('Gagal menyalin token ke clipboard.');
    }
  };

  const isRegistered = !!registration?.token;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={[styles.box, isDesktop && styles.desktopBox]}>
          <View style={styles.header}>
            <View style={{ flex: 1, paddingRight: 8 }}>
              <Text style={styles.title}>Registrasi & Uji Push Notification</Text>
              <Text style={styles.subtitle}>
                Status registrasi perangkat (Task 1), kirim notifikasi (Task 2), dan navigasi tap (Task 3)
              </Text>
            </View>
            <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
              <Text style={styles.closeBtnText}>Tutup</Text>
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            <View
              style={[
                styles.statusCard,
                isRegistered ? styles.statusCardSuccess : styles.statusCardNeutral,
              ]}
            >
              <View style={styles.statusRow}>
                <Ionicons
                  name={isRegistered ? 'checkmark-circle' : 'notifications-outline'}
                  size={22}
                  color={isRegistered ? Colors.success : Colors.warning}
                />
                <Text
                  style={[
                    styles.statusTitle,
                    { color: isRegistered ? '#166534' : '#92400E' },
                  ]}
                >
                  {isRegistered ? 'Perangkat Terdaftar' : 'Perangkat Belum Terdaftar'}
                </Text>
              </View>
              <Text style={styles.statusDesc}>
                {isRegistered
                  ? 'Perangkat telah memiliki Expo Push Token dan siap menerima notifikasi dari server.'
                  : Platform.OS === 'web'
                    ? 'Registrasi Expo Push Token hanya berjalan di perangkat Android atau iOS.'
                    : 'Tekan tombol di bawah untuk meminta izin notifikasi dan mendaftarkan perangkat.'}
              </Text>
            </View>

            <View style={styles.infoGroup}>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Platform</Text>
                <Text style={styles.infoValue}>
                  {registration?.platform || Platform.OS}
                </Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Nama Perangkat</Text>
                <Text style={styles.infoValue}>
                  {registration?.deviceName || '-'}
                </Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Izin Notifikasi</Text>
                <Text style={styles.infoValue}>
                  {registration?.permissionStatus || 'Belum diperiksa'}
                </Text>
              </View>
              <View style={[styles.infoRow, { borderBottomWidth: 0 }]}>
                <Text style={styles.infoLabel}>Sinkron Server</Text>
                <Text style={styles.infoValue}>
                  {registration?.syncedToServer ? 'Tersimpan di Server' : 'Belum tersinkron'}
                </Text>
              </View>
            </View>

            <Text style={styles.fieldLabel}>Expo Push Token</Text>
            <View style={styles.tokenBox}>
              <Text selectable style={[styles.tokenText, { flex: 1 }]}>
                {registration?.token || 'Belum ada token (jalankan di perangkat Android/iOS)'}
              </Text>
              {registration?.token ? (
                <TouchableOpacity
                  style={styles.copyTokenBtn}
                  onPress={handleCopyToken}
                  activeOpacity={0.75}
                >
                  <Ionicons name="copy-outline" size={16} color={Colors.primary} />
                  <Text style={styles.copyTokenText}>Salin</Text>
                </TouchableOpacity>
              ) : null}
            </View>

            {statusMessage ? (
              <Text style={styles.feedbackText}>{statusMessage}</Text>
            ) : null}

            <TouchableOpacity
              style={[styles.registerBtn, isRegistering && styles.btnDisabled]}
              onPress={handleRegisterDevice}
              disabled={isRegistering}
              activeOpacity={0.85}
            >
              {isRegistering ? (
                <ActivityIndicator size="small" color={Colors.white} />
              ) : (
                <>
                  <Ionicons name="refresh-outline" size={18} color={Colors.white} />
                  <Text style={styles.registerBtnText}>
                    {isRegistered ? 'Perbarui Registrasi Perangkat' : 'Daftarkan Perangkat Sekarang'}
                  </Text>
                </>
              )}
            </TouchableOpacity>

            {/* Task 02 & Task 03: Pengujian Kirim & Tap Notifikasi */}
            <View style={styles.sectionDivider} />
            <Text style={styles.sectionTitle}>Uji Kirim & Navigasi Notifikasi (Task 2 & 3)</Text>
            <Text style={styles.sectionSub}>
              Kirim notifikasi dengan payload layar tujuan, lalu ketuk notifikasi yang muncul untuk menguji deep linking.
            </Text>

            <Text style={styles.fieldLabel}>Judul Notifikasi</Text>
            <TextInput
              style={styles.textInput}
              value={testTitle}
              onChangeText={setTestTitle}
              placeholder="Masukkan judul notifikasi"
            />

            <Text style={styles.fieldLabel}>Isi Pesan</Text>
            <TextInput
              style={[styles.textInput, styles.textInputMultiline]}
              value={testBody}
              onChangeText={setTestBody}
              placeholder="Masukkan isi pesan notifikasi"
              multiline
            />

            <Text style={styles.fieldLabel}>Target Halaman Saat Notifikasi Ditekan (Task 3)</Text>
            <View style={styles.targetChipRow}>
              {TARGET_SCREEN_OPTIONS.map((opt) => {
                const isActive = opt.key === selectedTargetKey;
                return (
                  <TouchableOpacity
                    key={opt.key}
                    style={[styles.targetChip, isActive && styles.targetChipActive]}
                    onPress={() => setSelectedTargetKey(opt.key)}
                    activeOpacity={0.75}
                  >
                    <Text
                      style={[
                        styles.targetChipText,
                        isActive && styles.targetChipTextActive,
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {sendFeedback ? (
              <Text style={styles.feedbackText}>{sendFeedback}</Text>
            ) : null}

            <TouchableOpacity
              style={[styles.sendBtn, isSendingTest && styles.btnDisabled]}
              onPress={handleSendTestNotification}
              disabled={isSendingTest}
              activeOpacity={0.85}
            >
              {isSendingTest ? (
                <ActivityIndicator size="small" color={Colors.white} />
              ) : (
                <>
                  <Ionicons name="paper-plane-outline" size={18} color={Colors.white} />
                  <Text style={styles.registerBtnText}>Kirim Uji Notifikasi</Text>
                </>
              )}
            </TouchableOpacity>

            {receivedHistory.length > 0 ? (
              <View style={styles.historyContainer}>
                <Text style={styles.fieldLabel}>
                  Notifikasi Diterima Terakhir ({receivedHistory.length})
                </Text>
                {receivedHistory.slice(0, 3).map((item) => (
                  <View key={item.id} style={styles.historyItem}>
                    <Text style={styles.historyTitle}>{item.title}</Text>
                    <Text style={styles.historyBody}>{item.body}</Text>
                    {item.data?.screen ? (
                      <Text style={styles.historyMeta}>
                        Target: {String(item.data.screen)}
                      </Text>
                    ) : null}
                  </View>
                ))}
              </View>
            ) : null}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  box: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    width: '100%',
    maxHeight: '90%',
    padding: 20,
  },
  desktopBox: {
    maxWidth: 540,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    marginBottom: 14,
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.secondary,
    marginBottom: 2,
  },
  subtitle: {
    fontSize: 12,
    color: Colors.textMuted,
    lineHeight: 16,
  },
  closeBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
  },
  closeBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  statusCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    marginBottom: 14,
  },
  statusCardSuccess: {
    backgroundColor: Colors.successLight,
    borderColor: '#86EFAC',
  },
  statusCardNeutral: {
    backgroundColor: Colors.warningLight,
    borderColor: '#FDE68A',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  statusTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  statusDesc: {
    fontSize: 12,
    color: '#374151',
    lineHeight: 17,
  },
  infoGroup: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    marginBottom: 14,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  infoLabel: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
  },
  infoValue: {
    flexShrink: 1,
    textAlign: 'right',
    fontSize: 12,
    color: Colors.secondary,
    fontWeight: '700',
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 6,
  },
  tokenBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    padding: 12,
    marginBottom: 12,
  },
  copyTokenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#E2E8F0',
  },
  copyTokenText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary,
  },
  tokenText: {
    fontSize: 12,
    color: '#0F172A',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  feedbackText: {
    fontSize: 12,
    color: Colors.primaryDark,
    fontWeight: '600',
    marginBottom: 12,
  },
  registerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.primary,
    paddingVertical: 12,
    borderRadius: 12,
  },
  sendBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.secondary,
    paddingVertical: 12,
    borderRadius: 12,
  },
  btnDisabled: {
    opacity: 0.7,
  },
  registerBtnText: {
    color: Colors.white,
    fontSize: 14,
    fontWeight: '800',
  },
  sectionDivider: {
    height: 1,
    backgroundColor: '#E2E8F0',
    marginVertical: 16,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.secondary,
    marginBottom: 4,
  },
  sectionSub: {
    fontSize: 12,
    color: Colors.textMuted,
    lineHeight: 16,
    marginBottom: 12,
  },
  textInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: Colors.secondary,
    marginBottom: 10,
  },
  textInputMultiline: {
    minHeight: 62,
    textAlignVertical: 'top',
  },
  targetChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  targetChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
  },
  targetChipActive: {
    backgroundColor: Colors.primaryLight,
    borderColor: Colors.primary,
  },
  targetChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  targetChipTextActive: {
    color: Colors.primaryDark,
    fontWeight: '700',
  },
  historyContainer: {
    marginTop: 14,
  },
  historyItem: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
  },
  historyTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.secondary,
    marginBottom: 2,
  },
  historyBody: {
    fontSize: 12,
    color: '#475569',
    marginBottom: 3,
  },
  historyMeta: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.primary,
  },
});
