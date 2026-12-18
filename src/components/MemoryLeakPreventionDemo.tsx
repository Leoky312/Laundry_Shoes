import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import Colors from '@/constants/colors';
import Card from '@/components/Card';
import Button from '@/components/Button';
import { useMemoryLeakGuard } from '@/hooks/useMemoryLeakGuard';

type LeakMode = 'safe' | 'leak';

interface SimulatedLeakBag {
  timers: ReturnType<typeof setInterval>[];
  retainedPayloads: string[];
}

interface ChildSubscriberProps {
  mode: LeakMode;
  leakBagRef: React.MutableRefObject<SimulatedLeakBag>;
  onStateReport: (info: {
    activeListeners: number;
    activeSubscriptions: number;
    activeTimers: number;
    activeRequests: number;
    leakedCount: number;
    retainedCount: number;
    cleanedCount: number;
    tickCount: number;
  }) => void;
}

const ResourceChildWidget: React.FC<ChildSubscriberProps> = ({
  mode,
  leakBagRef,
  onStateReport,
}) => {
  const [ticks, setTicks] = useState(0);
  const {
    activeCounts,
    cleanedTotal,
    registerListener,
    registerSubscription,
    registerInterval,
    createAbortController,
  } = useMemoryLeakGuard();

  useEffect(() => {
    if (mode === 'safe') {
      // 1. Event listener + cleanup
      const appStateSub = AppState.addEventListener('change', () => {});
      const removeListener = registerListener(() => appStateSub.remove());

      // 2. Subscription + cleanup
      let subscribed = true;
      const removeSub = registerSubscription(() => {
        subscribed = false;
      });

      // 3. Timer + cleanup
      const removeTimer = registerInterval(() => {
        if (subscribed) {
          setTicks((prev) => prev + 1);
        }
      }, 1000);

      // 4. Network request (AbortController) + cleanup
      const { release } = createAbortController();

      return () => {
        removeListener();
        removeSub();
        removeTimer();
        release();
      };
    }

    // Mode 'leak': contoh pola yang lupa membersihkan timer & referensi objek
    const uncleanedInterval = setInterval(() => {
      // Simulasi closure yang terus menahan referensi string di memori
      if (leakBagRef.current.retainedPayloads.length < 50) {
        leakBagRef.current.retainedPayloads.push(
          `leaked-ref-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
        );
      }
    }, 1000);
    leakBagRef.current.timers.push(uncleanedInterval);

    return () => {
      // Sengaja tidak memanggil clearInterval / membersihkan retainedPayloads
      // untuk mendemonstrasikan memory leak saat unmount tanpa cleanup.
    };
  }, [
    mode,
    leakBagRef,
    registerListener,
    registerSubscription,
    registerInterval,
    createAbortController,
  ]);

  useEffect(() => {
    onStateReport({
      activeListeners: activeCounts.listeners,
      activeSubscriptions: activeCounts.subscriptions,
      activeTimers: activeCounts.timers,
      activeRequests: activeCounts.requests,
      leakedCount: leakBagRef.current.timers.length,
      retainedCount: leakBagRef.current.retainedPayloads.length,
      cleanedCount: cleanedTotal,
      tickCount: ticks,
    });
  }, [activeCounts, cleanedTotal, ticks, leakBagRef, onStateReport]);

  return (
    <View
      style={[
        styles.childBox,
        mode === 'safe' ? styles.childBoxSafe : styles.childBoxLeak,
      ]}
    >
      <View style={styles.childHeader}>
        <Text style={styles.childTitle}>
          {mode === 'safe'
            ? 'Widget Aktif (Safe Cleanup)'
            : 'Widget Aktif (Tanpa Cleanup)'}
        </Text>
        <View
          style={[
            styles.badge,
            {
              backgroundColor:
                mode === 'safe' ? Colors.successLight : Colors.dangerLight,
            },
          ]}
        >
          <Text
            style={[
              styles.badgeText,
              { color: mode === 'safe' ? Colors.success : Colors.danger },
            ]}
          >
            {mode === 'safe' ? 'MOUNTED · SAFE' : 'MOUNTED · LEAK RISK'}
          </Text>
        </View>
      </View>
      <Text style={styles.childDesc}>
        {mode === 'safe'
          ? `Listener (${activeCounts.listeners}), Subscription (${activeCounts.subscriptions}), Timer (${activeCounts.timers}), Request (${activeCounts.requests}) aktif dan otomatis dibersihkan saat unmount.`
          : `Timer & object reference dibuat tanpa fungsi cleanup useEffect. Saat widget ini di-unmount, timer tetap tertinggal di memori.`}
      </Text>
    </View>
  );
};

const CLEANUP_CHECKLIST = [
  {
    title: 'Event Listener',
    detail: 'Panggil subscription.remove() / removeEventListener() saat unmount.',
  },
  {
    title: 'Subscription',
    detail: 'Hentikan observer/stream (unsubscribe()) agar callback tidak tertahan.',
  },
  {
    title: 'Timer (Timeout / Interval)',
    detail: 'Selalu panggil clearTimeout() dan clearInterval() di return useEffect.',
  },
  {
    title: 'Network Request',
    detail: 'Gunakan AbortController dan panggil controller.abort() saat unmount.',
  },
];

export const MemoryLeakPreventionDemo: React.FC = () => {
  const [mode, setMode] = useState<LeakMode>('safe');
  const [isChildMounted, setIsChildMounted] = useState<boolean>(true);
  const [mountCycles, setMountCycles] = useState<number>(1);
  const [isSimulatingNav, setIsSimulatingNav] = useState<boolean>(false);

  const leakBagRef = useRef<SimulatedLeakBag>({
    timers: [],
    retainedPayloads: [],
  });

  const [report, setReport] = useState({
    activeListeners: 0,
    activeSubscriptions: 0,
    activeTimers: 0,
    activeRequests: 0,
    leakedCount: 0,
    retainedCount: 0,
    cleanedCount: 0,
    tickCount: 0,
  });

  const simTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearSimulatedLeaks = useCallback(() => {
    leakBagRef.current.timers.forEach((id) => clearInterval(id));
    leakBagRef.current.timers = [];
    leakBagRef.current.retainedPayloads = [];
    setReport((prev) => ({
      ...prev,
      leakedCount: 0,
      retainedCount: 0,
    }));
  }, []);

  // Pastikan halaman demo sendiri tidak pernah meninggalkan timer saat ditutup
  useEffect(() => {
    const bag = leakBagRef.current;
    return () => {
      if (simTimerRef.current) {
        clearTimeout(simTimerRef.current);
        simTimerRef.current = null;
      }
      bag.timers.forEach((id) => clearInterval(id));
      bag.timers = [];
      bag.retainedPayloads = [];
    };
  }, []);

  const handleStateReport = useCallback(
    (info: {
      activeListeners: number;
      activeSubscriptions: number;
      activeTimers: number;
      activeRequests: number;
      leakedCount: number;
      retainedCount: number;
      cleanedCount: number;
      tickCount: number;
    }) => {
      setReport(info);
    },
    []
  );

  const handleToggleMount = () => {
    setIsChildMounted((prev) => {
      const next = !prev;
      if (next) {
        setMountCycles((c) => c + 1);
      } else if (mode === 'safe') {
        setReport((r) => ({
          ...r,
          activeListeners: 0,
          activeSubscriptions: 0,
          activeTimers: 0,
          activeRequests: 0,
          cleanedCount: r.cleanedCount + 4,
        }));
      }
      return next;
    });
  };

  const handleSwitchMode = (nextMode: LeakMode) => {
    clearSimulatedLeaks();
    setMode(nextMode);
    setIsChildMounted(true);
    setMountCycles(1);
  };

  const handleSimulateRepeatedNav = () => {
    if (isSimulatingNav) return;
    setIsSimulatingNav(true);

    let step = 0;
    const totalSteps = 6; // 3 siklus unmount -> mount

    const runStep = () => {
      step += 1;
      setIsChildMounted((prev) => {
        const next = !prev;
        if (next) {
          setMountCycles((c) => c + 1);
        } else if (mode === 'safe') {
          setReport((r) => ({
            ...r,
            activeListeners: 0,
            activeSubscriptions: 0,
            activeTimers: 0,
            activeRequests: 0,
            cleanedCount: r.cleanedCount + 4,
          }));
        }
        return next;
      });

      if (step < totalSteps) {
        simTimerRef.current = setTimeout(runStep, 220);
      } else {
        setIsSimulatingNav(false);
      }
    };

    simTimerRef.current = setTimeout(runStep, 220);
  };

  const totalActiveSafe =
    report.activeListeners +
    report.activeSubscriptions +
    report.activeTimers +
    report.activeRequests;

  return (
    <View style={styles.container}>
      <Card>
        <Text style={styles.sectionTitle}>1. Pilih Mode Verifikasi</Text>
        <Text style={styles.sectionDesc}>
          Bandingkan perilaku resource saat komponen di-mount dan di-unmount
          berulang kali (simulasi navigasi layar).
        </Text>
        <View style={styles.modeRow}>
          <Button
            title="Without Cleanup (Leak)"
            variant={mode === 'leak' ? 'danger' : 'outline'}
            size="sm"
            onPress={() => handleSwitchMode('leak')}
            style={styles.flexBtn}
          />
          <Button
            title="With Cleanup (Safe)"
            variant={mode === 'safe' ? 'primary' : 'outline'}
            size="sm"
            onPress={() => handleSwitchMode('safe')}
            style={styles.flexBtn}
          />
        </View>

        <View style={styles.actionRow}>
          <Button
            title={isChildMounted ? 'Unmount Widget' : 'Mount Widget'}
            variant="secondary"
            size="sm"
            onPress={handleToggleMount}
            style={styles.flexBtn}
          />
          <Button
            title={
              isSimulatingNav
                ? 'Menjalankan Simulasi...'
                : 'Simulasi Navigasi (3x)'
            }
            variant="outline"
            size="sm"
            disabled={isSimulatingNav}
            onPress={handleSimulateRepeatedNav}
            style={styles.flexBtn}
          />
        </View>

        {isChildMounted ? (
          <ResourceChildWidget
            mode={mode}
            leakBagRef={leakBagRef}
            onStateReport={handleStateReport}
          />
        ) : (
          <View style={styles.unmountedBox}>
            <Text style={styles.unmountedTitle}>Widget Unmounted</Text>
            <Text style={styles.unmountedDesc}>
              {mode === 'safe'
                ? 'Cleanup useEffect telah dijalankan. Seluruh listener, subscription, timer, dan request sudah dilepas (0 aktif).'
                : `Widget sudah dilepas, tetapi ${report.leakedCount} timer & ${report.retainedCount} object reference masih tertinggal di memori!`}
            </Text>
          </View>
        )}
      </Card>

      <Card>
        <Text style={styles.sectionTitle}>2. Status Resource & Memory Leak</Text>
        <View style={styles.metricsRow}>
          <View style={styles.metricBox}>
            <Text style={styles.metricLabel}>Siklus Mount</Text>
            <Text style={styles.metricValue}>{mountCycles}x</Text>
          </View>
          <View style={styles.metricBox}>
            <Text style={styles.metricLabel}>Resource Aktif (Safe)</Text>
            <Text style={[styles.metricValue, { color: Colors.primary }]}>
              {totalActiveSafe}
            </Text>
          </View>
          <View style={styles.metricBox}>
            <Text style={styles.metricLabel}>Leaked Timers</Text>
            <Text
              style={[
                styles.metricValue,
                {
                  color:
                    report.leakedCount > 0 ? Colors.danger : Colors.success,
                },
              ]}
            >
              {report.leakedCount}
            </Text>
          </View>
        </View>

        <View style={styles.statsFooter}>
          <Text style={styles.statsText}>
            Total resource dibersihkan: {report.cleanedCount} · Retained refs:{' '}
            {report.retainedCount}
          </Text>
          {report.leakedCount > 0 && (
            <Button
              title="Bersihkan Simulasi Leak"
              variant="danger"
              size="sm"
              onPress={clearSimulatedLeaks}
              style={{ marginTop: 8 }}
            />
          )}
        </View>
      </Card>

      <Card>
        <Text style={styles.sectionTitle}>3. Pola Cleanup di useEffect</Text>
        <View style={styles.codeBox}>
          <Text style={styles.codeText}>
            {`useEffect(() => {\n  const sub = AppState.addEventListener('change', handler);\n  const timer = setInterval(tick, 1000);\n  const controller = new AbortController();\n\n  return () => {\n    sub.remove();\n    clearInterval(timer);\n    controller.abort();\n  };\n}, []);`}
          </Text>
        </View>
      </Card>

      <Card>
        <Text style={styles.sectionTitle}>4. Checklist Pencegahan Memory Leak</Text>
        {CLEANUP_CHECKLIST.map((item) => (
          <View key={item.title} style={styles.checkRow}>
            <View style={styles.checkDot} />
            <View style={styles.checkContent}>
              <Text style={styles.checkTitle}>{item.title}</Text>
              <Text style={styles.checkDetail}>{item.detail}</Text>
            </View>
          </View>
        ))}
      </Card>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 4,
  },
  sectionDesc: {
    fontSize: 12,
    color: Colors.textMuted,
    lineHeight: 18,
    marginBottom: 10,
  },
  modeRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  flexBtn: {
    flex: 1,
  },
  childBox: {
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
  },
  childBoxSafe: {
    backgroundColor: Colors.surface,
    borderColor: Colors.primaryLight,
  },
  childBoxLeak: {
    backgroundColor: Colors.dangerLight,
    borderColor: '#FCA5A5',
  },
  childHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  childTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
    flex: 1,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  childDesc: {
    fontSize: 12,
    color: Colors.textMuted,
    lineHeight: 17,
  },
  unmountedBox: {
    backgroundColor: Colors.surfaceAlt,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  unmountedTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 4,
  },
  unmountedDesc: {
    fontSize: 12,
    color: Colors.textMuted,
    lineHeight: 17,
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
  },
  metricBox: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  metricLabel: {
    fontSize: 11,
    color: Colors.textMuted,
    marginBottom: 4,
  },
  metricValue: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.text,
  },
  statsFooter: {
    marginTop: 10,
  },
  statsText: {
    fontSize: 12,
    color: Colors.textMuted,
  },
  codeBox: {
    marginTop: 6,
    backgroundColor: Colors.secondary,
    borderRadius: 10,
    padding: 12,
  },
  codeText: {
    fontSize: 11,
    lineHeight: 17,
    color: Colors.primaryLight,
    fontFamily: 'monospace',
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  checkDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.primary,
    marginTop: 5,
  },
  checkContent: {
    flex: 1,
  },
  checkTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
  },
  checkDetail: {
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 2,
    lineHeight: 17,
  },
});

export default MemoryLeakPreventionDemo;
