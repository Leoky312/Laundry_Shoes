import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import * as Device from 'expo-device';
import Storage from '@/services/storage';

const BASELINE_STORAGE_KEY = '@task1_performance_baselines';

export interface PerformanceMetrics {
  fps: number;
  minFps: number;
  avgFps: number;
  frameTimeMs: number;
  jsThreadLoadPercent: number;
  memoryMb: number | null;
  mountTimeMs: number;
  renderCount: number;
  lastRenderDurationMs: number;
}

export interface PerformanceBaseline {
  id: string;
  label: string;
  recordedAt: string;
  platform: string;
  deviceName: string;
  fps: number;
  avgFps: number;
  minFps: number;
  frameTimeMs: number;
  jsThreadLoadPercent: number;
  memoryMb: number | null;
  mountTimeMs: number;
  notes?: string;
}

interface PerformanceMemory {
  usedJSHeapSize?: number;
  totalJSHeapSize?: number;
  jsHeapSizeLimit?: number;
}

function readJsHeapMemoryMb(): number | null {
  try {
    const perf = globalThis?.performance as
      | (Performance & { memory?: PerformanceMemory })
      | undefined;
    const usedBytes = perf?.memory?.usedJSHeapSize;
    if (typeof usedBytes === 'number' && Number.isFinite(usedBytes)) {
      return Math.round((usedBytes / (1024 * 1024)) * 10) / 10;
    }
    return null;
  } catch {
    return null;
  }
}

export function usePerformanceMonitor(screenName = 'App', sampleIntervalMs = 1000) {
  const mountStartRef = useRef<number>(
    typeof performance !== 'undefined' ? performance.now() : Date.now()
  );
  const frameCountRef = useRef<number>(0);
  const lastSampleTimeRef = useRef<number>(
    typeof performance !== 'undefined' ? performance.now() : Date.now()
  );
  const fpsSamplesRef = useRef<number[]>([]);
  const rafIdRef = useRef<number | null>(null);

  const [isMonitoring, setIsMonitoring] = useState<boolean>(true);
  const [baselines, setBaselines] = useState<PerformanceBaseline[]>([]);
  const [metrics, setMetrics] = useState<PerformanceMetrics>(() => ({
    fps: 60,
    minFps: 60,
    avgFps: 60,
    frameTimeMs: 16.7,
    jsThreadLoadPercent: 0,
    memoryMb: readJsHeapMemoryMb(),
    mountTimeMs: 0,
    renderCount: 0,
    lastRenderDurationMs: 0,
  }));

  // Record initial mount duration once on mount
  useEffect(() => {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const mountDuration = Math.max(0, Math.round((now - mountStartRef.current) * 10) / 10);
    setMetrics((prev) => ({ ...prev, mountTimeMs: mountDuration }));
  }, []);

  // Load previously recorded baselines
  useEffect(() => {
    let isMounted = true;
    Storage.getItem(BASELINE_STORAGE_KEY)
      .then((raw) => {
        if (!isMounted || !raw) return;
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setBaselines(parsed);
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, []);

  // Live FPS, frame time, and JS thread load sampling loop
  useEffect(() => {
    if (!isMonitoring) {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      return;
    }

    lastSampleTimeRef.current =
      typeof performance !== 'undefined' ? performance.now() : Date.now();
    frameCountRef.current = 0;

    const tick = (timestamp: number) => {
      frameCountRef.current += 1;
      const elapsed = timestamp - lastSampleTimeRef.current;

      if (elapsed >= sampleIntervalMs) {
        const currentFps = Math.min(
          120,
          Math.max(1, Math.round((frameCountRef.current * 1000) / elapsed))
        );
        const avgFrameTime = Math.round((elapsed / frameCountRef.current) * 10) / 10;
        // 16.67ms is the 60 FPS frame budget
        const jsLoad = Math.min(100, Math.round((avgFrameTime / 16.67) * 100));

        fpsSamplesRef.current.push(currentFps);
        if (fpsSamplesRef.current.length > 30) {
          fpsSamplesRef.current.shift();
        }

        const samples = fpsSamplesRef.current;
        const minFps = Math.min(...samples);
        const avgFps = Math.round(
          samples.reduce((sum, val) => sum + val, 0) / samples.length
        );
        const memoryMb = readJsHeapMemoryMb();

        setMetrics((prev) => ({
          ...prev,
          fps: currentFps,
          minFps,
          avgFps,
          frameTimeMs: avgFrameTime,
          jsThreadLoadPercent: jsLoad,
          memoryMb,
        }));

        frameCountRef.current = 0;
        lastSampleTimeRef.current = timestamp;
      }

      rafIdRef.current = requestAnimationFrame(tick);
    };

    rafIdRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };
  }, [isMonitoring, sampleIntervalMs]);

  // Callback compatible with React <Profiler onRender={...}>
  const onProfilerRender = useCallback(
    (
      _id: string,
      _phase: 'mount' | 'update' | 'nested-update',
      actualDuration: number
    ) => {
      const rounded = Math.round(actualDuration * 100) / 100;
      setMetrics((prev) => ({
        ...prev,
        renderCount: prev.renderCount + 1,
        lastRenderDurationMs: rounded,
      }));
    },
    []
  );

  const recordBaseline = useCallback(
    async (customLabel?: string, notes?: string): Promise<PerformanceBaseline> => {
      const entry: PerformanceBaseline = {
        id: `${Date.now()}`,
        label: customLabel?.trim() || screenName,
        recordedAt: new Date().toISOString(),
        platform: `${Platform.OS} ${String(Platform.Version ?? '')}`.trim(),
        deviceName: Device.modelName || Device.deviceName || Platform.OS,
        fps: metrics.fps,
        avgFps: metrics.avgFps,
        minFps: metrics.minFps,
        frameTimeMs: metrics.frameTimeMs,
        jsThreadLoadPercent: metrics.jsThreadLoadPercent,
        memoryMb: metrics.memoryMb,
        mountTimeMs: metrics.mountTimeMs,
        notes: notes?.trim() || undefined,
      };

      const nextBaselines = [entry, ...baselines].slice(0, 20);
      setBaselines(nextBaselines);
      await Storage.setItem(BASELINE_STORAGE_KEY, JSON.stringify(nextBaselines));
      return entry;
    },
    [baselines, metrics, screenName]
  );

  const clearBaselines = useCallback(async () => {
    setBaselines([]);
    await Storage.removeItem(BASELINE_STORAGE_KEY);
  }, []);

  const resetSamples = useCallback(() => {
    fpsSamplesRef.current = [];
    frameCountRef.current = 0;
    setMetrics((prev) => ({
      ...prev,
      minFps: prev.fps,
      avgFps: prev.fps,
      renderCount: 0,
      lastRenderDurationMs: 0,
    }));
  }, []);

  return {
    metrics,
    baselines,
    isMonitoring,
    setIsMonitoring,
    onProfilerRender,
    recordBaseline,
    clearBaselines,
    resetSamples,
  };
}

export default usePerformanceMonitor;
