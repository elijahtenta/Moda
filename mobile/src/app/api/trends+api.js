import { trends } from '../../server/scan.js';

// What has been scanned so far, ranked by how fast it is moving. ?refresh=1 re-reads the items
// that have not been read for a while before answering.
export async function GET(request) {
  try {
    const refresh = new URL(request.url).searchParams.get('refresh') === '1';
    return Response.json(await trends({ refresh }));
  } catch (error) {
    console.error('[trends] failed:', error);
    return Response.json({ ok: false, error: { code: 'server', message: 'The scanner hit an unexpected problem. Try again.' } }, { status: 500 });
  }
}
