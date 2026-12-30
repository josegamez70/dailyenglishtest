import { optOutDailyDigest } from '../dailyDigestJob.ts';

function page(status: number, body: string) {
  return new Response(`<!doctype html><html lang="en"><body style="font-family:Georgia,serif;padding:24px;background:#f1f5f9;color:#0f172a;"><p>${body}</p><p><a href="/tasks">Email settings</a></p></body></html>`, {
    status,
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' },
  });
}

async function tokenFrom(req: Request): Promise<string> {
  const url = new URL(req.url);
  const query = url.searchParams.get('token') ?? '';
  if (query) return query;
  if (req.method !== 'POST') return '';
  const type = req.headers.get('content-type') ?? '';
  try {
    if (type.includes('application/json')) {
      const body = await req.json() as { token?: unknown };
      return typeof body.token === 'string' ? body.token : '';
    }
    const text = await req.text();
    const params = new URLSearchParams(text);
    return params.get('token') ?? '';
  } catch {
    return '';
  }
}

export default async (req: Request) => {
  if (req.method !== 'GET' && req.method !== 'POST') return page(405, 'This link is not valid.');
  const result = await optOutDailyDigest(await tokenFrom(req));
  if (result === 'ok') {
    return page(200, 'You will not receive the daily email. Task packs stay as they are.');
  }
  if (result === 'unavailable') return page(503, 'The daily email could not be changed just now. Open the link again in a few minutes.');
  return page(400, 'This link is not valid.');
};

export const config = {
  path: '/api/daily-digest-unsubscribe',
  method: ['GET', 'POST'],
};
