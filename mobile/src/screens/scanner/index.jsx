import { Image } from 'expo-image';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Backdrop } from '@/components/backdrop';
import { Segments } from '@/components/ui';
import { colors } from '@/theme';

import { ScanTab } from './scan-tab';
import { TrendsTab } from './trends-tab';

const TABS = [
  { value: 'scan', label: 'Scan a link' },
  { value: 'trends', label: 'Latest trends' },
];

export function Scanner({ startWith }) {
  const [tab, setTab] = useState('scan');
  return (
    <View style={styles.root}>
      <Backdrop />
      <ScrollView contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        <View style={styles.inner}>
          <Image source={require('@/assets/images/logo-tile.png')} style={styles.logo} accessibilityLabel="App logo" />
          <Text style={styles.eyebrow}>Early trend scanner · live TikTok data</Text>
          <Text accessibilityRole="header" style={styles.title}>Moda</Text>
          <Text style={styles.subtitle}>
            Paste a TikTok link to see whether its sound is trending, on the way up, or neither, from numbers read off TikTok itself.
          </Text>
          <Segments options={TABS} value={tab} onChange={setTab} />
          {/* Both stay mounted, so a scan result is still there after a look at the trends. */}
          <View style={tab === 'scan' ? null : styles.hidden}>
            <ScanTab startWith={startWith} />
          </View>
          <View style={tab === 'trends' ? null : styles.hidden}>
            <TrendsTab shown={tab === 'trends'} />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.pageTop },
  content: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 40 },
  inner: { width: '100%', maxWidth: 620, alignSelf: 'center' },
  logo: { width: 64, height: 64, marginBottom: 14 },
  eyebrow: { color: colors.pink, fontSize: 12, letterSpacing: 2.2, textTransform: 'uppercase' },
  title: { color: colors.text, fontSize: 34, lineHeight: 38, fontWeight: '700', marginTop: 8 },
  subtitle: { color: colors.text2, fontSize: 15, lineHeight: 23, marginTop: 10 },
  hidden: { display: 'none' },
});
