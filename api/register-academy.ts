import { academyRegisterDecision, SELF_ACADEMY_SEATS } from '../academyRegister.ts';
import { adminClient, bearerToken, json, jsonHeaders, requireUser, type HandlerEvent, type HandlerResponse } from './billingHttp.ts';

/**
 * Turns the signed-in caller into an academy account.
 * It never reads a client plan flag, and it does not change any other user.
 */
export const handler = async (event: HandlerEvent): Promise<HandlerResponse> => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers: jsonHeaders, body: '' };
  if (event.httpMethod !== 'POST') return json(405, { ok: false, code: 'not_allowed' });
  const token = bearerToken(event);
  const admin = adminClient();
  if (!token || !admin) return json(401, { ok: false, code: 'auth_required' });
  const user = await requireUser(admin, token);
  if (!user) return json(401, { ok: false, code: 'auth_required' });

  const profile = await admin.from('profiles')
    .select('plan, billing_provider, academy_seat_limit')
    .eq('id', user.id)
    .maybeSingle();
  if (profile.error || !profile.data) return json(200, { ok: false, code: 'not_allowed' });
  const row = profile.data as { plan?: string | null; billing_provider?: string | null; academy_seat_limit?: number | null };
  const owned = await admin.from('academies').select('id').eq('owner_id', user.id).maybeSingle();
  const member = await admin.from('academy_members').select('academy_id').eq('user_id', user.id).maybeSingle();
  if (owned.error || member.error) return json(200, { ok: false, code: 'not_allowed' });
  const code = academyRegisterDecision({
    userId: user.id,
    plan: row.plan ?? null,
    billingProvider: row.billing_provider ?? null,
    ownsAcademy: Boolean(owned.data),
    studentMembership: Boolean(member.data),
  });
  if (code !== 'ok') return json(200, { ok: code === 'already_academy', code });

  const patch: { plan: 'academy'; academy_seat_limit?: number } = { plan: 'academy' };
  if (row.academy_seat_limit == null) patch.academy_seat_limit = SELF_ACADEMY_SEATS;
  const saved = await admin.from('profiles').update(patch).eq('id', user.id).neq('plan', 'academy');
  if (saved.error) return json(200, { ok: false, code: 'not_allowed' });
  return json(200, { ok: true, code: 'ok' });
};
