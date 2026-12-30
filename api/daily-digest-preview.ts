import { digestBlocksFromQuery } from '../dailyDigest.ts';
import { previewDailyDigest } from '../dailyDigestJob.ts';
import { runtimeEnv, secretMatches } from '../taskMail.ts';

/**
 * Renders the digest HTML. Demo data needs no secret, so a deploy preview can open it.
 * A real user needs the x-tasks-secret header.
 */
export default async (req: Request) => {
  const url = new URL(req.url);
  let userId = url.searchParams.get('userId') ?? '';
  let email = url.searchParams.get('email') ?? '';
  if (req.method === 'POST') {
    try {
      const body = await req.json() as { userId?: unknown; email?: unknown };
      if (typeof body.userId === 'string') userId = body.userId;
      if (typeof body.email === 'string') email = body.email;
    } catch {
      // Demo preview stays available when the body is empty.
    }
  }
  const wantsUser = Boolean(userId || email);
  if (wantsUser && !secretMatches(req.headers.get('x-tasks-secret'), runtimeEnv())) {
    return new Response('unauthorized', { status: 401 });
  }
  const rendered = await previewDailyDigest({
    userId: wantsUser ? userId : undefined,
    email: wantsUser ? email : undefined,
    demo: !wantsUser,
    blocks: wantsUser ? undefined : digestBlocksFromQuery(url.searchParams),
  });
  if (!rendered.ok) {
    return new Response(rendered.reason ?? 'not_found', { status: 404 });
  }
  return new Response(rendered.html, {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' },
  });
};

export const config = {
  path: '/api/daily-digest-preview',
  method: ['GET', 'POST'],
};
