// Working out what a pasted piece of text points at on TikTok. Nothing here touches the network.

export function isTikTokHost(host) {
  return /(^|\.)tiktok\.com$/i.test(host || '');
}

// The first web address in pasted text. Share sheets hand over things like
// "Check this out! https://vm.tiktok.com/ZMabc123/".
export function firstUrl(text) {
  const m = String(text || '').match(/https?:\/\/[^\s<>"']+/i);
  if (m) return m[0].replace(/[),.;!]+$/, '');
  const bare = String(text || '').match(/\b((?:www\.|vm\.|vt\.|m\.)?tiktok\.com\/[^\s<>"']+)/i);
  return bare ? 'https://' + bare[1].replace(/[),.;!]+$/, '') : null;
}

// What kind of TikTok thing a pasted text is:
//   { kind: 'video', id, user }      a video or photo post
//   { kind: 'short', url }           a share link that has to be followed first
//   { kind: 'sound', id, title }     a sound page (the title is read from the link, when it has one)
//   { kind: 'hashtag', name }        a hashtag page, or text typed as #name
//   { kind: 'creator', user }        a profile
//   { kind: 'none', reason }         anything else
export function classify(input) {
  const text = String(input || '').trim();
  if (!text) return { kind: 'none', reason: 'empty' };

  const typedTag = text.match(/^#([\p{L}\p{N}_.]+)$/u);
  if (typedTag) return { kind: 'hashtag', name: typedTag[1].toLowerCase() };

  const found = firstUrl(text);
  if (!found) return { kind: 'none', reason: 'not-a-link' };
  let url;
  try {
    url = new URL(found);
  } catch {
    return { kind: 'none', reason: 'not-a-link' };
  }
  if (!isTikTokHost(url.hostname)) return { kind: 'none', reason: 'not-tiktok' };

  const host = url.hostname.toLowerCase();
  const path = url.pathname;

  const video = path.match(/^\/@([^/]+)\/(?:video|photo)\/(\d{6,})/);
  if (video) return { kind: 'video', id: video[2], user: decodeURIComponent(video[1]) };
  const bareVideo = path.match(/^\/(?:embed\/v2|embed|share\/video|v)\/(\d{6,})(?:\.html)?\/?$/);
  if (bareVideo) return { kind: 'video', id: bareVideo[1], user: null };

  if (host === 'vm.tiktok.com' || host === 'vt.tiktok.com') {
    return path.length > 1 ? { kind: 'short', url: url.href } : { kind: 'none', reason: 'not-a-link' };
  }
  if (/^\/t\/[A-Za-z0-9]+/.test(path)) return { kind: 'short', url: url.href };

  const sound = path.match(/^\/(?:embed\/)?music\/(?:([^/]*)-)?(\d{6,})\/?$/);
  if (sound) return { kind: 'sound', id: sound[2], title: sound[1] ? decodeURIComponent(sound[1]).replace(/-/g, ' ').trim() : '' };

  const tag = path.match(/^\/(?:embed\/)?tag\/([^/]+)/);
  if (tag) return { kind: 'hashtag', name: decodeURIComponent(tag[1]).toLowerCase() };

  const creator = path.match(/^\/@([^/]+)\/?$/);
  if (creator) return { kind: 'creator', user: decodeURIComponent(creator[1]) };

  return { kind: 'none', reason: 'unknown-tiktok-link' };
}

export const videoUrl = (id, user) => `https://www.tiktok.com/@${user || 'i'}/video/${id}`;
export const soundEmbedUrl = (id) => `https://www.tiktok.com/embed/music/${id}`;
export const tagEmbedUrl = (name) => `https://www.tiktok.com/embed/tag/${encodeURIComponent(name)}`;
export const soundPageUrl = (id) => `https://www.tiktok.com/music/sound-${id}`;
export const tagPageUrl = (name) => `https://www.tiktok.com/tag/${encodeURIComponent(name)}`;
