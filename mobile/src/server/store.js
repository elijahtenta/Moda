// Scan results kept on this computer, one small file per sound, hashtag and video, each with a
// dated list of counts. Scanning the same thing again later is what turns one number into a
// rate of growth. The folder sits outside the app's own folder and outside git.

import fs from 'node:fs';
import path from 'node:path';

const KEEP = 400; // counts kept per item
const MERGE_WITHIN = 600; // a count taken within ten minutes of the last one is not added again

export function dataDir() {
  return process.env.TREND_DATA_DIR || path.resolve(process.cwd(), '..', '.scan-data');
}

const safe = (name) => encodeURIComponent(String(name)).replace(/%/g, '_').slice(0, 120);
const fileFor = (kind, id) => path.join(dataDir(), kind, safe(id) + '.json');

export function read(kind, id) {
  try {
    return JSON.parse(fs.readFileSync(fileFor(kind, id), 'utf8'));
  } catch {
    return null;
  }
}

function write(kind, id, value) {
  const file = fileFor(kind, id);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.' + process.pid + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(value));
  fs.renameSync(tmp, file);
}

export function list(kind) {
  let names;
  try {
    names = fs.readdirSync(path.join(dataDir(), kind));
  } catch {
    return [];
  }
  const out = [];
  for (const name of names) {
    if (!name.endsWith('.json')) continue;
    try {
      out.push(JSON.parse(fs.readFileSync(path.join(dataDir(), kind, name), 'utf8')));
    } catch {
      // a half-written or damaged file is skipped, not fatal
    }
  }
  return out;
}

// Adds a dated count to an item, creating the item on first sight. `details` are the item's
// lasting facts (name, title and so on) and overwrite what was there.
export function record(kind, id, details, snapshot) {
  const item = read(kind, id) || { id: String(id), firstSeen: snapshot.t, snapshots: [] };
  Object.assign(item, details);
  const last = item.snapshots[item.snapshots.length - 1];
  if (!last || snapshot.t - last.t >= MERGE_WITHIN) item.snapshots.push(snapshot);
  if (item.snapshots.length > KEEP) item.snapshots = item.snapshots.slice(-KEEP);
  write(kind, id, item);
  return item;
}

export function update(kind, id, details) {
  const item = read(kind, id);
  if (!item) return null;
  Object.assign(item, details);
  write(kind, id, item);
  return item;
}

// A whole scan result, kept briefly so the same link pasted twice in a row costs TikTok nothing.
export function cached(key, now, maxAge) {
  const hit = read('cache', key);
  return hit && now - hit.t <= maxAge ? hit.result : null;
}
export function cache(key, now, result) {
  write('cache', key, { t: now, result });
}
