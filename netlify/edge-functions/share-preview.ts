import type { Config } from '@netlify/edge-functions';
import { escapeInviteHtml, isInviteCrawler } from '../../invitePreview.ts';
import { shareOpenGraph } from '../../sharePreview.ts';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CODE = /^[abcdefghjkmnpqrstuvwxyz23456789]{7}$/;

export default async (req: Request) => {
  if (!isInviteCrawler(req.headers.get('user-agent') || '')) return;
  const url = new URL(req.url);
  const raw = url.pathname.replace(/\/+$/, '').split('/').pop() ?? '';
  const uuid = UUID.test(raw) ? raw : '';
  const code = CODE.test(raw.toLowerCase()) ? raw.toLowerCase() : '';
  if (!uuid && !code) return;
  const supabaseUrl = Netlify.env.get('SUPABASE_URL') || Netlify.env.get('VITE_SUPABASE_URL');
  const key = Netlify.env.get('SUPABASE_SERVICE_ROLE_KEY') || Netlify.env.get('VITE_SUPABASE_ANON_KEY');
  if (!supabaseUrl || !key) return;
  const response = await fetch(`${supabaseUrl}/rest/v1/rpc/${uuid ? 'read_shared_exercise' : 'read_share_code'}`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(uuid ? { p_id: uuid } : { p_code: code }),
  });
  if (!response.ok) return;
  const row = await response.json() as {
    handle?: string;
    score?: number | null;
    sender_correct?: number | null;
    sender_total?: number | null;
    sender_seconds?: number | null;
    payload?: { title?: string; lesson?: { title?: string; level?: string } };
  } | null;
  const lesson = row?.payload?.lesson;
  const copy = shareOpenGraph({
    title: row?.payload?.title || lesson?.title,
    level: lesson?.level,
    handle: row?.handle,
    score: row?.score ?? null,
    senderCorrect: row?.sender_correct ?? null,
    senderTotal: row?.sender_total ?? null,
    senderSeconds: row?.sender_seconds ?? null,
  });
  const safeTitle = escapeInviteHtml(copy.title);
  const safeDescription = escapeInviteHtml(copy.description);
  const safeUrl = escapeInviteHtml(url.href);
  return new Response(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${safeTitle}</title>
<meta name="description" content="${safeDescription}" />
<meta property="og:type" content="website" />
<meta property="og:site_name" content="Daily English Test" />
<meta property="og:title" content="${safeTitle}" />
<meta property="og:description" content="${safeDescription}" />
<meta property="og:url" content="${safeUrl}" />
</head>
<body><p>${safeTitle}</p><p>${safeDescription}</p></body>
</html>`, {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' },
  });
};

export const config: Config = {
  path: '/s/*',
  onError: 'bypass',
};
