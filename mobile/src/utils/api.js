import Constants from 'expo-constants';
import { Platform } from 'react-native';

// The scanner runs on the computer that serves this app, at the same address the app was loaded
// from, so nothing has to be typed on the phone.
function findBase() {
  if (Platform.OS === 'web') return '';
  const from = Constants.expoConfig?.hostUri ?? Constants.experienceUrl ?? Constants.linkingUri ?? '';
  const match = from.replace(/^[a-z+.-]+:\/\//i, '').match(/^([^/?#]+)/);
  if (!match) return null;
  // A tunnel address (away from the computer's Wi-Fi) is reached over https; a local one over http.
  const local = /^(\d{1,3}\.){3}\d{1,3}(:\d+)?$/.test(match[1]) || match[1].startsWith('localhost');
  return (local ? 'http://' : 'https://') + match[1];
}

export const base = findBase();

const UNREACHABLE = 'Could not reach the scanner on your computer. Check that this phone is on the same Wi-Fi as the computer and that the app is still running there.';

async function call(path, options) {
  if (base === null) return { ok: false, error: { code: 'network', message: UNREACHABLE } };
  let response;
  try {
    response = await fetch(base + path, options);
  } catch (error) {
    console.error('[scanner] request failed:', path, String(error));
    return { ok: false, error: { code: 'network', message: UNREACHABLE } };
  }
  try {
    return await response.json();
  } catch {
    return { ok: false, error: { code: 'server', message: `The scanner answered with something unexpected (status ${response.status}).` } };
  }
}

export const scan = (url, force) =>
  call('/api/scan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url, force: !!force }) });

export const loadTrends = (refresh) => call('/api/trends' + (refresh ? '?refresh=1' : ''));
