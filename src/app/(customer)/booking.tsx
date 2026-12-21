import React from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import BookingScreen from '@/screens/BookingScreen';
import useAppNavigation from '@/hooks/useAppNavigation';

export default function BookingPage() {
  const navigation = useAppNavigation();
  return (
    <SafeAreaView style={{ flex: 1 }} edges={['bottom', 'left', 'right']}>
      <BookingScreen navigation={navigation} />
    </SafeAreaView>
  );
}
