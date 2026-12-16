import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Polyline } from 'react-native-svg';

import { colors, pills, tabular } from '@/theme';

export function Card({ title, children, style }) {
  return (
    <View style={[styles.card, style]}>
      {title ? <Text style={styles.cardTitle}>{title}</Text> : null}
      {children}
    </View>
  );
}

export function Button({ label, onPress, kind = 'soft', disabled, busy, testID }) {
  const primary = kind === 'primary';
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled || !!busy, busy: !!busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [styles.button, primary ? styles.buttonPrimary : null, (disabled || busy) && styles.dim, pressed && styles.pressed]}>
      {busy ? <ActivityIndicator color={primary ? '#1a0716' : colors.buttonText} /> : <Text style={[styles.buttonText, primary ? styles.buttonPrimaryText : null]}>{label}</Text>}
    </Pressable>
  );
}

// The call on a sound.
export function Pill({ label, text }) {
  const p = pills[label] || pills.unknown;
  return (
    <View style={[styles.pill, { backgroundColor: p.bg, borderColor: p.border }]}>
      <Text style={[styles.pillText, { color: p.fg }]}>{text}</Text>
    </View>
  );
}

export function Tag({ text }) {
  return (
    <View style={styles.tag}>
      <Text style={styles.tagText}>{text}</Text>
    </View>
  );
}

// A figure with its label underneath.
export function Stat({ value, label }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, tabular]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{value}</Text>
      <Text style={styles.statLabel} numberOfLines={2}>{label}</Text>
    </View>
  );
}

// A small line of counts over time, drawn only when there are at least two.
export function Sparkline({ values, width = 88, height = 28 }) {
  if (!values || values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const points = values.map((v, i) => `${(i / (values.length - 1)) * (width - 4) + 2},${height - 3 - ((v - min) / span) * (height - 6)}`).join(' ');
  return (
    <Svg width={width} height={height}>
      <Polyline points={points} fill="none" stroke={colors.line} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function LinkText({ label, url, style }) {
  return (
    <Text accessibilityRole="link" onPress={() => Linking.openURL(url).catch(() => undefined)} style={[styles.link, style]}>
      {label}
    </Text>
  );
}

// Two-choice switch at the top of the screen.
export function Segments({ options, value, onChange }) {
  return (
    <View accessibilityRole="tablist" style={styles.segments}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} testID={'tab-' + o.value} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => onChange(o.value)} style={[styles.segment, on && styles.segmentOn]}>
            <Text style={[styles.segmentText, on && styles.segmentTextOn]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card, borderRadius: 24, borderCurve: 'continuous', borderWidth: 1, borderColor: colors.border,
    padding: 16, marginTop: 12, boxShadow: '10px 10px 24px rgba(0,0,0,0.28)',
  },
  cardTitle: { color: colors.label, fontSize: 13, fontWeight: '600', letterSpacing: 0.3, marginBottom: 10 },
  button: {
    minHeight: 46, paddingHorizontal: 16, borderRadius: 18, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.button, borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)',
  },
  buttonPrimary: { backgroundColor: colors.pink, borderColor: colors.pinkBright },
  buttonText: { color: colors.buttonText, fontSize: 15, fontWeight: '600' },
  buttonPrimaryText: { color: '#1a0716' },
  dim: { opacity: 0.45 },
  pressed: { opacity: 0.75 },
  pill: { alignSelf: 'flex-start', borderRadius: 999, borderWidth: 1, paddingVertical: 6, paddingHorizontal: 12 },
  pillText: { fontSize: 13, fontWeight: '700' },
  tag: { alignSelf: 'flex-start', borderRadius: 999, borderWidth: 1, borderColor: colors.border, paddingVertical: 4, paddingHorizontal: 10 },
  tagText: { color: colors.meta, fontSize: 12, fontWeight: '600' },
  stat: { flexGrow: 1, flexBasis: '30%', minWidth: 86, backgroundColor: colors.well, borderRadius: 18, borderCurve: 'continuous', borderWidth: 1, borderColor: colors.border, paddingVertical: 12, paddingHorizontal: 12 },
  statValue: { color: colors.text, fontSize: 22, fontWeight: '700' },
  statLabel: { color: colors.label, fontSize: 12, marginTop: 4 },
  link: { color: colors.pinkBright, fontSize: 14, textDecorationLine: 'underline' },
  segments: { flexDirection: 'row', backgroundColor: colors.field, borderRadius: 18, borderCurve: 'continuous', borderWidth: 1, borderColor: colors.border, padding: 4, marginTop: 18 },
  segment: { flex: 1, minHeight: 40, borderRadius: 14, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  segmentOn: { backgroundColor: colors.button, borderWidth: 1, borderColor: colors.fieldBorder },
  segmentText: { color: colors.meta, fontSize: 14, fontWeight: '600' },
  segmentTextOn: { color: colors.buttonText },
});
