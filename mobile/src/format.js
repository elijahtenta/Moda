// How numbers, ages and times are written, in the app and in the scanner's own sentences.

export function compact(n) {
  if (n === null || n === undefined) return '—';
  const a = Math.abs(n);
  if (a >= 1e12) return (n / 1e12).toFixed(1).replace(/\.0$/, '') + 'T';
  if (a >= 1e9) return (n / 1e9).toFixed(1).replace(/\.0$/, '') + 'B';
  if (a >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M';
  if (a >= 1e4) return Math.round(n / 1e3) + 'K';
  if (a >= 1e3) return (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K';
  return String(Math.round(n));
}

export const whole = (n) => Math.round(n).toLocaleString('en-US');
export const plural = (n, word) => whole(n) + ' ' + word + (Math.round(n) === 1 ? '' : 's');

// A length of time given in days: "12 hours", "18 days", "13 months", "5 years".
export function ageText(days) {
  if (days === null || days === undefined) return 'an unknown time';
  if (days < 1 / 24) return 'under an hour';
  if (days < 1) return plural(Math.max(1, days * 24), 'hour');
  if (days < 60) return plural(days, 'day');
  if (days < 730) return plural(days / 30.44, 'month');
  return plural(days / 365.25, 'year');
}

// A rate per day that may be less than one: "0.4", "12", "3.5K".
export function perDay(n) {
  if (n === null || n === undefined) return '—';
  return n > 0 && n < 10 ? n.toFixed(1).replace(/\.0$/, '') : compact(n);
}

export function percent(n) {
  if (n === null || n === undefined) return '—';
  return (n < 10 ? n.toFixed(1).replace(/\.0$/, '') : n.toFixed(0)) + '%';
}

// A moment given in seconds since 1970, as a time of day on this device.
export function clock(seconds) {
  const d = new Date(seconds * 1000);
  const pad = (x) => (x < 10 ? '0' : '') + x;
  return pad(d.getHours()) + ':' + pad(d.getMinutes());
}
