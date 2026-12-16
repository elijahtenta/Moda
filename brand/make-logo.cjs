// The trend scanner's logo: sound bars climbing, the tallest one reaching a spark.
const fs = require('fs');
const out = process.argv[2];
const star = (x, y, r, w) => `M ${x} ${y - r} Q ${x + w} ${y - w} ${x + r} ${y} Q ${x + w} ${y + w} ${x} ${y + r} Q ${x - w} ${y + w} ${x - r} ${y} Q ${x - w} ${y - w} ${x} ${y - r} Z`;
const defs = `<defs>
  <linearGradient id="night" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2a0a33"/><stop offset="0.55" stop-color="#15051c"/><stop offset="1" stop-color="#0a020e"/></linearGradient>
  <radialGradient id="bloom" gradientUnits="userSpaceOnUse" cx="760" cy="300" r="560"><stop offset="0" stop-color="#ff3d9a" stop-opacity="0.8"/><stop offset="0.4" stop-color="#d81f86" stop-opacity="0.36"/><stop offset="1" stop-color="#8a1c8c" stop-opacity="0"/></radialGradient>
  <radialGradient id="deep" gradientUnits="userSpaceOnUse" cx="170" cy="900" r="520"><stop offset="0" stop-color="#6d2bff" stop-opacity="0.45"/><stop offset="1" stop-color="#6d2bff" stop-opacity="0"/></radialGradient>
  <linearGradient id="up" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ff3d9a"/><stop offset="0.6" stop-color="#ff8fc7"/><stop offset="1" stop-color="#ffe7a3"/></linearGradient>
  <radialGradient id="core" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffffff"/><stop offset="0.5" stop-color="#fff1c4"/><stop offset="1" stop-color="#ff9fd3"/></radialGradient>
  <filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="24"/></filter>
  <filter id="halo" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="44"/></filter>
  <clipPath id="round"><rect width="1024" height="1024" rx="230"/></clipPath></defs>`;
const xs = [190, 330, 470, 610, 750], hs = [150, 230, 330, 460, 620];
const mark = (ink) => xs.map((x, i) =>
  (i === 4 && !ink ? `<rect x="${x - 10}" y="${810 - hs[i] - 10}" width="110" height="${hs[i] + 20}" rx="55" fill="#ff3d9a" filter="url(#soft)" opacity="0.7"/>` : '') +
  `<rect x="${x}" y="${810 - hs[i]}" width="90" height="${hs[i]}" rx="45" fill="${ink || 'url(#up)'}" opacity="${0.45 + i * 0.14}"/>`).join('') +
  (ink ? '' : '<circle cx="795" cy="150" r="80" fill="#fff0b8" filter="url(#halo)" opacity="0.9"/>') +
  `<path d="${star(795, 150, 92, 16)}" fill="${ink || 'url(#core)'}"/>`;
const tile = '<rect width="1024" height="1024" fill="url(#night)"/><rect width="1024" height="1024" fill="url(#deep)"/><rect width="1024" height="1024" fill="url(#bloom)"/>';
const wrap = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">${defs}${body}</svg>\n`;
const scaled = (body, k) => `<g transform="translate(512 512) scale(${k}) translate(-512 -512)">${body}</g>`;
const files = {
  'logo-icon.svg': wrap(tile + scaled(mark(), 0.9)),                       // square, for the app icon
  'logo.svg': wrap(`<g clip-path="url(#round)">${tile}${scaled(mark(), 0.9)}</g>`), // rounded, for pages
  'logo-mark.svg': wrap(mark()),
  'logo-mark-padded.svg': wrap(scaled(mark(), 0.6)),
  'logo-mark-white.svg': wrap(scaled(mark('#ffffff'), 0.6)),
  'logo-background.svg': wrap(tile),
};
for (const [name, text] of Object.entries(files)) fs.writeFileSync(out + '/' + name, text);
