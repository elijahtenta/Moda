// Reading TikTok's own public pages. Nothing here touches the network.
//
// Two kinds of page are read:
//   - a video's page, which carries the video's numbers, its sound and its hashtags;
//   - TikTok's official embeds for a sound, a hashtag or a creator, which carry a total and the
//     most-played videos.

function scriptJson(html, id) {
  const m = String(html || '').match(new RegExp('<script[^>]*\\bid="' + id + '"[^>]*>([\\s\\S]*?)</script>'));
  if (!m) return null;
  try {
    return JSON.parse(m[1]);
  } catch {
    return null;
  }
}

const num = (v) => {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

// A TikTok id (of a video or a sound) starts with the second it was made.
export function idSeconds(id) {
  try {
    const s = Number(BigInt(String(id)) >> 32n);
    return s > 1.4e9 && s < 4e9 ? s : null;
  } catch {
    return null;
  }
}

export function hashtagsIn(text) {
  const out = [];
  for (const m of String(text || '').matchAll(/#([\p{L}\p{N}_]+)/gu)) {
    const tag = m[1].toLowerCase();
    if (!out.includes(tag)) out.push(tag);
  }
  return out;
}

// A video's page.
//   { status: 'ok', video }        the video is public
//   { status: 'gone', code }       TikTok says it is private, removed or does not exist
//   { status: 'unreadable' }       the page did not carry the data (blocked, or the page changed)
export function parseVideoPage(html) {
  const data = scriptJson(html, '__UNIVERSAL_DATA_FOR_REHYDRATION__');
  const detail = data && data.__DEFAULT_SCOPE__ && data.__DEFAULT_SCOPE__['webapp.video-detail'];
  if (!detail) return { status: 'unreadable' };
  const item = detail.itemInfo && detail.itemInfo.itemStruct;
  if (detail.statusCode !== 0 || !item || !item.id) {
    return { status: 'gone', code: detail.statusCode ?? null, message: detail.statusMsg || '' };
  }

  // statsV2 has the exact figures as text; stats has them as numbers, sometimes rounded.
  const exact = item.statsV2 || {};
  const rounded = item.stats || {};
  const stat = (key) => num(exact[key]) ?? num(rounded[key]);
  const music = item.music || {};
  const author = item.author || {};
  const authorStats = item.authorStatsV2 || item.authorStats || {};

  const tags = [];
  for (const c of item.challenges || []) {
    const t = String((c && c.title) || '').toLowerCase();
    if (t && !tags.includes(t)) tags.push(t);
  }
  for (const t of hashtagsIn(item.desc)) if (!tags.includes(t)) tags.push(t);

  return {
    status: 'ok',
    video: {
      id: String(item.id),
      desc: String(item.desc || ''),
      createdAt: num(item.createTime) ?? idSeconds(item.id),
      durationSec: num(item.video && item.video.duration),
      author: {
        user: String(author.uniqueId || ''),
        name: String(author.nickname || ''),
        followers: num(authorStats.followerCount),
      },
      stats: {
        plays: stat('playCount'),
        likes: stat('diggCount'),
        comments: stat('commentCount'),
        shares: stat('shareCount'),
        saves: stat('collectCount'),
      },
      sound: music.id
        ? {
            id: String(music.id),
            title: String(music.title || ''),
            artist: String(music.authorName || ''),
            original: !!music.original,
          }
        : null,
      hashtags: tags,
    },
  };
}

// One of TikTok's official embeds: a sound, a hashtag or a creator.
//   { status: 'ok', kind, info, videos }
//   { status: 'gone', code }
//   { status: 'unreadable' }
// `info.videoCount` is TikTok's own total of videos on the sound or hashtag, and `info.views`
// the hashtag's total views. `videos` is the short list the embed shows.
export function parseEmbed(html) {
  const state = scriptJson(html, '__FRONTITY_CONNECT_STATE__');
  const pages = state && state.source && state.source.data;
  const node =
    pages &&
    Object.values(pages).find((p) => p && typeof p === 'object' && ('videoList' in p || 'embedInfo' in p || 'userInfo' in p));
  if (!node) return { status: 'unreadable' };

  const info = node.embedInfo || {};
  const code = num(info.statusCode);
  if (node.isError || (code !== null && code !== 0)) return { status: 'gone', code };

  const kind = node.pageName === 'tag' ? 'hashtag' : node.pageName === 'music' ? 'sound' : node.pageName === 'creator' ? 'creator' : String(node.pageName || '');
  const videos = [];
  for (const v of node.videoList || []) {
    if (!v || !v.id || v.privateItem) continue;
    videos.push({
      id: String(v.id),
      desc: String(v.desc || ''),
      plays: num(v.playCount),
      author: String(v.authorUniqueId || ''),
      createdAt: idSeconds(v.id),
    });
  }

  return {
    status: 'ok',
    kind,
    info: {
      id: info.id ? String(info.id) : null,
      title: String(info.title || info.musicName || ''),
      artist: String(info.artist || ''),
      videoCount: num(info.videoCount),
      views: num(info.viewCount),
    },
    videos,
  };
}
