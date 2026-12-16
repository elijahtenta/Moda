import * as Clipboard from 'expo-clipboard';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button, Card } from '@/components/ui';
import { colors } from '@/theme';
import { scan } from '@/utils/api';

import { Result } from './result';

// Paste a link, scan it, read the result.
export function ScanTab({ startWith }) {
  const [text, setText] = useState(startWith || '');
  const [busy, setBusy] = useState(!!startWith); // a link handed in with the address is scanned on arrival
  const [result, setResult] = useState(null);
  const started = useRef(false);

  const run = async (link, force) => {
    const value = (link ?? text).trim();
    if (!value || busy) return;
    setBusy(true);
    const answer = await scan(value, force);
    setResult(answer);
    setBusy(false);
  };

  useEffect(() => {
    if (!startWith || started.current) return;
    started.current = true;
    scan(startWith, false).then((answer) => {
      setResult(answer);
      setBusy(false);
    });
  }, [startWith]);

  const paste = async () => {
    try {
      const copied = await Clipboard.getStringAsync();
      if (copied) setText(copied.trim());
    } catch (error) {
      console.error('[scanner] could not read the clipboard:', String(error));
    }
  };

  return (
    <>
      <Card>
        <TextInput
          testID="link-input"
          value={text}
          onChangeText={setText}
          placeholder="Paste a TikTok video link"
          placeholderTextColor={colors.meta}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          returnKeyType="search"
          onSubmitEditing={() => run()}
          editable={!busy}
          style={styles.input}
        />
        <View style={styles.buttons}>
          <View style={styles.side}><Button testID="paste" label="Paste" onPress={paste} disabled={busy} /></View>
          <View style={styles.main}><Button testID="scan" kind="primary" label="Scan" onPress={() => run()} disabled={!text.trim()} busy={busy} /></View>
        </View>
        <Text style={styles.hint}>
          Use the link from a video&apos;s Share button. A sound link or a hashtag like #dance works too.
        </Text>
      </Card>

      {busy ? (
        <Card>
          <View style={styles.reading}>
            <ActivityIndicator color={colors.pink} />
            <Text style={styles.readingText}>Reading TikTok: the video, its sound and its hashtags. This takes a few seconds.</Text>
          </View>
        </Card>
      ) : null}

      {!busy && result && !result.ok ? (
        <Card>
          <Text testID="scan-error" style={styles.error}>{result.error ? result.error.message : 'Something went wrong.'}</Text>
        </Card>
      ) : null}

      {!busy && result && result.ok ? <Result result={result} onRescan={() => run(text, true)} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: 50, borderRadius: 18, borderCurve: 'continuous', borderWidth: 1, borderColor: colors.fieldBorder, backgroundColor: colors.field,
    color: colors.text, fontSize: 15, paddingHorizontal: 14, paddingVertical: 12,
  },
  buttons: { flexDirection: 'row', gap: 10, marginTop: 10 },
  side: { flex: 1 },
  main: { flex: 2 },
  hint: { color: colors.meta, fontSize: 13, lineHeight: 19, marginTop: 10 },
  reading: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  readingText: { color: colors.text2, fontSize: 14, lineHeight: 20, flex: 1 },
  error: { color: colors.bad, fontSize: 15, lineHeight: 22 },
});
