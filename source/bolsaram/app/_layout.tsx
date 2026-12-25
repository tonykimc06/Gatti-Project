import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { BolsaramProvider } from '@/store/bolsaramStore';

export default function RootLayout() {
  return (
    <BolsaramProvider>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false }} />
    </BolsaramProvider>
  );
}
