import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Colors from '@/constants/colors';
import Card from '@/components/Card';
import Button from '@/components/Button';
import { usePerformanceMonitor } from '@/hooks/usePerformanceMonitor';
import RenderingOptimizationDemo from '@/components/RenderingOptimizationDemo';

export default function RenderingOptimizationScreen() {
  const router = useRouter();
  const { metrics, recordBaseline } = usePerformanceMonitor(
    'RenderingOptimizationScreen'
  );

  const handleSaveAfterBaseline = async () => {
    await recordBaseline(
      'After Optimization (Task 2)',
      'React.memo + useMemo + useCallback + Pagination'
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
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
          <Text style={styles.title}>Rendering Optimization</Text>
          <Text style={styles.subtitle}>Sprint 11 · Task 2 (Before vs After)</Text>
        </View>
        <View style={styles.fpsPill}>
          <Text style={styles.fpsText}>{metrics.fps} FPS</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <RenderingOptimizationDemo />

        <Card>
          <Text style={styles.recordTitle}>Simpan Hasil Pengukuran (After)</Text>
          <Text style={styles.recordDesc}>
            Catat hasil FPS ({metrics.fps} FPS), JS Load ({metrics.jsThreadLoadPercent}%),
            dan Mount ({metrics.mountTimeMs} ms) ke riwayat baseline untuk dibandingkan
            di halaman Performance Monitor.
          </Text>
          <View style={styles.recordActions}>
            <Button
              title="Simpan Baseline After"
              onPress={handleSaveAfterBaseline}
              size="sm"
              style={styles.flexBtn}
            />
            <Button
              title="Lihat Perbandingan"
              onPress={() => router.push('/performance-monitor')}
              variant="outline"
              size="sm"
              style={styles.flexBtn}
            />
          </View>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.surface,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: Colors.white,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    gap: 12,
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
  fpsPill: {
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  fpsText: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.primary,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  recordTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.text,
  },
  recordDesc: {
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 4,
    marginBottom: 10,
    lineHeight: 18,
  },
  recordActions: {
    flexDirection: 'row',
    gap: 8,
  },
  flexBtn: {
    flex: 1,
  },
});
