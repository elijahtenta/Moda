import { useLocalSearchParams } from 'expo-router';
import { Stack } from 'expo-router/stack';

import { Scanner } from '@/screens/scanner';

// The one screen. A link can be handed in with ?url=..., which scans it straight away.
export default function ScannerScreen() {
  const { url } = useLocalSearchParams();
  return (
    <>
      <Stack.Screen options={{ title: 'Moda' }} />
      <Scanner startWith={typeof url === 'string' ? url : ''} />
    </>
  );
}
