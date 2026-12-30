import { optOutDailyDigest } from '../dailyDigestJob.ts';
import { digestUnsubscribeSecret, verifyDigestToken } from '../dailyDigest.ts';
import { runtimeEnv } from '../taskMail.ts';

function html(status: number, body: string) {
  return new Response(`<!doctype html><html lang="en"><body style="font-family:Georgia,serif;padding:24px;background:#f1f5f9;color:#0f172a;">${body}<p><a href="/tasks">Email settings</a></p></body></html>`, {
    status,
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' },
  });
}

async function readPost(req: Request): Promise<{ token: string; oneClick: boolean; confirm: boolean }> {
  const url = new URL(req.url);
  const queryToken = url.searchParams.get('token') ?? '';
  const type = req.headers.get('content-type') ?? '';
  try {
    if (type.includes('application/json')) {
      const body = await req.json() as { token?: unknown };
      return { token: typeof body.token === 'string' ? body.token : queryToken, oneClick: false, confirm: true };
    }
    const text = await req.text();
    const params = new URLSearchParams(text);
    const oneClick = (params.get('List-Unsubscribe') ?? '') === 'One-Click' || text.trim() === 'List-Unsubscribe=One-Click';
    return {
      token: params.get('token') || queryToken,
      oneClick,
      confirm: params.get('confirm') === '1' || oneClick,
    };
  } catch {
    return { token: queryToken, oneClick: false, confirm: false };
  }
}

function confirmPage(token: string) {
  const safe = token.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  return html(200, `<p>Stop the daily email? Task packs stay as they are.</p>
<form method="post" action="/api/daily-digest-unsubscribe?token=${encodeURIComponent(token)}">
  <input type="hidden" name="token" value="${safe}">
  <input type="hidden" name="confirm" value="1">
  <button type="submit" style="background:#1d4ed8;color:#ffffff;border:0;border-radius:8px;padding:12px 18px;font-weight:700;">Unsubscribe from the daily email</button>
</form>`);
}

export default async (req: Request) => {
  if (req.method !== 'GET' && req.method !== 'POST') return html(405, '<p>This link is not valid.</p>');
  if (req.method === 'GET') {
    const token = new URL(req.url).searchParams.get('token') ?? '';
    const userId = verifyDigestToken(token, digestUnsubscribeSecret(runtimeEnv()));
    if (!userId) return html(400, '<p>This link is not valid.</p>');
    return confirmPage(token);
  }
  const posted = await readPost(req);
  if (!posted.confirm) return html(400, '<p>This link is not valid.</p>');
  const result = await optOutDailyDigest(posted.token);
  if (result === 'ok') {
    return html(200, '<p>You will not receive the daily email. Task packs stay as they are.</p>');
  }
  if (result === 'unavailable') return html(503, '<p>The daily email could not be changed just now. Open the link again in a few minutes.</p>');
  return html(400, '<p>This link is not valid.</p>');
};

export const config = {
  path: '/api/daily-digest-unsubscribe',
  method: ['GET', 'POST'],
};
