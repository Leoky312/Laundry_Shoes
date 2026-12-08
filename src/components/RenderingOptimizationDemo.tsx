import React, { Profiler, useCallback, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  FlatList,
  Platform,
} from 'react-native';
import Colors from '@/constants/colors';
import Card from '@/components/Card';
import Button from '@/components/Button';
import ordersData from '@/data/orders.json';
import { useOptimizedList } from '@/hooks/useOptimizedList';
import {
  OptimizedOrderCard,
  UnoptimizedOrderCard,
  OrderSummaryItem,
} from '@/components/OptimizedOrderCard';

type OptimizationMode = 'before' | 'after';

interface RawOrder {
  id: number;
  orderNumber: string;
  status: string;
  totalAmount: number;
  pickupDate: string;
  orderItems?: {
    shoeBrand?: string;
    service?: { name?: string };
  }[];
}

const NORMALIZED_ORDERS: OrderSummaryItem[] = (ordersData as RawOrder[]).map(
  (order) => ({
    id: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    totalAmount: Number(order.totalAmount || 0),
    shoeBrand: order.orderItems?.[0]?.shoeBrand || 'Sepatu',
    serviceName: order.orderItems?.[0]?.service?.name || 'Laundry Shoes',
    pickupDate: order.pickupDate,
  })
);

const STATUS_FILTERS = ['ALL', 'MENUNGGU', 'DIPROSES', 'SELESAI'];

const orderFilterFn = (
  item: OrderSummaryItem,
  query: string,
  statusFilter: string
) => {
  const matchesStatus = statusFilter === 'ALL' || item.status === statusFilter;
  if (!matchesStatus) return false;
  if (!query) return true;
  return (
    item.orderNumber.toLowerCase().includes(query) ||
    item.shoeBrand.toLowerCase().includes(query) ||
    item.serviceName.toLowerCase().includes(query)
  );
};

const orderSortFn = (a: OrderSummaryItem, b: OrderSummaryItem) => b.id - a.id;

export const RenderingOptimizationDemo: React.FC = () => {
  const [mode, setMode] = useState<OptimizationMode>('after');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [unrelatedTick, setUnrelatedTick] = useState(0);

  const [beforeStats, setBeforeStats] = useState({ renders: 0, lastMs: 0 });
  const [afterStats, setAfterStats] = useState({ renders: 0, lastMs: 0 });
  const modeRef = useRef<OptimizationMode>(mode);
  modeRef.current = mode;

  const {
    searchQuery,
    statusFilter,
    visibleItems,
    totalCount,
    hasMore,
    loadMore,
    handleSearchChange,
    handleStatusChange,
  } = useOptimizedList<OrderSummaryItem>({
    items: NORMALIZED_ORDERS,
    pageSize: 6,
    filterFn: orderFilterFn,
    sortFn: orderSortFn,
  });

  // --- AFTER (Optimized) memoized summary ---
  const optimizedSummary = useMemo(() => {
    const totalRevenue = NORMALIZED_ORDERS.reduce(
      (sum, item) => sum + item.totalAmount,
      0
    );
    const activeCount = NORMALIZED_ORDERS.filter(
      (item) => item.status !== 'SELESAI' && item.status !== 'DIBATALKAN'
    ).length;
    return { totalRevenue, activeCount };
  }, []);

  // --- BEFORE (Unoptimized) inline computation on every render ---
  const unoptimizedItems =
    mode === 'before'
      ? NORMALIZED_ORDERS.filter((item) =>
          orderFilterFn(item, searchQuery.trim().toLowerCase(), statusFilter)
        ).sort(orderSortFn)
      : [];

  const handleSelectOrder = useCallback((id: number) => {
    setSelectedId((prev) => (prev === id ? null : id));
  }, []);

  const keyExtractor = useCallback((item: OrderSummaryItem) => String(item.id), []);

  const renderOptimizedItem = useCallback(
    ({ item }: { item: OrderSummaryItem }) => (
      <OptimizedOrderCard
        item={item}
        isSelected={selectedId === item.id}
        onSelect={handleSelectOrder}
        showRenderCount
      />
    ),
    [selectedId, handleSelectOrder]
  );

  const handleProfilerRender = useCallback(
    (
      _id: string,
      _phase: 'mount' | 'update' | 'nested-update',
      actualDuration: number
    ) => {
      const rounded = Math.round(actualDuration * 100) / 100;
      if (modeRef.current === 'before') {
        setBeforeStats((prev) => ({
          renders: prev.renders + 1,
          lastMs: rounded,
        }));
      } else {
        setAfterStats((prev) => ({
          renders: prev.renders + 1,
          lastMs: rounded,
        }));
      }
    },
    []
  );

  return (
    <View style={styles.container}>
      {/* Mode Switcher & Profiler Comparison */}
      <Card style={styles.summaryCard}>
        <Text style={styles.kicker}>TASK 02 · RENDERING OPTIMIZATION</Text>
        <Text style={styles.title}>Before vs After Optimization</Text>
        <Text style={styles.desc}>
          Bandingkan rendering tanpa memoization (Before) vs dengan React.memo,
          useMemo, useCallback, Component Separation & FlatList Pagination (After).
        </Text>

        <View style={styles.modeRow}>
          <Button
            title="Before (Unoptimized)"
            onPress={() => setMode('before')}
            variant={mode === 'before' ? 'danger' : 'outline'}
            size="sm"
            style={styles.flexBtn}
          />
          <Button
            title="After (Optimized)"
            onPress={() => setMode('after')}
            variant={mode === 'after' ? 'primary' : 'outline'}
            size="sm"
            style={styles.flexBtn}
          />
        </View>

        <View style={styles.compareRow}>
          <View style={styles.compareBox}>
            <Text style={styles.compareLabel}>BEFORE</Text>
            <Text style={styles.compareValue}>{beforeStats.lastMs} ms</Text>
            <Text style={styles.compareSub}>
              Profiler commits: {beforeStats.renders}
            </Text>
          </View>
          <View style={[styles.compareBox, styles.compareBoxAfter]}>
            <Text style={[styles.compareLabel, { color: Colors.success }]}>
              AFTER
            </Text>
            <Text style={[styles.compareValue, { color: Colors.success }]}>
              {afterStats.lastMs} ms
            </Text>
            <Text style={styles.compareSub}>
              Profiler commits: {afterStats.renders}
            </Text>
          </View>
        </View>

        <Button
          title={`Trigger Parent Re-render (Tick: ${unrelatedTick})`}
          onPress={() => setUnrelatedTick((t) => t + 1)}
          variant="secondary"
          size="sm"
        />
        <Text style={styles.hintText}>
          Tekan tombol di atas: pada mode After, badge &quot;Renders&quot; di tiap
          card tidak ikut bertambah karena React.memo + useCallback.
        </Text>
      </Card>

      {/* Filter & Search Controls */}
      <Card>
        <View style={styles.statsBar}>
          <Text style={styles.statsText}>
            Total Order: {NORMALIZED_ORDERS.length} · Aktif:{' '}
            {optimizedSummary.activeCount}
          </Text>
          <Text style={styles.statsRevenue}>
            Rp {optimizedSummary.totalRevenue.toLocaleString('id-ID')}
          </Text>
        </View>

        <TextInput
          value={searchQuery}
          onChangeText={handleSearchChange}
          placeholder="Cari order / merek sepatu / layanan..."
          placeholderTextColor={Colors.textLight}
          style={styles.input}
        />

        <View style={styles.filterRow}>
          {STATUS_FILTERS.map((status) => (
            <Button
              key={status}
              title={status}
              onPress={() => handleStatusChange(status)}
              variant={statusFilter === status ? 'primary' : 'outline'}
              size="sm"
            />
          ))}
        </View>
      </Card>

      {/* Profiled List Section */}
      <Profiler id="OrderListProfiler" onRender={handleProfilerRender}>
        {mode === 'after' ? (
          <Card>
            <Text style={styles.listHeader}>
              Optimized FlatList ({visibleItems.length} / {totalCount} tampil)
            </Text>
            <FlatList
              data={visibleItems}
              keyExtractor={keyExtractor}
              renderItem={renderOptimizedItem}
              scrollEnabled={false}
              initialNumToRender={6}
              maxToRenderPerBatch={6}
              windowSize={5}
              removeClippedSubviews={Platform.OS === 'android'}
            />
            {hasMore && (
              <Button
                title="Muat Lebih Banyak (Pagination)"
                onPress={loadMore}
                variant="outline"
                size="sm"
              />
            )}
          </Card>
        ) : (
          <Card>
            <Text style={styles.listHeader}>
              Unoptimized List ({unoptimizedItems.length} semua dirender)
            </Text>
            {unoptimizedItems.map((item) => (
              <UnoptimizedOrderCard
                key={item.id}
                item={item}
                isSelected={selectedId === item.id}
                onSelect={(id) => setSelectedId((prev) => (prev === id ? null : id))}
                showRenderCount
              />
            ))}
          </Card>
        )}
      </Profiler>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: 4,
  },
  summaryCard: {
    backgroundColor: Colors.surface,
  },
  kicker: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    color: Colors.primary,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.text,
    marginTop: 2,
  },
  desc: {
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 4,
    lineHeight: 18,
  },
  modeRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  flexBtn: {
    flex: 1,
  },
  compareRow: {
    flexDirection: 'row',
    gap: 8,
    marginVertical: 12,
  },
  compareBox: {
    flex: 1,
    backgroundColor: Colors.white,
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  compareBoxAfter: {
    backgroundColor: Colors.successLight,
    borderColor: Colors.success,
  },
  compareLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: Colors.danger,
  },
  compareValue: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.text,
    marginTop: 2,
  },
  compareSub: {
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 2,
  },
  hintText: {
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 8,
    lineHeight: 16,
  },
  statsBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  statsText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.text,
  },
  statsRevenue: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.primary,
  },
  input: {
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: Colors.text,
    marginBottom: 10,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  listHeader: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 10,
  },
});

export default RenderingOptimizationDemo;
