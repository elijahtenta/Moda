// Scanning: read what TikTok shows publicly for a pasted link, keep the counts, make the call.

import { commonHashtags, generalGuidance, guidance, movement, soundCall, soundFacts, videoFacts } from './call.js';
import { classify, soundEmbedUrl, soundPageUrl, tagEmbedUrl, tagPageUrl, videoUrl } from './links.js';
import { parseEmbed, parseVideoPage } from './parse.js';
import * as store from './store.js';
import { fetchPage } from './tiktok.js';

const CACHE_SECONDS = 600; // the same link scanned again within ten minutes is answered from the last scan
const TAGS_PER_SCAN = 3;
const STALE_SECONDS = 3 * 3600; // a tracked item is re-read at most every three hours
const REFRESH_SOUNDS = 4;
const REFRESH_TAGS = 3;

const nowSeconds = () => Math.floor(Date.now() / 1000);
const fail = (code, message) => ({ ok: false, error: { code, message } });

const WHY = {
  empty: 'Paste a TikTok link first.',
  'not-a-link': 'That does not look like a link. Paste the link from TikTok\'s Share button, a sound link, or type a hashtag like #dance.',
  'not-tiktok': 'That link is not a TikTok link.',
  'unknown-tiktok-link': 'That TikTok link is not a video, a sound or a hashtag. Paste the link from a video\'s Share button.',
};

function unreachable(reason) {
  if (reason === 'network') return fail('network', 'TikTok could not be reached from the computer running this app. Check its internet connection and try again.');
  if (reason === 'http-404') return fail('gone', 'TikTok says that page does not exist.');
  return fail('blocked', `TikTok did not return the page (${reason}). It may be limiting requests; try again in a few minutes.`);
}

const historyOf = (item, key) => ((item && item.snapshots) || []).filter((s) => s[key] !== null && s[key] !== undefined).map((s) => ({ t: s.t, [key]: s[key] }));

// A hashtag's totals from TikTok's embed, kept, with growth since an earlier scan if there is one.
async function readHashtag(name, now) {
  const page = await fetchPage(tagEmbedUrl(name));
  if (!page.ok) return { name, url: tagPageUrl(name), ok: false, reason: page.reason };
  const embed = parseEmbed(page.html);
  if (embed.status !== 'ok' || embed.info.videoCount === null) return { name, url: tagPageUrl(name), ok: false, reason: embed.status };
  const before = store.read('hashtags', name);
  const earlier = ((before && before.snapshots) || []).filter((s) => now - s.t >= 3600);
  const prev = earlier[earlier.length - 1];
  const item = store.record('hashtags', name, { name }, { t: now, views: embed.info.views, videoCount: embed.info.videoCount });
  let move = null;
  if (prev) {
    const days = (now - prev.t) / 86400;
    move = {
      days,
      videosPerDay: Math.max(0, embed.info.videoCount - prev.videoCount) / days,
      viewsPerDay: embed.info.views !== null && prev.views !== null ? Math.max(0, embed.info.views - prev.views) / days : null,
      pctPerDay: prev.videoCount > 0 ? (Math.max(0, embed.info.videoCount - prev.videoCount) / days / prev.videoCount) * 100 : null,
    };
  }
  return {
    ok: true,
    name,
    url: tagPageUrl(name),
    views: embed.info.views,
    videoCount: embed.info.videoCount,
    move,
    scans: item.snapshots.length,
    top: embed.videos.slice(0, 5).map((v) => ({ id: v.id, url: videoUrl(v.id, v.author), author: v.author, plays: v.plays, ageDays: v.createdAt ? (now - v.createdAt) / 86400 : null })),
  };
}

// A sound from TikTok's embed: its count, its most-played videos, the call, all kept.
async function readSound(id, known, now, scannedVideoId) {
  const page = await fetchPage(soundEmbedUrl(id));
  const embed = page.ok ? parseEmbed(page.html) : { status: 'unreadable' };
  const before = store.read('sounds', id);
  const history = historyOf(before, 'videoCount');
  const title = known.title || (before && before.title) || (embed.status === 'ok' && embed.info.title) || '';
  // The artist named on a video's page is the track's artist; the embed sometimes names the uploader instead.
  const artist = known.artist || (before && before.artist) || (embed.status === 'ok' && embed.info.artist) || '';
  const original = known.original ?? (before ? !!before.original : false);
  const base = { id, url: soundPageUrl(id), title, artist, original };

  if (embed.status !== 'ok') {
    return {
      sound: { ...base, videoCount: null, ageDays: null, top: [], history, tags: [] },
      call: {
        label: 'unknown',
        title: 'Not enough to tell',
        stage: 'unknown',
        basis: 'first-look',
        estimate: true,
        headline: page.ok ? 'TikTok\'s page for this sound could not be read, so there is nothing to judge it by.' : 'TikTok did not return this sound\'s page, so there is nothing to judge it by.',
        evidence: [],
      },
    };
  }

  const sound = { id, title, artist, original, videoCount: embed.info.videoCount };
  const call = soundCall({ sound, sample: embed.videos, history, now, scannedVideoId });
  const facts = soundFacts({ sound, sample: embed.videos, history, now, scannedVideoId });
  const item = store.record(
    'sounds',
    id,
    { title, artist, original, lastCall: { label: call.label, title: call.title, stage: call.stage, headline: call.headline, basis: call.basis, at: now } },
    { t: now, videoCount: embed.info.videoCount, top: embed.videos.map((v) => ({ id: v.id, plays: v.plays, author: v.author })) },
  );
  const { facts: _facts, ...shown } = call;
  return {
    sound: {
      ...base,
      videoCount: embed.info.videoCount,
      ageDays: facts.ageDays,
      perDayLifetime: facts.perDayLifetime,
      top: facts.top.map((v) => ({ id: v.id, url: videoUrl(v.id, v.author), author: v.author, plays: v.plays, ageDays: v.ageDays, playsPerDay: v.playsPerDay, isScanned: v.id === scannedVideoId })),
      history: historyOf(item, 'videoCount'),
      move: facts.move,
      tags: commonHashtags(embed.videos),
    },
    call: shown,
    fullCall: call,
  };
}

async function scanVideo(id, user, now, html) {
  let source = html;
  if (!source) {
    const page = await fetchPage(videoUrl(id, user));
    if (!page.ok) return unreachable(page.reason);
    source = page.html;
  }
  const parsed = parseVideoPage(source);
  if (parsed.status === 'gone') return fail('gone', 'TikTok says this video is private, removed or does not exist, so its numbers cannot be read.');
  if (parsed.status !== 'ok') return fail('blocked', 'TikTok returned the page without the video\'s data. It may be limiting requests; try again in a few minutes.');

  const v = parsed.video;
  const item = store.record(
    'videos',
    v.id,
    { user: v.author.user, desc: v.desc.slice(0, 300), soundId: v.sound ? v.sound.id : null, hashtags: v.hashtags, createdAt: v.createdAt },
    { t: now, ...v.stats },
  );
  const facts = videoFacts(v, now);
  const soundPart = v.sound ? await readSound(v.sound.id, v.sound, now, v.id) : null;

  const hashtags = [];
  for (const name of v.hashtags.slice(0, TAGS_PER_SCAN)) hashtags.push(await readHashtag(name, now));

  return {
    ok: true,
    kind: 'video',
    scannedAt: now,
    video: {
      id: v.id,
      url: videoUrl(v.id, v.author.user),
      user: v.author.user,
      name: v.author.name,
      followers: v.author.followers,
      desc: v.desc,
      createdAt: v.createdAt,
      ageDays: facts.ageDays,
      durationSec: v.durationSec,
      stats: v.stats,
      playsPerDay: facts.playsPerDay,
      per1k: facts.per1k,
      history: historyOf(item, 'plays'),
      allHashtags: v.hashtags,
    },
    sound: soundPart ? soundPart.sound : null,
    call: soundPart ? soundPart.call : null,
    hashtags,
    guidance: guidance({ call: soundPart ? soundPart.fullCall || soundPart.call : null, video: v, facts, tags: soundPart ? soundPart.sound.tags : [] }),
    sources: [
      'Video numbers: TikTok\'s public page for this video.',
      ...(soundPart && soundPart.sound.videoCount !== null ? ['Sound count and its most-played videos: TikTok\'s official embed for the sound.'] : []),
      ...(hashtags.some((h) => h.ok) ? ['Hashtag totals: TikTok\'s official embed for each hashtag.'] : []),
    ],
  };
}

async function scanSound(id, slugTitle, now) {
  const part = await readSound(id, { title: slugTitle || '' }, now, null);
  if (part.sound.videoCount === null) return fail('blocked', part.call.headline);
  return {
    ok: true,
    kind: 'sound',
    scannedAt: now,
    video: null,
    sound: part.sound,
    call: part.call,
    hashtags: [],
    guidance: guidance({ call: part.fullCall, video: null, facts: null, tags: part.sound.tags }),
    sources: ['Sound count and its most-played videos: TikTok\'s official embed for the sound.'],
  };
}

async function scanHashtag(name, now) {
  const tag = await readHashtag(name, now);
  if (!tag.ok) {
    return tag.reason === 'gone' || tag.reason === 'http-404'
      ? fail('gone', `TikTok has no hashtag page for #${name}.`)
      : fail('blocked', `TikTok did not return the page for #${name}. Try again in a few minutes.`);
  }
  return {
    ok: true,
    kind: 'hashtag',
    scannedAt: now,
    video: null,
    sound: null,
    call: null,
    hashtags: [tag],
    guidance: generalGuidance(),
    sources: ['Hashtag totals and its most-played videos: TikTok\'s official embed for the hashtag.'],
  };
}

// Scan whatever was pasted. `force` skips the ten-minute memory of the last scan.
export async function scanLink(input, { force = false } = {}) {
  const now = nowSeconds();
  let what = classify(input);
  let landedHtml = null;
  if (what.kind === 'none') return fail('input', WHY[what.reason] || WHY['not-a-link']);
  if (what.kind === 'creator') return fail('input', `That is @${what.user}'s profile. Paste the link to one of their videos instead.`);

  if (what.kind === 'short') {
    const page = await fetchPage(what.url);
    if (!page.ok) return unreachable(page.reason);
    const landed = classify(page.url);
    if (landed.kind !== 'video') return fail('input', 'That share link does not lead to a video. Paste the link from a video\'s Share button.');
    what = landed;
    landedHtml = page.html; // the redirect ended on the video's page, so it is not fetched again
  }

  const key = what.kind + '-' + (what.id || what.name);
  if (!force) {
    const hit = store.cached(key, now, CACHE_SECONDS);
    if (hit) return { ...hit, fromMemory: true };
  }

  let result;
  if (what.kind === 'video') result = await scanVideo(what.id, what.user, now, landedHtml);
  else if (what.kind === 'sound') result = await scanSound(what.id, what.title, now);
  else result = await scanHashtag(what.name, now);

  if (result.ok) store.cache(key, now, result);
  return result;
}

// What has been scanned so far, ranked by how fast it is moving between scans. With `refresh`,
// the items not read for the longest are read again first (a few at a time).
export async function trends({ refresh = false } = {}) {
  const now = nowSeconds();
  let refreshed = 0;
  if (refresh) {
    const stale = (items) => items.filter((i) => i.snapshots && i.snapshots.length && now - i.snapshots[i.snapshots.length - 1].t >= STALE_SECONDS).sort((a, b) => a.snapshots[a.snapshots.length - 1].t - b.snapshots[b.snapshots.length - 1].t);
    for (const s of stale(store.list('sounds')).slice(0, REFRESH_SOUNDS)) {
      await readSound(s.id, { title: s.title, artist: s.artist, original: s.original }, now, null);
      refreshed++;
    }
    for (const h of stale(store.list('hashtags')).slice(0, REFRESH_TAGS)) {
      await readHashtag(h.name, now);
      refreshed++;
    }
  }

  const sounds = store.list('sounds').map((s) => {
    const shots = s.snapshots || [];
    const last = shots[shots.length - 1];
    const move = last ? movement(shots.slice(0, -1), last.videoCount, last.t) : null;
    return {
      id: s.id,
      url: soundPageUrl(s.id),
      title: s.title || '',
      artist: s.artist || '',
      original: !!s.original,
      videoCount: last ? last.videoCount : null,
      lastSeen: last ? last.t : null,
      scans: shots.length,
      move,
      call: s.lastCall || null,
      history: shots.map((x) => ({ t: x.t, videoCount: x.videoCount })).filter((x) => x.videoCount !== null && x.videoCount !== undefined),
    };
  });
  const hashtags = store.list('hashtags').map((h) => {
    const shots = h.snapshots || [];
    const last = shots[shots.length - 1];
    const earlier = last ? shots.slice(0, -1).filter((x) => last.t - x.t >= 3600) : [];
    const prev = earlier[earlier.length - 1];
    let move = null;
    if (prev) {
      const days = (last.t - prev.t) / 86400;
      const added = Math.max(0, last.videoCount - prev.videoCount);
      move = { days, perDay: added / days, pctPerDay: prev.videoCount > 0 ? (added / days / prev.videoCount) * 100 : null, viewsPerDay: last.views !== null && prev.views !== null ? Math.max(0, last.views - prev.views) / days : null };
    }
    return { name: h.name, url: tagPageUrl(h.name), views: last ? last.views : null, videoCount: last ? last.videoCount : null, lastSeen: last ? last.t : null, scans: shots.length, move };
  });

  // Moving items first, fastest first; then items seen once, newest first.
  const rank = (a, b) => {
    const am = a.move ? a.move.pctPerDay ?? 0 : -1;
    const bm = b.move ? b.move.pctPerDay ?? 0 : -1;
    return bm - am || (b.lastSeen || 0) - (a.lastSeen || 0);
  };
  sounds.sort(rank);
  hashtags.sort(rank);

  return {
    ok: true,
    at: now,
    refreshed,
    sounds,
    hashtags,
    tiktokLists: {
      available: false,
      text:
        'TikTok does not let an app read its own trend lists. Its trend pages (Creative Center, now inside TikTok One) need a signed-in TikTok account, and its data feed answers "no permission" without one. So this list is built from real counts for the sounds and hashtags you scan, not from TikTok\'s chart.',
      link: { label: 'Open TikTok\'s own trend pages', url: 'https://ads.tiktok.com/business/creativecenter/inspiration/popular/music/pc/en' },
    },
    guidance: generalGuidance(),
  };
}
