import React from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import RegisterScreen from '@/screens/RegisterScreen';
import useAppNavigation from '@/hooks/useAppNavigation';

export default function RegisterPage() {
  const navigation = useAppNavigation();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#FFFFFF' }} edges={['bottom', 'left', 'right']}>
      <RegisterScreen navigation={navigation} />
    </SafeAreaView>
  );
}
