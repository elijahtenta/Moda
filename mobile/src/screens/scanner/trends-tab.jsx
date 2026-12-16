import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, Card, LinkText, Pill, Sparkline, Stat } from '@/components/ui';
import { ageText, clock, compact, perDay, percent, whole } from '@/format';
import { colors, tabular } from '@/theme';
import { loadTrends } from '@/utils/api';

import { GuidanceCard } from './result';

const open = (url) => Linking.openURL(url).catch(() => undefined);
const since = (seconds, now) => ageText(Math.max(0, (now - seconds) / 86400));

// The sounds and hashtags found by the scans so far, fastest-moving first.
export function TrendsTab({ shown }) {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = async (refresh) => {
    if (busy) return;
    setBusy(true);
    setData(await loadTrends(refresh));
    setBusy(false);
  };

  // Read the list each time the tab is opened, so a scan just made is already in it.
  useEffect(() => {
    if (!shown) return undefined;
    let current = true;
    loadTrends(false).then((answer) => {
      if (current) setData(answer);
    });
    return () => {
      current = false;
    };
  }, [shown]);

  if (!data) {
    return (
      <Card>
        <ActivityIndicator color={colors.pink} />
      </Card>
    );
  }
  if (!data.ok) {
    return (
      <Card>
        <Text style={styles.error}>{data.error ? data.error.message : 'Something went wrong.'}</Text>
        <View style={styles.gap}><Button label="Try again" onPress={() => load(false)} busy={busy} /></View>
      </Card>
    );
  }

  const nothing = !data.sounds.length && !data.hashtags.length;
  const labelled = (label) => data.sounds.filter((s) => s.call && s.call.label === label).length;
  return (
    <View testID="trends">
      <View style={styles.stats}>
        <Stat value={String(data.sounds.length)} label="sounds tracked" />
        <Stat value={String(labelled('rising'))} label="early alerts: on the way up" />
        <Stat value={String(labelled('trending'))} label="trending now" />
      </View>

      <Card title="TikTok's own trend lists">
        <Text style={styles.body}>{data.tiktokLists.text}</Text>
        <LinkText label={data.tiktokLists.link.label} url={data.tiktokLists.link.url} style={styles.gap} />
      </Card>

      <Card title="From your scans: sounds">
        {data.sounds.length ? (
          data.sounds.map((s) => (
            <Pressable key={s.id} accessibilityRole="link" onPress={() => open(s.url)} style={styles.item}>
              <View style={styles.spread}>
                <View style={styles.flex}>
                  <Text style={styles.name} numberOfLines={1}>{s.title || 'Sound'}</Text>
                  <Text style={[styles.meta, tabular]} numberOfLines={1}>
                    {[s.artist ? 'by ' + s.artist : null, s.videoCount !== null ? whole(s.videoCount) + ' videos' : null].filter(Boolean).join(' · ')}
                  </Text>
                </View>
                <Sparkline values={s.history.map((h) => h.videoCount)} width={64} />
              </View>
              <View style={styles.pillRow}>
                {s.call ? <Pill label={s.call.label} text={s.call.title} /> : null}
                <Text style={[styles.move, styles.flex, tabular]}>
                  {s.move
                    ? `${perDay(s.move.perDay)} new videos a day` + (s.move.pctPerDay !== null ? ` (${percent(s.move.pctPerDay)} a day), measured over ${ageText(s.move.days)}` : '')
                    : `Scanned ${since(s.lastSeen, data.at)} ago. A scan at least an hour later gives its growth.`}
                </Text>
              </View>
            </Pressable>
          ))
        ) : (
          <Text style={styles.body}>No sounds yet. Paste a TikTok video link on the Scan tab, and its sound is tracked here.</Text>
        )}
      </Card>

      <Card title="From your scans: hashtags">
        {data.hashtags.length ? (
          data.hashtags.map((h) => (
            <Pressable key={h.name} accessibilityRole="link" onPress={() => open(h.url)} style={styles.item}>
              <Text style={styles.name} numberOfLines={1}>#{h.name}</Text>
              <Text style={[styles.meta, tabular]}>{compact(h.videoCount)} videos · {compact(h.views)} views in total</Text>
              <Text style={[styles.move, tabular]}>
                {h.move
                  ? `${perDay(h.move.perDay)} new videos a day` + (h.move.pctPerDay !== null ? ` (${percent(h.move.pctPerDay)} a day), measured over ${ageText(h.move.days)}` : '')
                  : `Scanned ${since(h.lastSeen, data.at)} ago. A scan at least an hour later gives its growth.`}
              </Text>
            </Pressable>
          ))
        ) : (
          <Text style={styles.body}>No hashtags yet. They are picked up from the videos you scan, or type one like #dance on the Scan tab.</Text>
        )}
      </Card>

      <Card>
        <Text style={styles.small}>
          Every figure here was read from TikTok&apos;s public pages. The list is ranked by growth between scans, fastest first; items without a growth figure yet come last.
          {nothing ? '' : ` Updated at ${clock(data.at)}.`}
        </Text>
        <View style={styles.gap}>
          <Button
            testID="refresh-trends"
            label={nothing ? 'Check again' : 'Re-read the ones not checked for 3 hours'}
            onPress={() => load(!nothing)}
            busy={busy}
          />
        </View>
        {data.refreshed ? <Text style={styles.small}>{data.refreshed} re-read from TikTok just now.</Text> : null}
      </Card>

      <GuidanceCard guidance={data.guidance} title="How to push a trend further" />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  gap: { marginTop: 12 },
  body: { color: colors.text2, fontSize: 14, lineHeight: 21 },
  small: { color: colors.meta, fontSize: 12.5, lineHeight: 18 },
  error: { color: colors.bad, fontSize: 15, lineHeight: 22 },
  item: { paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  spread: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { color: colors.text, fontSize: 15, fontWeight: '600' },
  meta: { color: colors.meta, fontSize: 13, lineHeight: 19, marginTop: 2 },
  pillRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8, flexWrap: 'wrap' },
  move: { color: colors.text2, fontSize: 13, lineHeight: 19, marginTop: 4 },
});
