import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { ageText, compact, perDay, percent } from '../format.js';
import { commonHashtags, guidance, movement, soundCall, videoFacts } from './call.js';
import { classify, firstUrl, isTikTokHost } from './links.js';
import { hashtagsIn, idSeconds, parseEmbed, parseVideoPage } from './parse.js';

const fixture = (name) => fs.readFileSync(new URL('./fixtures/' + name, import.meta.url), 'utf8');
const DAY = 86400;

// ---- links -------------------------------------------------------------------------------

test('only tiktok.com and its subdomains count as TikTok', () => {
  assert.equal(isTikTokHost('www.tiktok.com'), true);
  assert.equal(isTikTokHost('vm.tiktok.com'), true);
  assert.equal(isTikTokHost('tiktok.com'), true);
  assert.equal(isTikTokHost('tiktok.com.evil.example'), false);
  assert.equal(isTikTokHost('nottiktok.com'), false);
});

test('the link is found inside pasted share text', () => {
  assert.equal(firstUrl('Check this out! https://vm.tiktok.com/ZMabc123/ 🔥'), 'https://vm.tiktok.com/ZMabc123/');
  assert.equal(firstUrl('www.tiktok.com/@a/video/7718052614205656334.'), 'https://www.tiktok.com/@a/video/7718052614205656334');
  assert.equal(firstUrl('no link here'), null);
});

test('video, photo, share, sound, hashtag and profile links are told apart', () => {
  assert.deepEqual(classify('https://www.tiktok.com/@charlidamelio/video/7718052614205656334?is_from_webapp=1'), { kind: 'video', id: '7718052614205656334', user: 'charlidamelio' });
  assert.deepEqual(classify('https://www.tiktok.com/@someone/photo/7718052614205656334'), { kind: 'video', id: '7718052614205656334', user: 'someone' });
  assert.deepEqual(classify('https://m.tiktok.com/v/7718052614205656334.html'), { kind: 'video', id: '7718052614205656334', user: null });
  assert.deepEqual(classify('https://vm.tiktok.com/ZMabc123/'), { kind: 'short', url: 'https://vm.tiktok.com/ZMabc123/' });
  assert.deepEqual(classify('https://vt.tiktok.com/ZSabc123/'), { kind: 'short', url: 'https://vt.tiktok.com/ZSabc123/' });
  assert.deepEqual(classify('https://www.tiktok.com/t/ZTabc123/'), { kind: 'short', url: 'https://www.tiktok.com/t/ZTabc123/' });
  assert.deepEqual(classify('https://www.tiktok.com/music/original-sound-7038975474969627393'), { kind: 'sound', id: '7038975474969627393', title: 'original sound' });
  assert.deepEqual(classify('https://www.tiktok.com/tag/Dance'), { kind: 'hashtag', name: 'dance' });
  assert.deepEqual(classify('#DanceChallenge'), { kind: 'hashtag', name: 'dancechallenge' });
  assert.deepEqual(classify('https://www.tiktok.com/@charlidamelio'), { kind: 'creator', user: 'charlidamelio' });
});

test('anything that is not a TikTok link is refused, with the reason', () => {
  assert.deepEqual(classify(''), { kind: 'none', reason: 'empty' });
  assert.deepEqual(classify('hello there'), { kind: 'none', reason: 'not-a-link' });
  assert.deepEqual(classify('https://example.com/@a/video/7718052614205656334'), { kind: 'none', reason: 'not-tiktok' });
  assert.deepEqual(classify('https://www.tiktok.com/explore'), { kind: 'none', reason: 'unknown-tiktok-link' });
});

// ---- reading TikTok's pages --------------------------------------------------------------

test('a TikTok id gives the time it was made, within a minute of the posting time on the page', () => {
  assert.equal(idSeconds('7718052614205656334'), 1796999157);
  assert.ok(Math.abs(idSeconds('7718052614205656334') - 1796999205) < 120); // 1796999205 is the page's createTime
  assert.equal(idSeconds('not-an-id'), null);
});

test('hashtags are read out of a caption once each, lower-cased', () => {
  assert.deepEqual(hashtagsIn('Roni is back #Dance #flipbook #dance'), ['dance', 'flipbook']);
});

test('a public video page gives the video, its numbers and its sound', () => {
  const r = parseVideoPage(fixture('video-ok.html'));
  assert.equal(r.status, 'ok');
  assert.equal(r.video.id, '7718052614205656334');
  assert.equal(r.video.author.user, 'charlidamelio');
  assert.equal(r.video.author.followers, 160800000);
  assert.equal(r.video.createdAt, 1796999205);
  assert.equal(r.video.durationSec, 7);
  assert.deepEqual(r.video.stats, { plays: 14000000, likes: 3300000, comments: 4594, shares: 23100, saves: 54497 });
  assert.deepEqual(r.video.sound, { id: '7038975474969627393', title: 'оригинальный звук', artist: 'meowllilq', original: true });
});

test('a private or removed video is reported as gone, with TikTok\'s code', () => {
  const r = parseVideoPage(fixture('video-gone.html'));
  assert.equal(r.status, 'gone');
  assert.equal(r.code, 10204);
});

test('a page without the data is unreadable, not an error', () => {
  assert.deepEqual(parseVideoPage('<html><body>Please verify you are human</body></html>'), { status: 'unreadable' });
  assert.deepEqual(parseEmbed('<html></html>'), { status: 'unreadable' });
  assert.deepEqual(parseVideoPage('<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__">{broken</script>'), { status: 'unreadable' });
});

test('a sound embed gives TikTok\'s count of videos on the sound and its most-played videos', () => {
  const r = parseEmbed(fixture('sound-embed.html'));
  assert.equal(r.status, 'ok');
  assert.equal(r.kind, 'sound');
  assert.equal(r.info.id, '7038975474969627393');
  assert.equal(r.info.artist, 'meowllilq');
  assert.equal(r.info.videoCount, 1421);
  assert.equal(r.videos.length, 7);
  assert.deepEqual({ id: r.videos[0].id, plays: r.videos[0].plays, author: r.videos[0].author }, { id: '7038975475800231170', plays: 2500000, author: 'meowllilq' });
  assert.equal(r.videos[1].createdAt, 1796999157);
});

test('a hashtag embed gives the hashtag\'s total views and videos', () => {
  const r = parseEmbed(fixture('hashtag-embed.html'));
  assert.equal(r.status, 'ok');
  assert.equal(r.kind, 'hashtag');
  assert.equal(r.info.views, 1932781661971);
  assert.equal(r.info.videoCount, 156537704);
  assert.equal(r.videos.length, 10);
});

test('a creator embed lists the creator\'s videos', () => {
  const r = parseEmbed(fixture('creator-embed.html'));
  assert.equal(r.kind, 'creator');
  assert.equal(r.videos.length, 10);
  assert.equal(r.videos[0].author, 'charlidamelio');
});

// ---- the call ----------------------------------------------------------------------------

const NOW = 1797400000;
const soundMade = (daysAgo) => String((BigInt(Math.round(NOW - daysAgo * DAY)) << 32n) + 5n); // an id made that long ago
const clip = (daysAgo, plays, author) => ({ id: soundMade(daysAgo), plays, author, createdAt: Math.round(NOW - daysAgo * DAY), desc: '' });

test('numbers are shortened the way TikTok shortens them', () => {
  assert.equal(compact(1932781661971), '1.9T');
  assert.equal(compact(156537704), '156.5M');
  assert.equal(compact(14000000), '14M');
  assert.equal(compact(526800), '527K');
  assert.equal(compact(1421), '1.4K');
  assert.equal(compact(61), '61');
  assert.equal(compact(null), '—');
  assert.equal(perDay(0.42), '0.4');
  assert.equal(perDay(180), '180');
  assert.equal(percent(12.7), '13%');
  assert.equal(percent(2.44), '2.4%');
});

test('ages read naturally', () => {
  assert.equal(ageText(0.5), '12 hours');
  assert.equal(ageText(1), '1 day');
  assert.equal(ageText(18.2), '18 days');
  assert.equal(ageText(400), '13 months');
  assert.equal(ageText(1834), '5 years');
});

test('growth needs an earlier count at least an hour old', () => {
  assert.equal(movement([], 100, NOW), null);
  assert.equal(movement([{ t: NOW - 600, videoCount: 90 }], 100, NOW), null);
  const m = movement([{ t: NOW - 2 * DAY, videoCount: 1000 }], 1400, NOW);
  assert.equal(m.added, 400);
  assert.equal(m.perDay, 200);
  assert.equal(m.pctPerDay, 20);
});

test('a count that went down is treated as no growth, not negative growth', () => {
  assert.equal(movement([{ t: NOW - DAY, videoCount: 1000 }], 990, NOW).perDay, 0);
});

test('a small sound adding videos fast between two scans is on the way up', () => {
  const c = soundCall({
    sound: { id: soundMade(40), title: 'x', original: false, videoCount: 1400 },
    sample: [clip(40, 900000, 'a'), clip(3, 400000, 'b')],
    history: [{ t: NOW - 2 * DAY, videoCount: 1000 }],
    now: NOW,
  });
  assert.equal(c.label, 'rising');
  assert.equal(c.stage, 'early');
  assert.equal(c.basis, 'growth');
  assert.equal(c.estimate, true);
  assert.ok(c.evidence.some((e) => e.includes('from 1,000 to 1,400')));
});

test('a sound adding thousands of videos a day is trending now', () => {
  const c = soundCall({
    sound: { id: soundMade(20), title: 'x', original: false, videoCount: 260000 },
    sample: [clip(18, 9000000, 'a')],
    history: [{ t: NOW - DAY, videoCount: 240000 }],
    now: NOW,
  });
  assert.equal(c.label, 'trending');
  assert.equal(c.basis, 'growth');
});

test('a big sound that has stopped growing is called as passed', () => {
  const c = soundCall({
    sound: { id: soundMade(300), title: 'x', original: false, videoCount: 500100 },
    sample: [clip(280, 90000000, 'a'), clip(20, 2000000, 'b'), clip(10, 1000000, 'c')],
    history: [{ t: NOW - DAY, videoCount: 500000 }],
    now: NOW,
  });
  assert.equal(c.label, 'none');
  assert.equal(c.stage, 'late');
});

test('first look at a young sound: big is trending, small but quick is on the way up, tiny is too early', () => {
  const young = (count, days) => soundCall({ sound: { id: soundMade(days), title: 'x', original: false, videoCount: count }, sample: [clip(days, 50000, 'a'), clip(1, 20000, 'b')], history: [], now: NOW });
  assert.equal(young(45000, 6).label, 'trending');
  assert.equal(young(600, 5).label, 'rising');
  assert.equal(young(8, 2).label, 'unknown');
  assert.equal(young(8, 10).label, 'none');
  assert.equal(young(600, 5).basis, 'first-look');
});

test('first look at an older sound goes by how new its most-played videos are', () => {
  const old = (sample, count = 1421) => soundCall({ sound: { id: soundMade(1834), title: 'x', original: true, videoCount: count }, sample, history: [], now: NOW });
  // the real case from the fixture: a five-year-old sound with two fresh top videos from different creators
  assert.equal(old([clip(1834, 2500000, 'meowllilq'), clip(4.2, 14000000, 'charlidamelio'), clip(326, 2700000, 'c'), clip(1.7, 526800, 'd')]).label, 'rising');
  assert.equal(old([clip(1834, 2500000, 'meowllilq'), clip(326, 2700000, 'c'), clip(394, 662900, 'e')]).label, 'none');
  assert.equal(old([clip(1834, 2500000, 'meowllilq'), clip(4.2, 14000000, 'charlidamelio'), clip(326, 2700000, 'c')]).label, 'unknown');
  assert.equal(old([clip(900, 2500000, 'a'), clip(12, 14000000, 'b'), clip(20, 2700000, 'c')], 450000).label, 'trending');
});

test('the pasted video is not counted as evidence for its own trend', () => {
  const charli = clip(4.2, 14000000, 'charlidamelio');
  const base = { sound: { id: soundMade(1834), title: 'x', original: true, videoCount: 1421 }, history: [], now: NOW };
  // with it counted there would be two fresh top videos; without it there is one
  const c = soundCall({ ...base, sample: [clip(1834, 2500000, 'meowllilq'), charli, clip(326, 2700000, 'c'), clip(1.7, 526800, 'd')], scannedVideoId: charli.id });
  assert.equal(c.label, 'unknown');
  assert.ok(c.evidence.some((e) => e.startsWith('Leaving out the video you scanned')));
  // the real sample: three other creators' top videos from the last month on a five-year-old sound
  const real = soundCall({ ...base, sample: [clip(1834, 2500000, 'meowllilq'), charli, clip(326, 2700000, 'c'), clip(22.2, 1300000, 'e'), clip(18.2, 726600, 'f'), clip(394, 662900, 'g'), clip(1.7, 526800, 'd')], scannedVideoId: charli.id });
  assert.equal(real.label, 'rising');
  assert.ok(real.headline.includes('3 of its most-played videos are from the last month'));
});

test('two fresh top videos from the same creator do not make a trend', () => {
  const c = soundCall({ sound: { id: soundMade(400), title: 'x', original: false, videoCount: 900 }, sample: [clip(400, 100000, 'a'), clip(2, 80000, 'b'), clip(3, 70000, 'b')], history: [], now: NOW });
  assert.equal(c.label, 'unknown');
});

test('a creator\'s own sound that hardly anyone else used shows no trend', () => {
  const c = soundCall({ sound: { id: soundMade(5), title: 'original sound', original: true, videoCount: 11 }, sample: [clip(5, 741700, 'tiktok'), clip(1, 8632, 'other')], history: [], now: NOW, scannedVideoId: soundMade(5) });
  assert.equal(c.label, 'none');
});

test('every call says it is an estimate and lists what it rests on', () => {
  const c = soundCall({ sound: { id: soundMade(5), title: 'x', original: false, videoCount: 600 }, sample: [clip(5, 5000, 'a')], history: [], now: NOW });
  assert.equal(c.estimate, true);
  assert.ok(c.evidence.length >= 3);
  assert.ok(c.evidence[0].startsWith('600 videos use this sound'));
  assert.ok(c.evidence.some((e) => e.includes('first scan')));
  const again = soundCall({ sound: { id: soundMade(5), title: 'x', original: false, videoCount: 600 }, sample: [clip(5, 5000, 'a')], history: [{ t: NOW - 900, videoCount: 598 }], now: NOW });
  assert.ok(again.evidence.some((e) => e.includes('under an hour ago')));
});

test('a video\'s own numbers are worked out per day and per thousand plays', () => {
  const f = videoFacts({ createdAt: NOW - 4 * DAY, stats: { plays: 14000000, likes: 3300000, comments: 4594, shares: 23100, saves: 54497 } }, NOW);
  assert.equal(f.ageDays, 4);
  assert.equal(f.playsPerDay, 3500000);
  assert.equal(Math.round(f.per1k.likes), 236);
  assert.equal(f.per1k.shares.toFixed(2), '1.65');
});

test('hashtags used by a sound\'s top videos are counted, most common first', () => {
  assert.deepEqual(commonHashtags([{ desc: '#dance #fyp' }, { desc: 'ok #Dance' }, { desc: '' }]), [{ tag: 'dance', uses: 2 }, { tag: 'fyp', uses: 1 }]);
});

test('guidance follows the stage of the sound and the video\'s weak spots', () => {
  const video = { durationSec: 7, stats: { plays: 14000000, likes: 3300000, comments: 4594, shares: 23100, saves: 54497 } };
  const facts = videoFacts({ ...video, createdAt: NOW - 4 * DAY }, NOW);
  const rising = guidance({ call: { label: 'rising', stage: 'early', facts: { count: 1421 } }, video, facts, tags: [{ tag: 'dance', uses: 2 }] });
  assert.equal(rising.steps[0].title, 'Post on this sound now');
  assert.ok(rising.steps.some((s) => s.text.includes('#dance')));
  const weak = rising.steps.find((s) => s.title.startsWith('Earn'));
  assert.ok(weak.text.includes('shares') && weak.text.includes('comments')); // 1.65 shares and 0.33 comments per 1,000 plays
  assert.ok(rising.note.includes('not a guarantee'));
  assert.equal(guidance({ call: { label: 'trending', stage: 'peak', facts: { count: 260000 } }, video, facts, tags: [] }).steps[0].title, 'Join it, but bring a twist');
  assert.equal(guidance({ call: { label: 'none', stage: 'late', facts: { count: 500000 } }, video, facts, tags: [] }).steps[0].title, 'The wave has passed');
  assert.equal(guidance({ call: { label: 'unknown', stage: 'unknown', facts: { count: 8 } }, video, facts, tags: [] }).steps[0].title, 'Check again before you commit');
});

// ---- what is kept between scans ----------------------------------------------------------

test('counts are kept per item, and a second count within ten minutes is not added', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trend-store-'));
  process.env.TREND_DATA_DIR = dir;
  const store = await import('./store.js');
  store.record('sounds', '123', { title: 'a' }, { t: 1000, videoCount: 10 });
  store.record('sounds', '123', { title: 'b' }, { t: 1300, videoCount: 12 });
  store.record('sounds', '123', { title: 'b' }, { t: 9000, videoCount: 30 });
  const item = store.read('sounds', '123');
  assert.equal(item.title, 'b');
  assert.equal(item.firstSeen, 1000);
  assert.deepEqual(item.snapshots, [{ t: 1000, videoCount: 10 }, { t: 9000, videoCount: 30 }]);
  assert.equal(store.list('sounds').length, 1);
  assert.equal(store.read('sounds', 'missing'), null);
  store.cache('video-1', 5000, { ok: true });
  assert.deepEqual(store.cached('video-1', 5300, 600), { ok: true });
  assert.equal(store.cached('video-1', 6000, 600), null);
  fs.rmSync(dir, { recursive: true, force: true });
  delete process.env.TREND_DATA_DIR;
});
