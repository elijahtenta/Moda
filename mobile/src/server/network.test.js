import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

// These tests replace the network with saved pages: nothing here reaches TikTok.
process.env.TREND_GAP_MS = '0';
process.env.TREND_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'trend-net-'));

const fixture = (name) => fs.readFileSync(new URL('./fixtures/' + name, import.meta.url), 'utf8');
const { fetchPage } = await import('./tiktok.js');
const { scanLink, trends } = await import('./scan.js');

const realFetch = globalThis.fetch;
function pretend(routes) {
  const asked = [];
  globalThis.fetch = async (url) => {
    asked.push(String(url));
    const hit = routes[String(url)];
    if (!hit) return new Response('not found', { status: 404 });
    if (hit.to) return new Response('', { status: 301, headers: { location: hit.to } });
    return new Response(hit.html, { status: 200 });
  };
  return asked;
}
test.afterEach(() => {
  globalThis.fetch = realFetch;
});

const VIDEO = 'https://www.tiktok.com/@charlidamelio/video/7718052614205656334';
const SOUND = 'https://www.tiktok.com/embed/music/7038975474969627393';

test('a share link is followed to the video it leads to', async () => {
  const asked = pretend({ 'https://vm.tiktok.com/ZMabc123/': { to: VIDEO + '?_r=1' }, [VIDEO + '?_r=1']: { html: fixture('video-ok.html') } });
  const page = await fetchPage('https://vm.tiktok.com/ZMabc123/');
  assert.equal(page.ok, true);
  assert.equal(page.url, VIDEO + '?_r=1');
  assert.equal(asked.length, 2);
});

test('a link is never followed off tiktok.com', async () => {
  const asked = pretend({ 'https://vm.tiktok.com/ZMevil/': { to: 'https://example.com/steal' } });
  assert.deepEqual(await fetchPage('https://vm.tiktok.com/ZMevil/'), { ok: false, reason: 'not-tiktok' });
  assert.deepEqual(asked, ['https://vm.tiktok.com/ZMevil/']); // the other site was not contacted
  assert.deepEqual(await fetchPage('https://example.com/@a/video/1'), { ok: false, reason: 'not-tiktok' });
  assert.deepEqual(await fetchPage('http://www.tiktok.com/@a/video/1'), { ok: false, reason: 'not-tiktok' }); // plain http is refused too
});

test('a redirect loop gives up', async () => {
  pretend({ 'https://vm.tiktok.com/loop/': { to: 'https://vm.tiktok.com/loop/' } });
  assert.deepEqual(await fetchPage('https://vm.tiktok.com/loop/'), { ok: false, reason: 'too-many-redirects' });
});

test('scanning a share link reads the video once, then its sound, and makes the call', async () => {
  const asked = pretend({
    'https://vm.tiktok.com/ZMshare1/': { to: VIDEO },
    [VIDEO]: { html: fixture('video-ok.html') },
    [SOUND]: { html: fixture('sound-embed.html') },
  });
  const r = await scanLink('Look at this https://vm.tiktok.com/ZMshare1/ 🔥');
  assert.equal(r.ok, true);
  assert.equal(r.kind, 'video');
  assert.equal(r.video.user, 'charlidamelio');
  assert.equal(r.video.stats.plays, 14000000);
  assert.equal(r.sound.videoCount, 1421);
  assert.equal(r.sound.top.length, 7);
  assert.equal(r.sound.top.find((v) => v.isScanned).author, 'charlidamelio');
  assert.equal(r.call.estimate, true);
  assert.ok(['rising', 'unknown', 'none', 'trending'].includes(r.call.label));
  assert.equal(r.call.facts, undefined); // working figures are not sent to the phone
  assert.ok(r.guidance.steps.length >= 4);
  assert.deepEqual(asked, ['https://vm.tiktok.com/ZMshare1/', VIDEO, SOUND]); // three requests, the video page fetched once
});

test('the same link scanned again within ten minutes costs TikTok nothing', async () => {
  const asked = pretend({});
  const r = await scanLink(VIDEO);
  assert.equal(r.ok, true);
  assert.equal(r.fromMemory, true);
  assert.deepEqual(asked, []);
});

test('a private or removed video, a blocked page and an unreachable TikTok are each said plainly', async () => {
  pretend({ 'https://www.tiktok.com/@a/video/6862153058223197445': { html: fixture('video-gone.html') } });
  assert.equal((await scanLink('https://www.tiktok.com/@a/video/6862153058223197445')).error.code, 'gone');
  pretend({ 'https://www.tiktok.com/@a/video/7000000000000000001': { html: '<html>verify</html>' } });
  assert.equal((await scanLink('https://www.tiktok.com/@a/video/7000000000000000001')).error.code, 'blocked');
  globalThis.fetch = async () => { throw new Error('offline'); };
  assert.equal((await scanLink('https://www.tiktok.com/@a/video/7000000000000000002')).error.code, 'network');
});

test('a hashtag scan gives TikTok\'s totals, and the trends list holds what was scanned', async () => {
  pretend({ 'https://www.tiktok.com/embed/tag/dance': { html: fixture('hashtag-embed.html') } });
  const r = await scanLink('#dance');
  assert.equal(r.ok, true);
  assert.equal(r.hashtags[0].videoCount, 156537704);
  assert.equal(r.hashtags[0].views, 1932781661971);
  const list = await trends();
  assert.equal(list.tiktokLists.available, false);
  assert.deepEqual(list.sounds.map((s) => s.id), ['7038975474969627393']);
  assert.equal(list.sounds[0].videoCount, 1421);
  assert.equal(list.sounds[0].move, null); // one scan: no growth figure, and none is made up
  assert.deepEqual(list.hashtags.map((h) => h.name), ['dance']);
});

test('text that is not a TikTok link is refused without any request', async () => {
  const asked = pretend({});
  assert.equal((await scanLink('https://example.com/video/1')).error.code, 'input');
  assert.equal((await scanLink('just words')).error.code, 'input');
  assert.equal((await scanLink('https://www.tiktok.com/@charlidamelio')).error.code, 'input');
  assert.deepEqual(asked, []);
});
