// The only place that talks to TikTok. It reads public pages the way a browser would, without
// logging in, one request at a time with a pause between them.

import { isTikTokHost } from './links.js';

const USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const TIMEOUT_MS = 20000;
const GAP_MS = Number(process.env.TREND_GAP_MS ?? 700); // the pause between requests
const MAX_HOPS = 6;

let queue = Promise.resolve();
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Requests go out one after another, never side by side.
function inTurn(task) {
  const run = queue.then(task, task);
  queue = run.then(() => wait(GAP_MS), () => wait(GAP_MS));
  return run;
}

async function get(url) {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, {
      redirect: 'manual',
      signal: stop.signal,
      headers: { 'User-Agent': USER_AGENT, 'Accept-Language': 'en-US,en;q=0.9', Accept: 'text/html,application/xhtml+xml' },
    });
  } finally {
    clearTimeout(timer);
  }
}

// Fetches a TikTok page, following redirects (share links redirect to the video). Every hop has
// to stay on tiktok.com, so a pasted link can never make this computer fetch some other site.
//   { ok: true, url, html }            the page, and the address it ended up at
//   { ok: false, reason }              'not-tiktok' | 'http-<status>' | 'network' | 'too-many-redirects'
export function fetchPage(address) {
  return inTurn(async () => {
    let url = address;
    for (let hop = 0; hop < MAX_HOPS; hop++) {
      let parsed;
      try {
        parsed = new URL(url);
      } catch {
        return { ok: false, reason: 'not-tiktok' };
      }
      if (parsed.protocol !== 'https:' || !isTikTokHost(parsed.hostname)) return { ok: false, reason: 'not-tiktok' };
      let response;
      try {
        response = await get(parsed.href);
      } catch {
        return { ok: false, reason: 'network' };
      }
      if (response.status >= 300 && response.status < 400) {
        const next = response.headers.get('location');
        if (!next) return { ok: false, reason: 'http-' + response.status };
        url = new URL(next, parsed.href).href;
        continue;
      }
      if (!response.ok) return { ok: false, reason: 'http-' + response.status };
      return { ok: true, url: parsed.href, html: await response.text() };
    }
    return { ok: false, reason: 'too-many-redirects' };
  });
}
