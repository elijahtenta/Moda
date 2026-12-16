// The call on a sound, and what to do about it. Nothing here touches the network.
//
// Everything is worked out from numbers read off TikTok's public pages:
//   - TikTok's own count of videos on the sound;
//   - when the sound was made (its id carries the date);
//   - the sound's most-played videos, how old each is and how many plays it has;
//   - earlier counts kept from previous scans, which give real growth per day.
//
// The cut-off numbers below are judgement calls, not TikTok's. TikTok publishes no trend score
// for a sound, so every call is an estimate and is shown with the figures it rests on.

import { ageText, compact, perDay, plural, whole } from '../format.js';
import { idSeconds } from './parse.js';

const DAY = 86400;
const HOUR = 3600;

export const LABELS = {
  trending: 'Trending now',
  rising: 'On the way up',
  none: 'No sign of a trend',
  unknown: 'Not enough to tell',
};

// Growth between an earlier count and now. The earlier count has to be at least an hour old,
// or a handful of new videos would read as a huge daily rate.
export function movement(history, count, now) {
  if (count === null || count === undefined) return null;
  const earlier = (history || []).filter((h) => h && h.videoCount !== null && h.videoCount !== undefined && now - h.t >= HOUR);
  if (!earlier.length) return null;
  const prev = earlier[earlier.length - 1];
  const days = (now - prev.t) / DAY;
  const added = Math.max(0, count - prev.videoCount);
  const perDay = added / days;
  return { since: prev.t, days, from: prev.videoCount, added, perDay, pctPerDay: prev.videoCount > 0 ? (perDay / prev.videoCount) * 100 : null };
}

// The facts about a sound that the call rests on.
export function soundFacts({ sound, sample, history, now, scannedVideoId }) {
  const made = idSeconds(sound.id) ?? Math.min(...(sample || []).map((v) => v.createdAt).filter(Boolean), now);
  const ageDays = Math.max(0, (now - made) / DAY);
  const count = sound.videoCount ?? null;
  const top = (sample || [])
    .filter((v) => v.createdAt)
    .map((v) => {
      const days = Math.max(0, (now - v.createdAt) / DAY);
      return { ...v, ageDays: days, playsPerDay: v.plays !== null && v.plays !== undefined ? v.plays / Math.max(days, 0.25) : null };
    });
  // The pasted video is left out of the freshness counts: a video cannot be evidence for its own trend.
  const others = top.filter((v) => v.id !== scannedVideoId);
  const creatorsWithin = (days) => new Set(others.filter((v) => v.ageDays <= days).map((v) => v.author || v.id)).size;
  const newest = others.length ? others.reduce((a, b) => (a.ageDays <= b.ageDays ? a : b)) : null;
  return {
    count,
    ageDays,
    perDayLifetime: count !== null ? count / Math.max(ageDays, 1) : null,
    top,
    shown: others.length,
    scannedIsTop: others.length !== top.length,
    recent7: creatorsWithin(7),
    recent14: creatorsWithin(14),
    recent30: creatorsWithin(30),
    creators: new Set(top.map((v) => v.author || v.id)).size,
    otherCreators: new Set(others.map((v) => v.author || v.id)).size,
    newest,
    move: movement(history, count, now),
  };
}

// The call. `basis` says what it rests on: 'growth' (counts from two scans) is the firmer one,
// 'first-look' (one scan) the weaker.
export function soundCall(input) {
  const f = soundFacts(input);
  const { sound } = input;
  const evidence = [];
  const say = (text) => evidence.push(text);

  if (f.count !== null) say(`${plural(f.count, 'video')} use this sound (TikTok's own count).`);
  else say('TikTok did not give a count of videos for this sound.');
  say(`The sound is ${ageText(f.ageDays)} old.`);
  if (f.count !== null && f.ageDays >= 1) say(`Over its whole life that is about ${perDay(f.perDayLifetime)} new videos a day.`);
  if (f.shown) {
    say(
      `${f.scannedIsTop ? 'Leaving out the video you scanned, of' : 'Of'} the ${f.shown} most-played videos TikTok shows for it, ${f.recent7} ${f.recent7 === 1 ? 'is' : 'are'} from the last 7 days and ${f.recent30} from the last 30 days (counting each creator once).`,
    );
    if (f.newest && f.newest.plays !== null) {
      say(`The newest of them is ${ageText(f.newest.ageDays)} old with ${compact(f.newest.plays)} plays (about ${compact(f.newest.playsPerDay)} a day).`);
    }
  }
  if (f.move) {
    say(
      `Since the scan ${ageText(f.move.days)} ago the count went from ${whole(f.move.from)} to ${whole(f.count)}: ${perDay(f.move.perDay)} new videos a day` +
        (f.move.pctPerDay !== null ? ` (${f.move.pctPerDay.toFixed(f.move.pctPerDay < 10 ? 1 : 0)}% a day).` : '.'),
    );
  } else if ((input.history || []).length) {
    say('The last scan of this sound was under an hour ago, which is too soon to measure growth. Scan again in a few hours or tomorrow.');
  } else {
    say('This is the first scan of this sound, so there is no growth figure yet. Scan again in a few hours or tomorrow to measure it.');
  }

  const done = (label, stage, headline, basis) => ({ label, title: LABELS[label], stage, headline, basis, estimate: true, evidence, facts: f });

  if (f.count === null) return done('unknown', 'unknown', 'TikTok gave no video count for this sound, so there is nothing to judge it by.', 'first-look');

  // 1. Real growth between two scans, when there is one.
  if (f.move) {
    const { perDay, pctPerDay, from } = f.move;
    if (perDay >= 1000 || (from >= 20000 && pctPerDay >= 3)) {
      return done('trending', 'peak', `This sound is trending now: about ${compact(perDay)} new videos a day.`, 'growth');
    }
    if (perDay >= 20 && pctPerDay !== null && pctPerDay >= 8) {
      return done('rising', 'early', `This sound is on the way up: ${compact(perDay)} new videos a day and growing ${pctPerDay.toFixed(0)}% a day from a small base. Worth jumping on now.`, 'growth');
    }
    if (from >= 20000 && pctPerDay !== null && pctPerDay < 0.5) {
      return done('none', 'late', 'This was a big sound, but it has all but stopped growing. The wave has passed.', 'growth');
    }
    if (perDay < 5) {
      return done('none', 'none', `No sign of a trend: fewer than five new videos a day since the last scan.`, 'growth');
    }
  }

  // 2. One scan only: judge by the count, the sound's age and how new its most-played videos are.
  const basis = f.move ? 'growth' : 'first-look';
  if (sound.original && f.count < 20 && f.otherCreators <= 1) {
    return done('none', 'none', `No sign of a trend: this is a creator's own sound and only ${plural(f.count, 'video')} use it.`, basis);
  }
  if (f.ageDays <= 14) {
    if (f.count >= 20000 || f.perDayLifetime >= 2000) {
      return done('trending', 'peak', `This sound is trending now: ${compact(f.count)} videos in ${ageText(f.ageDays)}.`, basis);
    }
    if (f.count >= 100 && f.perDayLifetime >= 30) {
      return done('rising', 'early', `This sound is on the way up: ${whole(f.count)} videos in its first ${ageText(f.ageDays)}, and still small. Worth jumping on now.`, basis);
    }
    if (f.count < 20) {
      return f.ageDays <= 3
        ? done('unknown', 'unknown', `Too early to tell: the sound is ${ageText(f.ageDays)} old with ${plural(f.count, 'video')}.`, basis)
        : done('none', 'none', `No sign of a trend: ${plural(f.count, 'video')} in ${ageText(f.ageDays)}.`, basis);
    }
    return done('unknown', 'unknown', `Not enough to tell: ${whole(f.count)} videos in ${ageText(f.ageDays)} is some use, but not a clear rise. Scan again tomorrow.`, basis);
  }
  if (f.count >= 100000 && f.recent30 >= 2) {
    return done('trending', 'peak', `This sound is trending now: ${compact(f.count)} videos, and it is still producing new top videos.`, basis);
  }
  if (f.recent14 >= 2 || f.recent30 >= 3) {
    const fresh = f.recent14 >= 2 ? `${f.recent14} of its most-played videos are from the last two weeks` : `${f.recent30} of its most-played videos are from the last month`;
    const lead = f.ageDays > 90 ? 'This older sound is picking up again' : 'This sound is picking up';
    return done('rising', 'early', `${lead}: ${fresh}. Worth jumping on while it climbs.`, basis);
  }
  if (f.shown && f.recent30 === 0) {
    return done('none', f.count >= 20000 ? 'late' : 'none', 'No sign of a trend right now: none of its most-played videos are from the last month.', basis);
  }
  return done('unknown', 'unknown', 'Not enough to tell: a recent top video or two is not yet a trend. Scan again tomorrow to see whether the count is climbing.', basis);
}

// The scanned video's own numbers, per day and per thousand plays.
export function videoFacts(video, now) {
  const s = video.stats || {};
  const ageDays = video.createdAt ? Math.max(0, (now - video.createdAt) / DAY) : null;
  const per1k = (n) => (s.plays && n !== null && n !== undefined ? (n / s.plays) * 1000 : null);
  return {
    ageDays,
    playsPerDay: s.plays !== null && s.plays !== undefined && ageDays !== null ? s.plays / Math.max(ageDays, 0.25) : null,
    per1k: { likes: per1k(s.likes), comments: per1k(s.comments), shares: per1k(s.shares), saves: per1k(s.saves) },
  };
}

// Hashtags the sound's most-played videos use, most common first.
export function commonHashtags(sample, limit = 6) {
  const counts = new Map();
  for (const v of sample || []) {
    for (const m of String(v.desc || '').matchAll(/#([\p{L}\p{N}_]+)/gu)) {
      const tag = m[1].toLowerCase();
      counts.set(tag, (counts.get(tag) || 0) + 1);
    }
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([tag, uses]) => ({ tag, uses }));
}

export const GUIDANCE_SOURCE = {
  label: 'TikTok: How TikTok recommends videos #ForYou',
  url: 'https://newsroom.tiktok.com/en-us/how-tiktok-recommends-videos-for-you',
};
export const GUIDANCE_NOTE =
  'This is guidance, not inside knowledge and not a guarantee. It follows what TikTok has said publicly about how it recommends videos, applied to the numbers above. The "low" and "high" marks are rules of thumb, not TikTok figures.';

// Rules of thumb for what counts as low, per thousand plays. Not TikTok's numbers.
const LOW = { likes: 30, comments: 1, shares: 2, saves: 2 };

// What to do about it: steps tied to where the sound is and to the scanned video's own numbers.
export function guidance({ call, video, facts, tags }) {
  const steps = [];
  const count = call && call.facts ? call.facts.count : null;

  if (call) {
    if (call.label === 'rising') {
      steps.push({
        title: 'Post on this sound now',
        text:
          `The sound is still small${count !== null ? ` (${whole(count)} videos)` : ''}, which is when a new video has the most room to be shown. ` +
          'Post within the next day or two, and post more than one take: each video gets its own chance.',
      });
    } else if (call.label === 'trending') {
      steps.push({
        title: 'Join it, but bring a twist',
        text:
          `The sound is already big${count !== null ? ` (${compact(count)} videos)` : ''}, so a straight copy of the top videos will be lost among them. ` +
          'Keep the moment people recognise in the first second, then change one thing: the setting, the punchline, or who it is about.',
      });
    } else if (call.label === 'none') {
      steps.push({
        title: call.stage === 'late' ? 'The wave has passed' : 'Do not count on this sound for reach',
        text:
          'The sound itself is not pulling new videos right now, so using it will not carry a video. ' +
          'Use it only if it suits the idea, and put the effort into the idea and its first seconds.',
      });
    } else {
      steps.push({
        title: 'Check again before you commit',
        text: 'It is too early to call. Scan this link again in a few hours or tomorrow: the app keeps today\'s count and will show how fast the sound is growing.',
      });
    }
  }

  const duration = video && video.durationSec;
  steps.push({
    title: 'Win the first second and get watched to the end',
    text:
      'TikTok says watching a video to the end is a strong signal, stronger than where the viewer is. Open on the moment that matches the hook of the sound, cut anything slow, and end so it loops cleanly into the start. ' +
      (duration ? `This video runs ${whole(duration)} seconds${duration > 30 ? '; a trend video usually works better shorter than that.' : '.'}` : ''),
  });

  if (video && facts && facts.per1k.likes !== null) {
    const p = facts.per1k;
    const fmt = (n) => (n >= 10 ? n.toFixed(0) : n.toFixed(1));
    const low = ['shares', 'saves', 'comments', 'likes'].filter((k) => p[k] !== null && p[k] < LOW[k]);
    const fixes = {
      shares: 'give people a reason to send it to someone (a joke about a type of friend, a "this is you" moment)',
      saves: 'give people a reason to keep it (a step, a list, something to try later)',
      comments: 'ask one easy question in the caption or on screen, and answer the first comments quickly',
      likes: 'tighten the opening: low likes against plays usually means people left before the payoff',
    };
    steps.push({
      title: 'Earn shares, saves and comments',
      text:
        `Per 1,000 plays this video gets ${fmt(p.likes)} likes, ${fmt(p.comments ?? 0)} comments, ${fmt(p.shares ?? 0)} shares and ${fmt(p.saves ?? 0)} saves. ` +
        'TikTok says it weighs interactions such as likes, shares and comments when deciding who else to show a video to; a save is the same kind of signal. ' +
        (low.length ? `The low ${low.length === 1 ? 'one here is' : 'ones here are'} ${low.join(' and ')}: ${low.map((k) => fixes[k]).join('; ')}.` : 'None of these is low for this video; keep doing what earned them.'),
    });
  } else {
    steps.push({
      title: 'Earn shares, saves and comments',
      text: 'TikTok says it weighs interactions such as likes, shares and comments when deciding who else to show a video to; a save is the same kind of signal. Build in a reason to send the video to a friend or to keep it, and ask one easy question to draw comments.',
    });
  }

  steps.push({
    title: 'Say what the video is in the caption and hashtags',
    text:
      'TikTok reads the caption, the sound and the hashtags to work out who a video is for. ' +
      (tags && tags.length
        ? `The most-played videos on this sound use ${tags.slice(0, 5).map((t) => '#' + t.tag).join(' ')}. Use the ones that truly fit your video, plus two or three that say what it is about. `
        : 'Use two or three hashtags that say what the video is about, plus the trend\'s own tag if it has one. ') +
      'Piles of unrelated tags do not help.',
  });

  steps.push({
    title: 'A small account can still ride it',
    text: 'TikTok says follower count is not a direct factor in what it recommends, and neither is having had a hit before. What counts is how people respond to this one video.',
  });

  return { steps, note: GUIDANCE_NOTE, source: GUIDANCE_SOURCE };
}

// The same principles, for when no video has been scanned.
export function generalGuidance() {
  return guidance({ call: null, video: null, facts: null, tags: [] });
}
