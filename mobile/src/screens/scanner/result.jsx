import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, Card, LinkText, Pill, Sparkline, Stat, Tag } from '@/components/ui';
import { ageText, clock, compact, perDay, percent, whole } from '@/format';
import { colors, tabular } from '@/theme';

const open = (url) => Linking.openURL(url).catch(() => undefined);

// Everything one scan found: the call, the sound, the video, its hashtags, and what to do.
export function Result({ result, onRescan }) {
  const { call, sound, video, hashtags, guidance } = result;
  return (
    <View testID="scan-result">
      {call ? <CallCard call={call} /> : null}
      {sound ? <SoundCard sound={sound} /> : null}
      {video ? <VideoCard video={video} /> : null}
      {hashtags && hashtags.length ? <HashtagsCard hashtags={hashtags} only={result.kind === 'hashtag'} /> : null}
      {guidance ? <GuidanceCard guidance={guidance} title={call ? 'How to push it further' : 'How TikTok decides what to show'} /> : null}
      <Card>
        <Text style={styles.small}>
          Read from TikTok at {clock(result.scannedAt)}{result.fromMemory ? ' (this link was scanned a few minutes ago, so that scan is shown)' : ''}.
        </Text>
        {result.sources.map((s) => <Text key={s} style={styles.small}>{s}</Text>)}
        <Text style={styles.small}>TikTok rounds large numbers on its public pages.</Text>
        <View style={styles.rescan}><Button testID="rescan" label="Scan again now" onPress={onRescan} /></View>
      </Card>
    </View>
  );
}

function CallCard({ call }) {
  return (
    <Card>
      <View style={styles.pillRow}>
        <Pill label={call.label} text={call.title} />
        <Tag text="Estimate" />
      </View>
      <Text testID="call-headline" style={styles.headline}>{call.headline}</Text>
      {call.evidence.length ? <Text style={styles.sub}>What this rests on</Text> : null}
      {call.evidence.map((line) => (
        <View key={line} style={styles.bulletRow}>
          <Text style={styles.bullet}>•</Text>
          <Text style={[styles.body, styles.flex, tabular]}>{line}</Text>
        </View>
      ))}
      <Text style={styles.small}>
        {call.basis === 'growth'
          ? 'Measured from the change in TikTok\'s count between scans.'
          : 'Judged from a single scan. TikTok publishes no trend score for a sound, so this is an estimate; a second scan later gives a measured growth rate.'}
      </Text>
    </Card>
  );
}

function SoundCard({ sound }) {
  const name = sound.title || 'Sound';
  const counts = sound.history.map((h) => h.videoCount);
  return (
    <Card title="The sound">
      <View style={styles.spread}>
        <View style={styles.flex}>
          <Text style={styles.name} numberOfLines={2}>{name}</Text>
          <Text style={styles.meta} numberOfLines={1}>{[sound.artist ? 'by ' + sound.artist : null, sound.original ? 'a creator\'s own sound' : null].filter(Boolean).join(' · ')}</Text>
        </View>
        <Sparkline values={counts} />
      </View>
      <View style={styles.stats}>
        <Stat value={sound.videoCount === null ? '—' : whole(sound.videoCount)} label="videos use it" />
        <Stat value={sound.ageDays === null ? '—' : ageText(sound.ageDays)} label="since it was made" />
        <Stat
          value={sound.move ? perDay(sound.move.perDay) : sound.perDayLifetime !== undefined && sound.perDayLifetime !== null ? perDay(sound.perDayLifetime) : '—'}
          label={sound.move ? 'new videos a day since last scan' : 'new videos a day, lifetime average'}
        />
      </View>
      {sound.top.length ? (
        <>
          <Text style={styles.sub}>Its most-played videos</Text>
          {sound.top.map((v) => (
            <Pressable key={v.id} accessibilityRole="link" onPress={() => open(v.url)} style={styles.row}>
              <Text style={[styles.rowName, styles.flex]} numberOfLines={1}>@{v.author}{v.isScanned ? '  (the video you scanned)' : ''}</Text>
              <Text style={[styles.rowMeta, tabular]}>{ageText(v.ageDays)} old</Text>
              <Text style={[styles.rowValue, tabular]}>{compact(v.plays)}</Text>
            </Pressable>
          ))}
          <Text style={styles.small}>Plays on the right. Tap a row to open the video in TikTok.</Text>
        </>
      ) : null}
      <LinkText label="Open this sound in TikTok" url={sound.url} style={styles.linkGap} />
    </Card>
  );
}

function VideoCard({ video }) {
  const s = video.stats;
  return (
    <Card title="The video you scanned">
      <Text style={styles.name} numberOfLines={1}>@{video.user}</Text>
      <Text style={styles.meta}>
        {[video.ageDays !== null ? 'posted ' + ageText(video.ageDays) + ' ago' : null, video.durationSec ? video.durationSec + ' seconds long' : null, video.followers !== null ? compact(video.followers) + ' followers' : null].filter(Boolean).join(' · ')}
      </Text>
      {video.desc ? <Text style={[styles.body, styles.descGap]} numberOfLines={3}>{video.desc}</Text> : null}
      <View style={styles.stats}>
        <Stat value={compact(s.plays)} label="plays" />
        <Stat value={compact(video.playsPerDay)} label="plays a day since posting" />
        <Stat value={compact(s.likes)} label="likes" />
        <Stat value={compact(s.comments)} label="comments" />
        <Stat value={compact(s.shares)} label="shares" />
        <Stat value={compact(s.saves)} label="saves" />
      </View>
    </Card>
  );
}

function HashtagsCard({ hashtags, only }) {
  return (
    <Card title={only ? 'The hashtag' : 'Its hashtags'}>
      {hashtags.map((h) => (
        <View key={h.name} style={styles.tagBlock}>
          <Text style={styles.name} onPress={() => open(h.url)}>#{h.name}</Text>
          {h.ok ? (
            <>
              <Text style={[styles.meta, tabular]}>
                {compact(h.videoCount)} videos · {compact(h.views)} views in total
              </Text>
              <Text style={[styles.small, tabular]}>
                {h.move
                  ? `Since the scan ${ageText(h.move.days)} ago: ${perDay(h.move.videosPerDay)} new videos a day` + (h.move.pctPerDay !== null ? ` (${percent(h.move.pctPerDay)} a day)` : '') + '.'
                  : h.scans > 1
                    ? 'The last scan was under an hour ago, too soon to measure growth. Scan again later.'
                    : 'First scan of this hashtag. Scan again later to see how fast it is growing.'}
              </Text>
              {only && h.top && h.top.length ? (
                <>
                  <Text style={styles.sub}>Its most-played videos</Text>
                  {h.top.map((v) => (
                    <Pressable key={v.id} accessibilityRole="link" onPress={() => open(v.url)} style={styles.row}>
                      <Text style={[styles.rowName, styles.flex]} numberOfLines={1}>@{v.author}</Text>
                      <Text style={[styles.rowMeta, tabular]}>{ageText(v.ageDays)} old</Text>
                      <Text style={[styles.rowValue, tabular]}>{compact(v.plays)}</Text>
                    </Pressable>
                  ))}
                </>
              ) : null}
            </>
          ) : (
            <Text style={styles.small}>TikTok did not give totals for this hashtag.</Text>
          )}
        </View>
      ))}
    </Card>
  );
}

export function GuidanceCard({ guidance, title }) {
  return (
    <Card title={title}>
      {guidance.steps.map((step, i) => (
        <View key={step.title} style={styles.step}>
          <Text style={styles.stepTitle}>{i + 1}. {step.title}</Text>
          <Text style={[styles.body, tabular]}>{step.text}</Text>
        </View>
      ))}
      <Text style={styles.small}>{guidance.note}</Text>
      <LinkText label={guidance.source.label} url={guidance.source.url} style={styles.linkGap} />
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pillRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  headline: { color: colors.text, fontSize: 19, lineHeight: 26, fontWeight: '600', marginTop: 12 },
  sub: { color: colors.label, fontSize: 13, fontWeight: '600', marginTop: 16, marginBottom: 6 },
  bulletRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  bullet: { color: colors.pink, fontSize: 14, lineHeight: 21 },
  body: { color: colors.text2, fontSize: 14, lineHeight: 21 },
  small: { color: colors.meta, fontSize: 12.5, lineHeight: 18, marginTop: 8 },
  spread: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { color: colors.text, fontSize: 16, fontWeight: '600' },
  meta: { color: colors.meta, fontSize: 13, lineHeight: 19, marginTop: 3 },
  descGap: { marginTop: 8 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 40, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  rowName: { color: colors.text, fontSize: 14 },
  rowMeta: { color: colors.meta, fontSize: 13 },
  rowValue: { color: colors.text, fontSize: 14, fontWeight: '600', minWidth: 52, textAlign: 'right' },
  linkGap: { marginTop: 12 },
  tagBlock: { marginBottom: 12 },
  step: { marginBottom: 14 },
  stepTitle: { color: colors.text, fontSize: 15, fontWeight: '600', marginBottom: 4 },
  rescan: { marginTop: 12 },
});
