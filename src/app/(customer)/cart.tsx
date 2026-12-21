import React from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import CartScreen from '@/screens/CartScreen';
import useAppNavigation from '@/hooks/useAppNavigation';

export default function CartPage() {
  const navigation = useAppNavigation();
  return (
    <SafeAreaView style={{ flex: 1 }} edges={['bottom', 'left', 'right']}>
      <CartScreen navigation={navigation} />
    </SafeAreaView>
  );
}
