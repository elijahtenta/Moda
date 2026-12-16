import { DarkTheme, ThemeProvider } from 'expo-router';
import { Stack } from 'expo-router/stack';
import { StatusBar } from 'expo-status-bar';

import { Opening } from '@/components/opening';
import { colors } from '@/theme';

const theme = { ...DarkTheme, colors: { ...DarkTheme.colors, background: colors.pageTop, card: colors.pageTop, text: colors.text, border: colors.pageTop, primary: colors.pink } };

export default function RootLayout() {
  return (
    <ThemeProvider value={theme}>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.pageTop } }} />
      <Opening name="Moda" logo={require('@/assets/images/logo-tile.png')} background={colors.pageTop} color={colors.text} />
    </ThemeProvider>
  );
}
