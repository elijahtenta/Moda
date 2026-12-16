# Moda (phone app)

The phone version of the trend scanner, built with Expo. Paste a TikTok link and it reads the
real numbers off TikTok, says whether the sound is trending, on the way up or neither, and
suggests how to push a video further. The original web page is still one folder up, untouched.

Nothing in this app is sample data. Every figure is read from TikTok's public pages at the
moment of the scan.

## Run it

```bash
cd mobile
npm install
npx expo start --lan --port 8085
```

Open `exp://<this computer's Wi-Fi address>:8085` in Expo Go, with the phone on the same Wi-Fi.
The scanning itself runs on this computer (the phone only shows the result), so the app works
while this command is running.

`npm test` runs the tests (saved copies of real TikTok pages, no network). `npx expo lint` checks the code.

## What it reads, and from where

| What | Where it comes from |
| --- | --- |
| A video's plays, likes, comments, shares, saves, age, length, sound and hashtags | TikTok's public page for the video |
| How many videos use a sound, and the sound's most-played videos | TikTok's official embed for the sound (`tiktok.com/embed/music/<id>`) |
| A hashtag's total videos and views, and its most-played videos | TikTok's official embed for the hashtag (`tiktok.com/embed/tag/<name>`) |
| When a sound or video was made | Its id, which carries the date |
| Growth per day | The difference between two scans, kept on this computer |

It reads these pages without logging in, one request at a time, and remembers a scan for ten
minutes so pasting the same link twice costs TikTok nothing. Share links (`vm.tiktok.com`,
`vt.tiktok.com`, `tiktok.com/t/...`) are followed, and only ever to tiktok.com.

## What it cannot read

- **TikTok's own trend lists.** The Creative Center pages (now inside TikTok One) need a
  signed-in account, and the data feed behind them answers "no permission" without one. So the
  Latest trends tab is built from the sounds and hashtags you have scanned, ranked by real growth
  between scans. It never shows a made-up list.
- **A trend score.** TikTok publishes none, so the call on a sound is an estimate. The app shows
  the figures the call rests on, and says whether it comes from one scan (weaker) or from
  measured growth between two scans at least an hour apart (firmer).
- Private or removed videos, and anything TikTok declines to return. The app says so.

## The call

`src/server/call.js` holds the rules and the cut-off numbers, which are judgement calls rather
than TikTok's. In short: with two scans it goes by new videos per day and percent growth per
day; with one scan it goes by the sound's age, TikTok's count of videos on it, and how many of
its most-played videos are recent (the video you pasted is left out, so it cannot be evidence
for its own trend).

The advice under "How to push it further" follows what TikTok has said publicly about how it
recommends videos, applied to the scanned video's own numbers. It is guidance, not a guarantee.

## Where things are

| Path | What it holds |
| --- | --- |
| `src/app/` | The one screen, and the three server routes under `api/` |
| `src/server/` | Reading TikTok (`tiktok.js`, `parse.js`, `links.js`), the call and advice (`call.js`), what is kept between scans (`store.js`), and the tests |
| `src/screens/scanner/` | The scan tab, the result cards and the trends tab |
| `../.scan-data/` | The counts kept from each scan, on this computer only (not in git) |

The server routes run inside the Expo dev server. To use the app away from this computer they
would need hosting, and the kept counts would need a database instead of files.
