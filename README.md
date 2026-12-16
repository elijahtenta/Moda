<p align="center"><img src="brand/logo.png" alt="Moda logo" width="160"></p>

# Moda

A TikTok trend scanner. Paste a link to a TikTok video and Moda reads its real public numbers,
looks at the sound it uses, and says whether that sound is trending, on the way up, or neither.

"Moda" is Italian for what is in style.

This repository holds two things:

- **The phone app**, in `mobile/`: the current version, built with Expo. It works on real data.
- **The original web dashboard**, at the top level: an earlier page that scores trends by how
  fast they are growing. It runs on built-in sample data.

## The phone app

- Reads a video's plays, likes, comments, shares and saves, its sound and its hashtags from
  TikTok's public pages, at the moment of the scan.
- Reads how many videos use the sound and which are its most-played, and a hashtag's totals.
- Gives a call on the sound, with the evidence beside it. The call is labelled an estimate.
- Keeps each scan, so scanning the same sound again later shows real growth per day.
- Suggests how to push a video further, based on that video's own numbers. This is guidance,
  not a guarantee.
- "Latest trends" shows the sounds and hashtags from your own scans, ranked by measured growth.
  TikTok's own trend lists cannot be read without a TikTok login, and the app says so.

Nothing in the app is sample data. The scanning runs on the computer that serves the app.

```bash
cd mobile
npm install
npx expo start
npm test          # tests on saved copies of real pages, no network
```

Then open it in Expo Go. `mobile/README.md` lists every number and where it comes from.

TikTok's terms restrict automated reading of its pages. This is a personal tool.

## The web dashboard

A React + Vite page (`App.jsx`, `TrendScanner.jsx`) that scores trends from 0 to 100 by growth
velocity and sorts them into early signal, rising fast and near viral, with filters by category
and score. Its data is the sample list in `TrendScanner.jsx`.

```bash
npm install
npm run dev       # then open the address Vite prints
```

## License

MIT
