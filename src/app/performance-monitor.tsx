import React, { Profiler } from 'react';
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
import { usePerformanceMonitor } from '@/hooks/usePerformanceMonitor';
import PerformanceMonitorPanel from '@/components/PerformanceMonitorPanel';

export default function PerformanceMonitorScreen() {
  const router = useRouter();
  const {
    metrics,
    baselines,
    isMonitoring,
    setIsMonitoring,
    onProfilerRender,
    recordBaseline,
    clearBaselines,
    resetSamples,
  } = usePerformanceMonitor('PerformanceMonitorScreen');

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
          <Text style={styles.title}>Performance Monitor</Text>
          <Text style={styles.subtitle}>Sprint 11 · Task 1 Baseline</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Profiler id="PerformanceMonitorPanel" onRender={onProfilerRender}>
          <PerformanceMonitorPanel
            metrics={metrics}
            baselines={baselines}
            isMonitoring={isMonitoring}
            onToggleMonitoring={() => setIsMonitoring((prev) => !prev)}
            onRecordBaseline={recordBaseline}
            onClearBaselines={clearBaselines}
            onResetSamples={resetSamples}
          />
        </Profiler>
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
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
});
