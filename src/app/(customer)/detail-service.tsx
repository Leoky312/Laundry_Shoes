import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import DetailServiceScreen from '@/screens/DetailServiceScreen';
import useAppNavigation from '@/hooks/useAppNavigation';

export default function DetailServicePage() {
  const navigation = useAppNavigation();
  const params = useLocalSearchParams();

  return (
    <SafeAreaView style={{ flex: 1 }} edges={['bottom', 'left', 'right']}>
      <DetailServiceScreen
        navigation={navigation}
        route={{ params }}
      />
    </SafeAreaView>
  );
}
