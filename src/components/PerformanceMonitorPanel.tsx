import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  Alert,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import Colors from '@/constants/colors';
import Card from '@/components/Card';
import Button from '@/components/Button';
import {
  PerformanceBaseline,
  PerformanceMetrics,
} from '@/hooks/usePerformanceMonitor';

interface PerformanceMonitorPanelProps {
  metrics: PerformanceMetrics;
  baselines: PerformanceBaseline[];
  isMonitoring: boolean;
  onToggleMonitoring: () => void;
  onRecordBaseline: (label?: string, notes?: string) => Promise<PerformanceBaseline>;
  onClearBaselines: () => Promise<void>;
  onResetSamples: () => void;
}

const PROFILING_TOOLS = [
  {
    name: 'React Native DevTools',
    desc: 'Inspeksi elemen, console, network, dan debugging runtime.',
  },
  {
    name: 'React Profiler',
    desc: 'Identifikasi komponen yang lambat atau terlalu sering re-render.',
  },
  {
    name: 'Android Studio Profiler',
    desc: 'Ukur CPU %, native RAM, dan thread activity di perangkat Android.',
  },
  {
    name: 'Xcode Instruments',
    desc: 'Analisis performa CPU, memory allocations, dan FPS di iOS.',
  },
  {
    name: 'Expo Development Tools',
    desc: 'Monitoring log, reload, dan buka performance monitor bawaan Expo.',
  },
];

function getFpsStatus(fps: number) {
  if (fps >= 55) {
    return { label: 'Optimal', bg: Colors.successLight, text: Colors.success };
  }
  if (fps >= 40) {
    return { label: 'Perlu Dicek', bg: Colors.warningLight, text: Colors.warning };
  }
  return { label: 'Bottleneck', bg: Colors.dangerLight, text: Colors.danger };
}

export const PerformanceMonitorPanel: React.FC<PerformanceMonitorPanelProps> = ({
  metrics,
  baselines,
  isMonitoring,
  onToggleMonitoring,
  onRecordBaseline,
  onClearBaselines,
  onResetSamples,
}) => {
  const [flowLabel, setFlowLabel] = useState('Dashboard / Home');
  const [notes, setNotes] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const fpsStatus = getFpsStatus(metrics.fps);

  const handleRecord = async () => {
    setIsSaving(true);
    try {
      await onRecordBaseline(flowLabel, notes);
      setNotes('');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCopyReport = async () => {
    if (baselines.length === 0) return;
    const lines = baselines.map((b, idx) => {
      const memText = b.memoryMb !== null ? `${b.memoryMb} MB` : 'Lihat Native Profiler';
      return `${idx + 1}. [${b.label}] FPS: ${b.fps} (Avg ${b.avgFps}, Min ${b.minFps}) | JS Load: ${b.jsThreadLoadPercent}% (${b.frameTimeMs}ms) | RAM/Heap: ${memText} | Mount: ${b.mountTimeMs}ms | ${b.deviceName} (${b.platform}) @ ${b.recordedAt}`;
    });
    await Clipboard.setStringAsync(lines.join('\n'));
    if (Platform.OS !== 'web') {
      Alert.alert('Tersalin', 'Data baseline berhasil disalin ke clipboard.');
    }
  };

  return (
    <View style={styles.container}>
      {/* Live Metrics Card */}
      <Card style={styles.darkCard}>
        <View style={styles.rowBetween}>
          <View>
            <Text style={styles.darkKicker}>TASK 01 · LIVE PERFORMANCE</Text>
            <Text style={styles.darkTitle}>Baseline Monitor</Text>
          </View>
          <View style={[styles.badge, { backgroundColor: fpsStatus.bg }]}>
            <Text style={[styles.badgeText, { color: fpsStatus.text }]}>
              {fpsStatus.label}
            </Text>
          </View>
        </View>

        <View style={styles.metricGrid}>
          <View style={styles.metricBox}>
            <Text style={styles.metricLabel}>FRAME RATE</Text>
            <Text style={[styles.metricValue, { color: '#7EE1B2' }]}>
              {metrics.fps} FPS
            </Text>
            <Text style={styles.metricSub}>
              Avg {metrics.avgFps} · Min {metrics.minFps}
            </Text>
          </View>

          <View style={styles.metricBox}>
            <Text style={styles.metricLabel}>JS CPU LOAD</Text>
            <Text style={[styles.metricValue, { color: '#FFDB73' }]}>
              {metrics.jsThreadLoadPercent}%
            </Text>
            <Text style={styles.metricSub}>{metrics.frameTimeMs} ms/frame</Text>
          </View>

          <View style={styles.metricBox}>
            <Text style={styles.metricLabel}>JS HEAP / RAM</Text>
            <Text style={[styles.metricValue, { color: '#7DC9FF' }]}>
              {metrics.memoryMb !== null ? `${metrics.memoryMb} MB` : 'Native'}
            </Text>
            <Text style={styles.metricSub}>
              {metrics.memoryMb !== null ? 'JS Heap' : 'Cek Profiler'}
            </Text>
          </View>
        </View>

        <View style={styles.subMetricsRow}>
          <Text style={styles.subMetricText}>
            Mount: {metrics.mountTimeMs} ms
          </Text>
          <Text style={styles.subMetricText}>
            Renders: {metrics.renderCount} ({metrics.lastRenderDurationMs} ms)
          </Text>
        </View>

        <View style={styles.actionRow}>
          <Button
            title={isMonitoring ? 'Pause Monitor' : 'Resume Monitor'}
            onPress={onToggleMonitoring}
            variant="secondary"
            size="sm"
            style={styles.flexBtn}
          />
          <Button
            title="Reset Sampel"
            onPress={onResetSamples}
            variant="outline"
            size="sm"
            style={styles.flexBtn}
          />
        </View>
      </Card>

      {/* Record Baseline Card */}
      <Card>
        <Text style={styles.sectionTitle}>Catat Baseline Sebelum Optimasi</Text>
        <Text style={styles.sectionDesc}>
          Simpan angka awal (FPS, CPU/JS Load, RAM) pada perangkat dan alur yang sama
          sebagai pembanding untuk Task 2.
        </Text>

        <Text style={styles.inputLabel}>Nama Alur / Layar</Text>
        <TextInput
          value={flowLabel}
          onChangeText={setFlowLabel}
          placeholder="Contoh: Admin Dashboard, Customer Home"
          placeholderTextColor={Colors.textLight}
          style={styles.input}
        />

        <Text style={styles.inputLabel}>Catatan (Opsional — misal CPU/RAM dari Android Profiler)</Text>
        <TextInput
          value={notes}
          onChangeText={setNotes}
          placeholder="Contoh: Android Studio CPU 34%, RAM 210 MB"
          placeholderTextColor={Colors.textLight}
          style={styles.input}
        />

        <Button
          title="Record Baseline"
          onPress={handleRecord}
          loading={isSaving}
          icon={<Ionicons name="bookmark-outline" size={16} color={Colors.white} />}
        />
      </Card>

      {/* Saved Baselines */}
      <Card>
        <View style={styles.rowBetween}>
          <Text style={styles.sectionTitle}>
            Riwayat Baseline ({baselines.length})
          </Text>
          {baselines.length > 0 && (
            <View style={styles.inlineActions}>
              <Button
                title="Salin"
                onPress={handleCopyReport}
                variant="outline"
                size="sm"
              />
              <Button
                title="Hapus"
                onPress={onClearBaselines}
                variant="danger"
                size="sm"
              />
            </View>
          )}
        </View>

        {baselines.length === 0 ? (
          <Text style={styles.emptyText}>
            Belum ada baseline tercatat. Jalankan skenario uji lalu tekan &quot;Record Baseline&quot;.
          </Text>
        ) : (
          baselines.map((item) => (
            <View key={item.id} style={styles.baselineItem}>
              <View style={styles.rowBetween}>
                <Text style={styles.baselineTitle}>{item.label}</Text>
                <Text style={styles.baselineTime}>
                  {new Date(item.recordedAt).toLocaleTimeString()}
                </Text>
              </View>
              <Text style={styles.baselineMetrics}>
                {item.fps} FPS (Avg {item.avgFps} / Min {item.minFps}) · JS Load{' '}
                {item.jsThreadLoadPercent}% ·{' '}
                {item.memoryMb !== null ? `${item.memoryMb} MB` : 'Native RAM'} · Mount{' '}
                {item.mountTimeMs} ms
              </Text>
              <Text style={styles.baselineMeta}>
                {item.deviceName} ({item.platform})
                {item.notes ? ` · ${item.notes}` : ''}
              </Text>
            </View>
          ))
        )}
      </Card>

      {/* Profiling Tools Reference */}
      <Card>
        <Text style={styles.sectionTitle}>Tools Profiling Pendukung (Task 1)</Text>
        <Text style={styles.sectionDesc}>
          Untuk metrik CPU & RAM native secara penuh, kombinasikan dengan tools berikut:
        </Text>
        {PROFILING_TOOLS.map((tool) => (
          <View key={tool.name} style={styles.toolRow}>
            <Ionicons
              name="speedometer-outline"
              size={18}
              color={Colors.primary}
              style={styles.toolIcon}
            />
            <View style={styles.toolTextWrap}>
              <Text style={styles.toolName}>{tool.name}</Text>
              <Text style={styles.toolDesc}>{tool.desc}</Text>
            </View>
          </View>
        ))}
      </Card>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: 4,
  },
  darkCard: {
    backgroundColor: Colors.secondary,
    borderColor: Colors.secondary,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  darkKicker: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    color: Colors.primaryLight,
  },
  darkTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.white,
    marginTop: 2,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  metricGrid: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
  },
  metricBox: {
    flex: 1,
    backgroundColor: Colors.secondaryLight,
    borderRadius: 12,
    padding: 10,
  },
  metricLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#CBE5D0',
  },
  metricValue: {
    fontSize: 17,
    fontWeight: '800',
    marginTop: 4,
  },
  metricSub: {
    fontSize: 11,
    color: '#A7C5AE',
    marginTop: 2,
  },
  subMetricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.secondaryLight,
  },
  subMetricText: {
    fontSize: 12,
    color: '#D8F3DC',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  flexBtn: {
    flex: 1,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
  },
  sectionDesc: {
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 4,
    marginBottom: 12,
    lineHeight: 18,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.text,
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: Colors.text,
    marginBottom: 12,
  },
  inlineActions: {
    flexDirection: 'row',
    gap: 6,
  },
  emptyText: {
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 8,
    lineHeight: 18,
  },
  baselineItem: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  baselineTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
  },
  baselineTime: {
    fontSize: 11,
    color: Colors.textLight,
  },
  baselineMetrics: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.primary,
    marginTop: 3,
  },
  baselineMeta: {
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 2,
  },
  toolRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 6,
    gap: 10,
  },
  toolIcon: {
    marginTop: 2,
  },
  toolTextWrap: {
    flex: 1,
  },
  toolName: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
  },
  toolDesc: {
    fontSize: 12,
    color: Colors.textMuted,
    lineHeight: 17,
  },
});

export default PerformanceMonitorPanel;
