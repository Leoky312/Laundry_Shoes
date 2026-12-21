import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import OrderTrackingScreen from '@/screens/OrderTrackingScreen';
import useAppNavigation from '@/hooks/useAppNavigation';

export default function OrderTrackingPage() {
  const navigation = useAppNavigation();
  const params = useLocalSearchParams();

  return (
    <SafeAreaView style={{ flex: 1 }} edges={['bottom', 'left', 'right']}>
      <OrderTrackingScreen
        navigation={navigation}
        route={{ params }}
      />
    </SafeAreaView>
  );
}
