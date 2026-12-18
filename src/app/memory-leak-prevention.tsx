import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Colors from '@/constants/colors';
import Card from '@/components/Card';
import Button from '@/components/Button';
import { usePerformanceMonitor } from '@/hooks/usePerformanceMonitor';
import MemoryLeakPreventionDemo from '@/components/MemoryLeakPreventionDemo';

export default function MemoryLeakPreventionScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { metrics, recordBaseline } = usePerformanceMonitor(
    'MemoryLeakPreventionScreen'
  );

  const handleSaveMemorySnapshot = async () => {
    await recordBaseline(
      'After Memory Cleanup (Task 3)',
      'useMemoryLeakGuard + useEffect cleanup (listener, subscription, timer, abort)'
    );
  };

  return (
    <View
      style={[
        styles.safeArea,
        { paddingTop: insets.top, paddingBottom: insets.bottom },
      ]}
    >
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backBtn}
          accessibilityRole="button"
          accessibilityLabel="Kembali"
        >
          <Ionicons name="arrow-back" size={22} color={Colors.text} />
        </TouchableOpacity>
        <View style={styles.headerText}>
          <Text style={styles.title}>Memory Leak Prevention</Text>
          <Text style={styles.subtitle}>Sprint 11 · Task 3 (Resource Cleanup)</Text>
        </View>
        <View style={styles.ramPill}>
          <Text style={styles.ramText}>
            {metrics.memoryMb !== null ? `${metrics.memoryMb} MB` : `${metrics.fps} FPS`}
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <MemoryLeakPreventionDemo />

        <Card>
          <Text style={styles.recordTitle}>Simpan Hasil Verifikasi (Task 3)</Text>
          <Text style={styles.recordDesc}>
            Catat hasil FPS ({metrics.fps} FPS), JS Load ({metrics.jsThreadLoadPercent}%),
            {metrics.memoryMb !== null
              ? ` dan RAM (${metrics.memoryMb} MB)`
              : ' dan kondisi resource'}{' '}
            setelah uji mount/unmount berulang ke riwayat baseline.
          </Text>
          <View style={styles.actionRow}>
            <Button
              title="Simpan Snapshot Task 3"
              onPress={handleSaveMemorySnapshot}
              size="sm"
              style={styles.flexBtn}
            />
            <Button
              title="Lihat Perbandingan"
              variant="outline"
              onPress={() => router.push('/performance-monitor')}
              size="sm"
              style={styles.flexBtn}
            />
          </View>
        </Card>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    gap: 10,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.text,
  },
  subtitle: {
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 1,
  },
  ramPill: {
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  ramText: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.primaryDark,
  },
  scrollContent: {
    padding: 16,
    gap: 12,
    paddingBottom: 28,
  },
  recordTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 4,
  },
  recordDesc: {
    fontSize: 12,
    color: Colors.textMuted,
    lineHeight: 18,
    marginBottom: 12,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  flexBtn: {
    flex: 1,
  },
});
