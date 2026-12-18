import { useCallback, useEffect, useRef, useState } from 'react';

export interface ResourceCounts {
  listeners: number;
  subscriptions: number;
  timers: number;
  requests: number;
  totalActive: number;
}

type CleanupFn = () => void;

/**
 * Task 3: Hook untuk melacak dan membersihkan resource (event listener,
 * subscription, timer, dan AbortController network request) secara otomatis
 * saat komponen unmount agar tidak terjadi memory leak.
 */
export function useMemoryLeakGuard() {
  const isMountedRef = useRef<boolean>(true);
  const listenersRef = useRef<Set<CleanupFn>>(new Set());
  const subscriptionsRef = useRef<Set<CleanupFn>>(new Set());
  const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const intervalsRef = useRef<Set<ReturnType<typeof setInterval>>>(new Set());
  const controllersRef = useRef<Set<AbortController>>(new Set());

  const [cleanedTotal, setCleanedTotal] = useState(0);
  const [activeCounts, setActiveCounts] = useState<ResourceCounts>({
    listeners: 0,
    subscriptions: 0,
    timers: 0,
    requests: 0,
    totalActive: 0,
  });

  const syncCounts = useCallback(() => {
    if (!isMountedRef.current) return;
    const listeners = listenersRef.current.size;
    const subscriptions = subscriptionsRef.current.size;
    const timers = timersRef.current.size + intervalsRef.current.size;
    const requests = controllersRef.current.size;
    setActiveCounts({
      listeners,
      subscriptions,
      timers,
      requests,
      totalActive: listeners + subscriptions + timers + requests,
    });
  }, []);

  const registerListener = useCallback(
    (removeFn: CleanupFn): CleanupFn => {
      listenersRef.current.add(removeFn);
      syncCounts();
      return () => {
        if (listenersRef.current.delete(removeFn)) {
          try {
            removeFn();
          } catch {
            // Abaikan error saat cleanup listener
          }
          setCleanedTotal((prev) => prev + 1);
          syncCounts();
        }
      };
    },
    [syncCounts]
  );

  const registerSubscription = useCallback(
    (unsubscribeFn: CleanupFn): CleanupFn => {
      subscriptionsRef.current.add(unsubscribeFn);
      syncCounts();
      return () => {
        if (subscriptionsRef.current.delete(unsubscribeFn)) {
          try {
            unsubscribeFn();
          } catch {
            // Abaikan error saat unsubscribe
          }
          setCleanedTotal((prev) => prev + 1);
          syncCounts();
        }
      };
    },
    [syncCounts]
  );

  const registerTimeout = useCallback(
    (callback: () => void, delayMs: number) => {
      const id = setTimeout(() => {
        timersRef.current.delete(id);
        if (isMountedRef.current) {
          callback();
          syncCounts();
        }
      }, delayMs);
      timersRef.current.add(id);
      syncCounts();
      return () => {
        if (timersRef.current.delete(id)) {
          clearTimeout(id);
          setCleanedTotal((prev) => prev + 1);
          syncCounts();
        }
      };
    },
    [syncCounts]
  );

  const registerInterval = useCallback(
    (callback: () => void, intervalMs: number) => {
      const id = setInterval(() => {
        if (isMountedRef.current) {
          callback();
        }
      }, intervalMs);
      intervalsRef.current.add(id);
      syncCounts();
      return () => {
        if (intervalsRef.current.delete(id)) {
          clearInterval(id);
          setCleanedTotal((prev) => prev + 1);
          syncCounts();
        }
      };
    },
    [syncCounts]
  );

  const createAbortController = useCallback(() => {
    const controller = new AbortController();
    controllersRef.current.add(controller);
    syncCounts();

    const release = () => {
      if (controllersRef.current.delete(controller)) {
        if (!controller.signal.aborted) {
          controller.abort();
        }
        setCleanedTotal((prev) => prev + 1);
        syncCounts();
      }
    };

    return { controller, signal: controller.signal, release };
  }, [syncCounts]);

  const cleanupAll = useCallback(() => {
    let cleaned = 0;

    listenersRef.current.forEach((fn) => {
      try {
        fn();
      } catch {
        // ignore
      }
      cleaned += 1;
    });
    listenersRef.current.clear();

    subscriptionsRef.current.forEach((fn) => {
      try {
        fn();
      } catch {
        // ignore
      }
      cleaned += 1;
    });
    subscriptionsRef.current.clear();

    timersRef.current.forEach((id) => {
      clearTimeout(id);
      cleaned += 1;
    });
    timersRef.current.clear();

    intervalsRef.current.forEach((id) => {
      clearInterval(id);
      cleaned += 1;
    });
    intervalsRef.current.clear();

    controllersRef.current.forEach((controller) => {
      if (!controller.signal.aborted) {
        controller.abort();
      }
      cleaned += 1;
    });
    controllersRef.current.clear();

    if (isMountedRef.current) {
      setCleanedTotal((prev) => prev + cleaned);
      setActiveCounts({
        listeners: 0,
        subscriptions: 0,
        timers: 0,
        requests: 0,
        totalActive: 0,
      });
    }

    return cleaned;
  }, []);

  // Pastikan seluruh resource dibersihkan otomatis saat komponen unmount
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      cleanupAll();
    };
  }, [cleanupAll]);

  return {
    isMountedRef,
    activeCounts,
    cleanedTotal,
    registerListener,
    registerSubscription,
    registerTimeout,
    registerInterval,
    createAbortController,
    cleanupAll,
  };
}

export default useMemoryLeakGuard;
