import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Platform,
  Alert,
  Modal,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../context/AuthContext';
import { getImageUrl } from '../services/api';
import { detectPickupLocation } from '../services/locationService';

const AdminProfileScreen = ({ navigation }) => {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 768;
  const { user, logout, updateProfile } = useAuth();
  const [updatingAvatar, setUpdatingAvatar] = useState(false);

  // State Modal Edit Profil Admin
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [detectingGps, setDetectingGps] = useState(false);

  const showNotice = (title, message) => {
    if (Platform.OS === 'web') {
      window.alert(`${title}: ${message}`);
    } else {
      Alert.alert(title, message);
    }
  };

  const openEditProfileModal = () => {
    setEditName(user?.name || '');
    setEditPhone(user?.phone || '');
    setEditAddress(user?.address || '');
    setEditModalVisible(true);
  };

  const handleDetectWorkshopGps = async () => {
    setDetectingGps(true);
    const locRes = await detectPickupLocation();
    setDetectingGps(false);

    if (!locRes.granted || !locRes.data) {
      showNotice('Akses Lokasi Gagal', locRes.errorMessage || 'Izin lokasi tidak diberikan.');
      return;
    }

    setEditAddress(locRes.data.formattedAddress);
  };

  const handleSaveProfile = async () => {
    const trimmedName = editName.trim();
    if (!trimmedName) {
      showNotice('Validasi Gagal', 'Nama Administrator tidak boleh kosong.');
      return;
    }

    setSavingProfile(true);
    const res = await updateProfile({
      name: trimmedName,
      phone: editPhone.trim(),
      address: editAddress.trim(),
    });
    setSavingProfile(false);

    if (res.success) {
      setEditModalVisible(false);
      showNotice('Sukses', 'Profil Administrator berhasil diperbarui!');
    } else {
      showNotice('Gagal', res.message || 'Gagal menyimpan perubahan profil.');
    }
  };

  const handleChooseAvatar = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.5,
        base64: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setUpdatingAvatar(true);
        const asset = result.assets[0];
        const avatarValue = asset.base64
          ? `data:${asset.mimeType || 'image/jpeg'};base64,${asset.base64}`
          : asset.uri;

        const res = await updateProfile({ avatar: avatarValue });
        if (res.success) {
          showNotice('Sukses', 'Foto profil Admin berhasil diperbarui!');
        } else {
          showNotice('Gagal', res.message || 'Gagal mengubah foto profil.');
        }
      }
    } catch (err) {
      showNotice('Error', err.message || 'Terjadi kesalahan saat memilih foto.');
    } finally {
      setUpdatingAvatar(false);
    }
  };

  const handleLogout = () => {
    const performLogout = async () => {
      await logout();
      if (navigation?.replace) {
        navigation.replace('Login');
      } else {
        navigation?.navigate?.('Login');
      }
    };

    if (Platform.OS === 'web') {
      if (window.confirm('Apakah Anda yakin ingin keluar dari akun Admin?')) {
        performLogout();
      }
    } else {
      Alert.alert('Konfirmasi Keluar', 'Apakah Anda yakin ingin keluar dari akun Admin?', [
        { text: 'Batal', style: 'cancel' },
        { text: 'Keluar', style: 'destructive', onPress: performLogout },
      ]);
    }
  };

  const adminMenuItems = [
    {
      icon: 'receipt-outline',
      title: 'Kelola Seluruh Pesanan',
      subtitle: 'Pantau status antrian, proses pengerjaan & foto hasil',
      onPress: () => navigation.navigate('Orders'),
      badge: 'Order',
    },
    {
      icon: 'sparkles-outline',
      title: 'Katalog & Tarif Layanan',
      subtitle: 'Atur paket deep clean, fast clean, unyellowing',
      onPress: () => navigation.navigate('Services'),
      badge: 'Layanan',
    },
    {
      icon: 'bar-chart-outline',
      title: 'Laporan Keuangan & Omset',
      subtitle: 'Analisis transaksi masuk dan pendapatan bersih',
      onPress: () => navigation.navigate('Reports'),
      badge: 'Keuangan',
    },
  ];

  return (
    <View style={styles.screen}>
      {/* Fixed Top Header agar konten tidak menabrak status bar saat di-scroll */}
      <View style={styles.topHeaderBar}>
        <View style={[styles.topHeaderInner, isDesktop && styles.desktopHeaderInner]}>
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => navigation.navigate('Dashboard')}
            activeOpacity={0.8}
          >
            <Ionicons name="arrow-back" size={20} color="#132A1B" />
          </TouchableOpacity>
          <View style={styles.headerCenterBox}>
            <Text style={styles.headerTitle}>Profil Administrator</Text>
            <Text style={styles.headerSubtitle}>Pengelolaan Operasional ShoeFresh</Text>
          </View>
          <View style={{ width: 38 }} />
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[styles.scrollContent, isDesktop && styles.desktopScrollContent]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.mainContainer, isDesktop && styles.desktopContainer]}>
          {/* Admin Identity Card */}
          <View style={styles.adminCard}>
            <TouchableOpacity
              style={styles.avatarContainer}
              onPress={handleChooseAvatar}
              activeOpacity={0.85}
              disabled={updatingAvatar}
            >
              <Image
                source={{
                  uri:
                    getImageUrl(user?.avatar) ||
                    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300&h=300&fit=crop',
                }}
                style={styles.avatarImg}
              />
              <View style={styles.cameraBadge}>
                <Ionicons name="camera" size={13} color="#FFFFFF" />
              </View>
            </TouchableOpacity>

            <View style={styles.adminBadgeRow}>
              <View style={styles.adminBadge}>
                <Ionicons name="shield-checkmark" size={13} color="#236B38" />
                <Text style={styles.adminBadgeText}>ADMINISTRATOR</Text>
              </View>
              <View style={styles.activeDotRow}>
                <View style={styles.activeDot} />
                <Text style={styles.activeText}>Online</Text>
              </View>
            </View>

            <Text style={styles.adminName}>{user?.name || 'Admin ShoeFresh'}</Text>
            <Text style={styles.adminEmail}>{user?.email || 'admin@laundryshoes.com'}</Text>
            <Text style={styles.adminPhone}>{user?.phone || '0812 3456 7890'}</Text>

            <TouchableOpacity
              style={styles.editProfilePillBtn}
              onPress={openEditProfileModal}
              activeOpacity={0.8}
            >
              <Ionicons name="create-outline" size={15} color="#236B38" />
              <Text style={styles.editProfilePillText}>Edit Profil</Text>
            </TouchableOpacity>
          </View>

          {/* Info Banner Workshop */}
          <View style={styles.workshopBanner}>
            <View style={styles.workshopIconCircle}>
              <Ionicons name="storefront" size={20} color="#236B38" />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.workshopBannerTitle}>Workshop ShoeFresh Pusat</Text>
              <Text style={styles.workshopBannerDesc}>
                {user?.address || 'Jl. Jend. Sudirman No. 88, Lowokwaru, Kota Malang'}
              </Text>
            </View>
          </View>

          {/* Menu Sections */}
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionHeaderTitle}>Menu Pengelolaan Toko</Text>
          </View>

          <View style={styles.menuContainer}>
            {adminMenuItems.map((item, idx) => (
              <TouchableOpacity
                key={idx}
                style={styles.menuRow}
                onPress={item.onPress}
                activeOpacity={0.7}
              >
                <View style={styles.menuLeft}>
                  <View style={styles.menuIconBox}>
                    <Ionicons name={item.icon} size={20} color="#236B38" />
                  </View>
                  <View style={styles.menuTextCol}>
                    <Text style={styles.menuTitle}>{item.title}</Text>
                    <Text style={styles.menuSubtitle}>{item.subtitle}</Text>
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={18} color="#9CA3AF" />
              </TouchableOpacity>
            ))}

            {/* Logout Row */}
            <TouchableOpacity
              style={[styles.menuRow, styles.logoutRow]}
              onPress={handleLogout}
              activeOpacity={0.7}
            >
              <View style={styles.menuLeft}>
                <View style={[styles.menuIconBox, { backgroundColor: '#FEE2E2' }]}>
                  <Ionicons name="log-out-outline" size={20} color="#DC2626" />
                </View>
                <View style={styles.menuTextCol}>
                  <Text style={styles.logoutTitle}>Keluar dari Akun Admin</Text>
                  <Text style={styles.logoutSubtitle}>Akhiri sesi dan kembali ke halaman masuk</Text>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#DC2626" />
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

      {/* Modal Edit Profil Administrator */}
      <Modal
        visible={editModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setEditModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalOverlay}
        >
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Edit Profil Administrator</Text>
              <TouchableOpacity
                onPress={() => setEditModalVisible(false)}
                style={styles.modalCloseBtn}
              >
                <Ionicons name="close" size={20} color="#6B7280" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.inputLabel}>Email Akun (Tidak dapat diubah)</Text>
              <View style={[styles.textInput, styles.disabledInput]}>
                <Text style={styles.disabledInputText}>{user?.email || 'admin@laundryshoes.com'}</Text>
              </View>

              <Text style={styles.inputLabel}>Nama Lengkap Admin</Text>
              <TextInput
                style={styles.textInput}
                value={editName}
                onChangeText={setEditName}
                placeholder="Masukkan nama admin"
                placeholderTextColor="#9CA3AF"
              />

              <Text style={styles.inputLabel}>Nomor Telepon / WhatsApp</Text>
              <TextInput
                style={styles.textInput}
                value={editPhone}
                onChangeText={setEditPhone}
                placeholder="Contoh: 081234567890"
                placeholderTextColor="#9CA3AF"
                keyboardType="phone-pad"
              />

              <View style={styles.addressLabelRow}>
                <Text style={styles.inputLabel}>Alamat Workshop</Text>
                <TouchableOpacity
                  style={styles.gpsInlineBtn}
                  onPress={handleDetectWorkshopGps}
                  disabled={detectingGps}
                  activeOpacity={0.8}
                >
                  {detectingGps ? (
                    <ActivityIndicator size="small" color="#236B38" />
                  ) : (
                    <>
                      <Ionicons name="navigate-circle-outline" size={14} color="#236B38" />
                      <Text style={styles.gpsInlineText}>Ambil GPS</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
              <TextInput
                style={[styles.textInput, styles.multilineInput]}
                value={editAddress}
                onChangeText={setEditAddress}
                placeholder="Masukkan alamat lengkap workshop"
                placeholderTextColor="#9CA3AF"
                multiline
                numberOfLines={3}
              />

              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={styles.cancelModalBtn}
                  onPress={() => setEditModalVisible(false)}
                  disabled={savingProfile}
                >
                  <Text style={styles.cancelModalText}>Batal</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.saveModalBtn}
                  onPress={handleSaveProfile}
                  disabled={savingProfile}
                  activeOpacity={0.85}
                >
                  {savingProfile ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.saveModalText}>Simpan</Text>
                  )}
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
};

export default AdminProfileScreen;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F8FAF8',
  },
  scrollContent: {
    paddingTop: 14,
    paddingBottom: 40,
  },
  desktopScrollContent: {
    paddingVertical: 24,
  },
  mainContainer: {
    width: '100%',
    paddingHorizontal: 20,
  },
  desktopContainer: {
    maxWidth: 720,
    alignSelf: 'center',
    paddingHorizontal: 30,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingTop: 14,
    paddingBottom: 30,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3,
  },
  topHeaderBar: {
    backgroundColor: '#FFFFFF',
    paddingTop: Platform.OS === 'web' ? 14 : 48,
    paddingBottom: 14,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#EBEBEB',
  },
  topHeaderInner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
  },
  desktopHeaderInner: {
    maxWidth: 720,
    alignSelf: 'center',
  },
  headerCenterBox: {
    alignItems: 'center',
    flex: 1,
    paddingHorizontal: 8,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F8FAF8',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#132A1B',
  },
  headerSubtitle: {
    fontSize: 11,
    color: '#6B7280',
    marginTop: 1,
  },
  headerLogoutBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FECACA',
    justifyContent: 'center',
    alignItems: 'center',
  },
  adminCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 22,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  avatarContainer: {
    position: 'relative',
    marginBottom: 12,
  },
  avatarImg: {
    width: 90,
    height: 90,
    borderRadius: 45,
    borderWidth: 3,
    borderColor: '#236B38',
  },
  cameraBadge: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    backgroundColor: '#236B38',
    width: 26,
    height: 26,
    borderRadius: 13,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  adminBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  adminBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#EAF5EC',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  adminBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#236B38',
    letterSpacing: 0.5,
  },
  activeDotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  activeDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#10B981',
  },
  activeText: {
    fontSize: 11,
    color: '#10B981',
    fontWeight: '600',
  },
  adminName: {
    fontSize: 19,
    fontWeight: '800',
    color: '#132A1B',
    marginTop: 2,
  },
  adminEmail: {
    fontSize: 13,
    color: '#6B7280',
    marginTop: 2,
  },
  adminPhone: {
    fontSize: 12,
    color: '#9CA3AF',
    marginTop: 2,
    fontWeight: '500',
  },
  editProfilePillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
    backgroundColor: '#EAF5EC',
    borderWidth: 1,
    borderColor: '#C3E6CB',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 18,
  },
  editProfilePillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#236B38',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(19, 42, 27, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 460,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 22,
    maxHeight: '88%',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#132A1B',
  },
  modalCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#374151',
    marginBottom: 6,
    marginTop: 10,
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: '#111827',
    backgroundColor: '#FFFFFF',
  },
  disabledInput: {
    backgroundColor: '#F3F4F6',
    borderColor: '#E5E7EB',
  },
  disabledInputText: {
    fontSize: 13,
    color: '#6B7280',
  },
  multilineInput: {
    minHeight: 72,
    textAlignVertical: 'top',
  },
  addressLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 6,
  },
  gpsInlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EAF5EC',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#C3E6CB',
  },
  gpsInlineText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#236B38',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 20,
  },
  cancelModalBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelModalText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#4B5563',
  },
  saveModalBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: '#236B38',
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveModalText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  workshopBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EAF5EC',
    borderRadius: 16,
    padding: 14,
    marginTop: 14,
    borderWidth: 1,
    borderColor: '#D1E7D6',
  },
  workshopIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  workshopBannerTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#132A1B',
  },
  workshopBannerDesc: {
    fontSize: 11,
    color: '#4B5563',
    marginTop: 2,
  },
  sectionHeaderRow: {
    marginTop: 20,
    marginBottom: 10,
  },
  sectionHeaderTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#132A1B',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  menuContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 15,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  menuLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
  },
  menuTextCol: {
    flex: 1,
    minWidth: 0,
    marginLeft: 12,
    marginRight: 10,
  },
  menuIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#EAF5EC',
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  menuTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#132A1B',
  },
  menuSubtitle: {
    fontSize: 11.5,
    color: '#6B7280',
    marginTop: 2,
    lineHeight: 16,
  },
  logoutRow: {
    borderBottomWidth: 0,
    backgroundColor: '#FFF5F5',
    borderTopWidth: 1,
    borderTopColor: '#FEE2E2',
  },
  logoutTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#DC2626',
  },
  logoutSubtitle: {
    fontSize: 11,
    color: '#EF4444',
    marginTop: 2,
  },
});
