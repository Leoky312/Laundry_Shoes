import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import api from '../services/api';
import { detectPickupLocation, SHOEFRESH_OUTLET } from '../services/locationService';
import { checkBiometricCapability, verifyWithBiometrics } from '../services/biometricService';

const BookingScreen = ({ navigation }) => {
  const { user } = useAuth();
  const { cart, getSubtotal, clearCart } = useCart();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 768;

  const [address, setAddress] = useState(
    user?.address || 'Jl. Melati No. 12, Kec. Lowokwaru, Malang, Jawa Timur'
  );
  const [isEditingAddress, setIsEditingAddress] = useState(false);
  const [pickupLocation, setPickupLocation] = useState(null);
  const [locLoading, setLocLoading] = useState(false);
  const [deliveryFee, setDeliveryFee] = useState(10000);

  const [biometricCap, setBiometricCap] = useState(null);
  const [shoeBrand, setShoeBrand] = useState('Nike Air Jordan 1');
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('DANA'); // 'DANA' | 'TRANSFER_BANK' | 'COD'
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let mounted = true;
    checkBiometricCapability().then((cap) => {
      if (mounted) setBiometricCap(cap);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const subtotal = getSubtotal();
  const grandTotal = subtotal + deliveryFee;

  const showMessage = (title, message) => {
    if (Platform.OS === 'web') {
      window.alert(`${title}: ${message}`);
    } else {
      Alert.alert(title, message);
    }
  };

  const handleDetectLocation = async () => {
    setLocLoading(true);
    const result = await detectPickupLocation();
    setLocLoading(false);

    if (!result.granted || !result.data) {
      showMessage('Akses Lokasi Gagal', result.errorMessage || 'Izin lokasi tidak diberikan.');
      return;
    }

    setPickupLocation(result.data);
    setAddress(result.data.formattedAddress);
    setDeliveryFee(result.data.deliveryFee);
    setIsEditingAddress(false);
  };

  const formatRupiah = (val) => {
    return 'Rp ' + parseInt(val || 0).toLocaleString('id-ID');
  };

  const submitOrderRequest = async () => {
    try {
      setLoading(true);

      const gpsNote = pickupLocation
        ? ` [GPS: ${pickupLocation.latitude.toFixed(5)}, ${pickupLocation.longitude.toFixed(5)} | Jarak: ${pickupLocation.distanceKm} km]`
        : '';
      const combinedNotes = `${notes}${gpsNote}`.trim();

      const items = cart.map((c) => ({
        serviceId: c.service.id,
        shoeBrand: shoeBrand || 'Sneakers',
        shoeColor: 'Bebas',
        shoeSize: '42',
        notes: combinedNotes,
        quantity: c.quantity,
      }));

      const formData = new FormData();
      formData.append('items', JSON.stringify(items));
      formData.append('paymentMethod', paymentMethod);
      formData.append('notes', combinedNotes);
      formData.append('pickupDate', new Date(Date.now() + 86400000).toISOString());

      const res = await api.post('/orders', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      if (res.data) {
        clearCart();
        navigation.navigate('MainTabs', { screen: 'HistoryTab' });
      }
    } catch (error) {
      const errMsg = error.response?.data?.message || error.message;
      showMessage('Gagal Membuat Pesanan', errMsg);
    } finally {
      setLoading(false);
    }
  };

  const handleBooking = async () => {
    if (cart.length === 0) {
      showMessage('Gagal', 'Keranjang kosong!');
      return;
    }

    // Verifikasi Biometrik (expo-local-authentication) sebelum memproses pesanan
    const bioResult = await verifyWithBiometrics(
      `Konfirmasi pesanan ShoeFresh (${formatRupiah(grandTotal)})`
    );

    if (bioResult.available) {
      if (!bioResult.verified) {
        showMessage('Verifikasi Dibatalkan', bioResult.message);
        return;
      }
      await submitOrderRequest();
      return;
    }

    // Fallback konfirmasi jika perangkat tidak mendukung / belum mendaftarkan biometrik
    if (Platform.OS === 'web') {
      const confirmed = window.confirm(
        `Konfirmasi pesanan sebesar ${formatRupiah(grandTotal)} menggunakan metode ${paymentMethod}?`
      );
      if (confirmed) {
        await submitOrderRequest();
      }
    } else {
      Alert.alert(
        'Konfirmasi Pesanan',
        `${bioResult.message}\n\nLanjutkan pemesanan sebesar ${formatRupiah(grandTotal)}?`,
        [
          { text: 'Batal', style: 'cancel' },
          { text: 'Ya, Pesan', onPress: submitOrderRequest },
        ]
      );
    }
  };

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[styles.scrollContent, isDesktop && styles.desktopScrollContent]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.mainContainer, isDesktop && styles.desktopContainer]}>
          {/* Top Header */}
          <View style={styles.topHeader}>
            <TouchableOpacity
              style={styles.backBtn}
              onPress={() => navigation.goBack()}
              activeOpacity={0.8}
            >
              <Ionicons name="arrow-back" size={22} color="#132A1B" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Checkout</Text>
            <View style={{ width: 40 }} />
          </View>

          {/* Section 1: Alamat Pengiriman & GPS Device Access */}
          <Text style={styles.sectionTitle}>Alamat Pengiriman</Text>
          <View style={styles.addressCard}>
            <View style={styles.addressTopRow}>
              <View style={styles.addressIconBox}>
                <Ionicons name="location" size={22} color="#236B38" />
              </View>
              <View style={{ flex: 1 }}>
                <View style={styles.addressNameRow}>
                  <Text style={styles.addressName}>{user?.name || 'Fatir'}</Text>
                  <TouchableOpacity
                    onPress={() => setIsEditingAddress((prev) => !prev)}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.ubahLink}>
                      {isEditingAddress ? 'Simpan' : 'Ubah'}
                    </Text>
                  </TouchableOpacity>
                </View>

                {isEditingAddress ? (
                  <TextInput
                    value={address}
                    onChangeText={setAddress}
                    placeholder="Masukkan alamat lengkap penjemputan sepatu"
                    placeholderTextColor="#9CA3AF"
                    multiline
                    style={styles.addressEditInput}
                  />
                ) : (
                  <Text style={styles.addressText}>{address}</Text>
                )}
              </View>
            </View>

            {/* Tombol Ambil Lokasi GPS (expo-location) */}
            <TouchableOpacity
              style={styles.gpsBtn}
              onPress={handleDetectLocation}
              disabled={locLoading}
              activeOpacity={0.8}
            >
              {locLoading ? (
                <ActivityIndicator size="small" color="#236B38" />
              ) : (
                <>
                  <Ionicons name="navigate-circle-outline" size={18} color="#236B38" />
                  <Text style={styles.gpsBtnText}>
                    {pickupLocation ? 'Perbarui Titik Lokasi GPS' : 'Gunakan Lokasi Saat Ini (GPS)'}
                  </Text>
                </>
              )}
            </TouchableOpacity>

            {/* Conditional Rendering: Hanya dirender ketika state pickupLocation tidak null */}
            {pickupLocation && (
              <View style={styles.gpsResultBox}>
                <View style={styles.gpsBadgeHeader}>
                  <Ionicons name="checkmark-circle" size={15} color="#16A34A" />
                  <Text style={styles.gpsBadgeTitle}>Titik Penjemputan GPS Terdeteksi</Text>
                </View>
                <View style={styles.gpsCoordGrid}>
                  <View style={styles.gpsCoordItem}>
                    <Text style={styles.gpsCoordLabel}>Latitude</Text>
                    <Text style={styles.gpsCoordValue}>{pickupLocation.latitude.toFixed(6)}</Text>
                  </View>
                  <View style={styles.gpsCoordItem}>
                    <Text style={styles.gpsCoordLabel}>Longitude</Text>
                    <Text style={styles.gpsCoordValue}>{pickupLocation.longitude.toFixed(6)}</Text>
                  </View>
                  <View style={styles.gpsCoordItem}>
                    <Text style={styles.gpsCoordLabel}>Akurasi</Text>
                    <Text style={styles.gpsCoordValue}>
                      {pickupLocation.accuracy !== null
                        ? `±${Math.round(pickupLocation.accuracy)} m`
                        : 'Tersedia'}
                    </Text>
                  </View>
                  <View style={styles.gpsCoordItem}>
                    <Text style={styles.gpsCoordLabel}>Jarak ke Outlet</Text>
                    <Text style={styles.gpsCoordValue}>{pickupLocation.distanceKm} km</Text>
                  </View>
                </View>
                <Text style={styles.gpsOutletHint}>
                  Dihitung dari {SHOEFRESH_OUTLET.name}
                </Text>
              </View>
            )}
          </View>

          {/* Section 2: Pilih Metode Pembayaran */}
          <Text style={styles.sectionTitle}>Pilih Metode Pembayaran</Text>
          <View style={styles.paymentMethodsCard}>
            {/* DANA */}
            <TouchableOpacity
              style={[styles.paymentRow, paymentMethod === 'DANA' && styles.paymentRowActive]}
              onPress={() => setPaymentMethod('DANA')}
              activeOpacity={0.8}
            >
              <View style={styles.paymentLeft}>
                <View style={[styles.paymentIconBox, { backgroundColor: '#E0F2FE' }]}>
                  <Ionicons name="wallet-outline" size={20} color="#0284C7" />
                </View>
                <Text style={styles.paymentLabel}>DANA</Text>
              </View>
              <View style={[styles.radioCircle, paymentMethod === 'DANA' && styles.radioActive]}>
                {paymentMethod === 'DANA' && <View style={styles.radioDot} />}
              </View>
            </TouchableOpacity>

            {/* Transfer Bank */}
            <TouchableOpacity
              style={[styles.paymentRow, paymentMethod === 'TRANSFER_BANK' && styles.paymentRowActive]}
              onPress={() => setPaymentMethod('TRANSFER_BANK')}
              activeOpacity={0.8}
            >
              <View style={styles.paymentLeft}>
                <View style={[styles.paymentIconBox, { backgroundColor: '#F3F4F6' }]}>
                  <Ionicons name="business-outline" size={20} color="#374151" />
                </View>
                <Text style={styles.paymentLabel}>Transfer Bank</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#9CA3AF" />
            </TouchableOpacity>

            {/* COD */}
            <TouchableOpacity
              style={[styles.paymentRow, paymentMethod === 'COD' && styles.paymentRowActive]}
              onPress={() => setPaymentMethod('COD')}
              activeOpacity={0.8}
            >
              <View style={styles.paymentLeft}>
                <View style={[styles.paymentIconBox, { backgroundColor: '#FEF3C7' }]}>
                  <Ionicons name="cash-outline" size={20} color="#D97706" />
                </View>
                <Text style={styles.paymentLabel}>COD (Bayar di Tempat)</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#9CA3AF" />
            </TouchableOpacity>
          </View>

          {/* Section 3: Catatan (Opsional) */}
          <Text style={styles.sectionTitle}>Catatan (Opsional)</Text>
          <View style={styles.notesCard}>
            <TextInput
              placeholder="Contoh: Sepatu warna putih, tolong hati-hati"
              placeholderTextColor="#9CA3AF"
              value={notes}
              onChangeText={setNotes}
              multiline
              numberOfLines={3}
              style={styles.notesInput}
            />
          </View>

          {/* Section 4: Ringkasan Biaya */}
          <View style={styles.summaryCard}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Subtotal</Text>
              <Text style={styles.summaryVal}>{formatRupiah(subtotal)}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>
                Ongkir {pickupLocation ? `(${pickupLocation.distanceKm} km)` : '(Estimasi)'}
              </Text>
              <Text style={styles.summaryVal}>{formatRupiah(deliveryFee)}</Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryRow}>
              <Text style={styles.totalLabel}>Total</Text>
              <Text style={styles.totalVal}>{formatRupiah(grandTotal)}</Text>
            </View>
          </View>

          {/* Info Keamanan Biometrik (expo-local-authentication) */}
          {biometricCap && (
            <View style={styles.biometricInfoBanner}>
              <Ionicons
                name={
                  biometricCap.hasHardware && biometricCap.isEnrolled
                    ? 'finger-print'
                    : 'shield-checkmark-outline'
                }
                size={18}
                color="#236B38"
              />
              <Text style={styles.biometricInfoText}>
                {biometricCap.hasHardware && biometricCap.isEnrolled
                  ? `Otorisasi ${biometricCap.biometricLabel} aktif untuk konfirmasi pesanan`
                  : 'Mode konfirmasi standar aktif (sensor biometrik tidak terdaftar)'}
              </Text>
            </View>
          )}

          {/* Action Button */}
          <View style={styles.buttonWrapper}>
            <TouchableOpacity
              style={styles.submitBtn}
              onPress={handleBooking}
              disabled={loading}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <View style={styles.submitBtnInner}>
                  {biometricCap?.hasHardware && biometricCap?.isEnrolled && (
                    <Ionicons name="finger-print" size={18} color="#FFFFFF" />
                  )}
                  <Text style={styles.submitBtnText}>Pesan Sekarang</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scrollContent: {
    paddingBottom: 40,
  },
  desktopScrollContent: {
    paddingVertical: 30,
  },
  mainContainer: {
    width: '100%',
    paddingHorizontal: 20,
  },
  desktopContainer: {
    maxWidth: 760,
    alignSelf: 'center',
    paddingHorizontal: 30,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingBottom: 30,
    marginTop: 10,
  },
  topHeader: {
    paddingTop: Platform.OS === 'web' ? 14 : 50,
    paddingBottom: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#132A1B',
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#132A1B',
    marginBottom: 10,
    marginTop: 18,
  },
  addressCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    padding: 16,
    gap: 12,
  },
  addressTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  addressIconBox: {
    marginTop: 2,
  },
  addressNameRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  addressName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#132A1B',
  },
  ubahLink: {
    fontSize: 13,
    fontWeight: '700',
    color: '#236B38',
  },
  addressText: {
    fontSize: 13,
    color: '#6B7280',
    lineHeight: 18,
  },
  addressEditInput: {
    fontSize: 13,
    color: '#1F2937',
    borderWidth: 1,
    borderColor: '#C3E6CB',
    backgroundColor: '#F8FAF9',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    minHeight: 54,
    textAlignVertical: 'top',
  },
  gpsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#EAF5EC',
    borderWidth: 1,
    borderColor: '#C3E6CB',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  gpsBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#236B38',
  },
  gpsResultBox: {
    backgroundColor: '#F8FAF9',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#D8F3DC',
    padding: 12,
    gap: 8,
  },
  gpsBadgeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  gpsBadgeTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#132A1B',
  },
  gpsCoordGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  gpsCoordItem: {
    minWidth: '46%',
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  gpsCoordLabel: {
    fontSize: 10,
    color: '#6B7280',
    fontWeight: '600',
  },
  gpsCoordValue: {
    fontSize: 12,
    color: '#132A1B',
    fontWeight: '800',
    marginTop: 1,
  },
  gpsOutletHint: {
    fontSize: 11,
    color: '#52705B',
    fontStyle: 'italic',
  },
  paymentMethodsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    overflow: 'hidden',
  },
  paymentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  paymentRowActive: {
    backgroundColor: '#F8FAF9',
  },
  paymentLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  paymentIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  paymentLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1F2937',
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#D1D5DB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioActive: {
    borderColor: '#236B38',
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#236B38',
  },
  notesCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    padding: 14,
  },
  notesInput: {
    fontSize: 13,
    color: '#1F2937',
    minHeight: 60,
    textAlignVertical: 'top',
  },
  summaryCard: {
    backgroundColor: '#F9FAFB',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    padding: 16,
    marginTop: 20,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 4,
  },
  summaryLabel: {
    fontSize: 13,
    color: '#6B7280',
  },
  summaryVal: {
    fontSize: 13,
    fontWeight: '600',
    color: '#374151',
  },
  summaryDivider: {
    height: 1,
    backgroundColor: '#E5E7EB',
    marginVertical: 10,
  },
  totalLabel: {
    fontSize: 15,
    fontWeight: '800',
    color: '#132A1B',
  },
  totalVal: {
    fontSize: 16,
    fontWeight: '800',
    color: '#236B38',
  },
  biometricInfoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#EAF5EC',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginTop: 14,
    borderWidth: 1,
    borderColor: '#C3E6CB',
  },
  biometricInfoText: {
    flex: 1,
    fontSize: 12,
    color: '#132A1B',
    fontWeight: '600',
  },
  buttonWrapper: {
    marginTop: 16,
  },
  submitBtn: {
    backgroundColor: '#236B38',
    borderRadius: 28,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtnInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  submitBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});

export default BookingScreen;
