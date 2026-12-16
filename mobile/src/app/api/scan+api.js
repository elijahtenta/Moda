import { scanLink } from '../../server/scan.js';

// Scans a pasted TikTok link. Body: { url, force }.
export async function POST(request) {
  let body = {};
  try {
    body = await request.json();
  } catch {
    // an empty or broken body is treated as no link
  }
  try {
    return Response.json(await scanLink(body.url, { force: !!body.force }));
  } catch (error) {
    console.error('[scan] failed:', error);
    return Response.json({ ok: false, error: { code: 'server', message: 'The scanner hit an unexpected problem. Try again.' } }, { status: 500 });
  }
}
