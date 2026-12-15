<p align="center"><img src="brand/logo.png" alt="Early Trend Scanner logo" width="160"></p>

# Early Trend Scanner

A dashboard that flags trends **before** they go viral by scoring
growth *velocity* (how fast engagement is accelerating) instead of
raw view counts. High view counts mean a trend already peaked;
steep, early acceleration is what's worth catching.

Built with React + Vite. Ships with realistic sample data so it
runs out of the box — swap in a real data source when you're ready.

## Demo

Sample trends are scored 0–100 and bucketed into:

| Score | Status | Meaning |
|---|---|---|
| 80+ | 🟢 Early signal | Just starting to accelerate |
| 55–79 | 🟡 Rising fast | Gaining momentum |
| < 55 | 🔴 Near viral | Already big, likely past the "get ahead of it" window |

## Features

- Filter by category (sounds, hashtags, formats, products)
- Filter by minimum velocity score
- Sparkline growth trend per item
- Summary metrics: tracked signals, early alerts, currently showing

## Getting started

```bash
git clone <your-repo-url>
cd trend-scanner-app
npm install
npm run dev
```

Open the local URL Vite prints (usually http://localhost:5173).

### Build for production

```bash
npm run build
npm run preview
```

## Connecting real data

This currently runs on mock data in `src/TrendScanner.jsx`
(`SAMPLE_TRENDS`). To go live:

1. Pick a data source — TikTok's own trend/velocity data isn't
   openly available (their Research API is academic/nonprofit-gated,
   and the Commercial Content API is partner-only), so most people
   use a third-party social-listening tool (e.g. Exploding Topics,
   Pentos) or their own scraper/CSV exports.
2. Shape your data to match the sample objects:
   ```js
   { name, category, score, growth: [...], views, firstSeen }
   ```
3. Pass it in as a prop: `<TrendScanner trends={yourData} />`
   in `src/App.jsx`, or fetch it inside the component.

## Project structure

```
trend-scanner-app/
├── index.html          # Vite HTML entry
├── package.json
├── vite.config.js
└── src/
    ├── main.jsx         # React entry point
    ├── App.jsx          # Top-level app
    └── TrendScanner.jsx # Dashboard component + scoring logic
```

## License

MIT — do whatever you want with it.
