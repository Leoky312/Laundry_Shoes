import React, { memo, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import Colors from '@/constants/colors';

export interface OrderSummaryItem {
  id: number;
  orderNumber: string;
  status: string;
  totalAmount: number;
  shoeBrand: string;
  serviceName: string;
  pickupDate: string;
}

interface OptimizedOrderCardProps {
  item: OrderSummaryItem;
  isSelected: boolean;
  onSelect: (id: number) => void;
  showRenderCount?: boolean;
}

function getStatusColors(status: string) {
  switch (status) {
    case 'SELESAI':
    case 'SIAP_DIKIRIM':
      return { bg: Colors.successLight, text: Colors.success };
    case 'MENUNGGU':
    case 'DIPROSES':
      return { bg: Colors.warningLight, text: Colors.warning };
    case 'DIBATALKAN':
      return { bg: Colors.dangerLight, text: Colors.danger };
    default:
      return { bg: Colors.primaryLight, text: Colors.primary };
  }
}

const OrderCardBase: React.FC<OptimizedOrderCardProps> = ({
  item,
  isSelected,
  onSelect,
  showRenderCount = true,
}) => {
  const renderCountRef = useRef(0);
  renderCountRef.current += 1;

  const statusStyle = getStatusColors(item.status);

  return (
    <TouchableOpacity
      activeOpacity={0.75}
      onPress={() => onSelect(item.id)}
      style={[styles.card, isSelected && styles.cardSelected]}
    >
      <View style={styles.topRow}>
        <Text style={styles.orderNumber}>{item.orderNumber}</Text>
        <View style={styles.rightBadges}>
          {showRenderCount && (
            <View style={styles.renderBadge}>
              <Text style={styles.renderBadgeText}>
                Renders: {renderCountRef.current}
              </Text>
            </View>
          )}
          <View style={[styles.statusBadge, { backgroundColor: statusStyle.bg }]}>
            <Text style={[styles.statusText, { color: statusStyle.text }]}>
              {item.status}
            </Text>
          </View>
        </View>
      </View>

      <Text style={styles.brandText} numberOfLines={1}>
        {item.shoeBrand} · {item.serviceName}
      </Text>

      <View style={styles.bottomRow}>
        <Text style={styles.dateText}>
          {new Date(item.pickupDate).toLocaleDateString('id-ID')}
        </Text>
        <Text style={styles.amountText}>
          Rp {item.totalAmount.toLocaleString('id-ID')}
        </Text>
      </View>
    </TouchableOpacity>
  );
};

/**
 * Task 2: React.memo prevents re-render when item, isSelected, and onSelect
 * remain unchanged across parent state updates.
 */
export const OptimizedOrderCard = memo(
  OrderCardBase,
  (prev, next) =>
    prev.item.id === next.item.id &&
    prev.item.status === next.item.status &&
    prev.item.totalAmount === next.item.totalAmount &&
    prev.isSelected === next.isSelected &&
    prev.onSelect === next.onSelect &&
    prev.showRenderCount === next.showRenderCount
);

export const UnoptimizedOrderCard = OrderCardBase;

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.white,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 8,
  },
  cardSelected: {
    borderColor: Colors.primary,
    backgroundColor: Colors.surface,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  orderNumber: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
  },
  rightBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  renderBadge: {
    backgroundColor: Colors.surfaceAlt,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 999,
  },
  renderBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.secondaryLight,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '700',
  },
  brandText: {
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 5,
  },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  dateText: {
    fontSize: 11,
    color: Colors.textLight,
  },
  amountText: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.primary,
  },
});

export default OptimizedOrderCard;
