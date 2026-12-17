import { isPilotAdmin } from '../pilotAccess.ts';
import { normalizeShareTotals } from '../shareOpens.ts';
import { adminClient, bearerToken, json, jsonHeaders, requireUser, type HandlerEvent, type HandlerResponse } from './billingHttp.ts';

export const handler = async (event: HandlerEvent): Promise<HandlerResponse> => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers: jsonHeaders, body: '' };
  if (event.httpMethod !== 'GET') return json(405, { ok: false });
  const token = bearerToken(event);
  const admin = adminClient();
  if (!token || !admin) return json(503, { ok: false, code: 'unavailable' });
  const user = await requireUser(admin, token);
  if (!user) return json(401, { ok: false, code: 'auth_required' });
  if (!isPilotAdmin(user.id, process.env.PILOT_ADMIN_UIDS)) {
    return json(200, { ok: true, admin: false });
  }
  const { data, error } = await admin.rpc('admin_exercise_share_stats');
  if (error) {
    const message = String(error.message || error.code || '');
    const missing = error.code === 'PGRST202' || /does not exist|exercise_share/i.test(message);
    if (missing) return json(200, { ok: true, admin: true, ready: false });
    return json(503, { ok: false, code: 'unavailable' });
  }
  const totals = normalizeShareTotals(data);
  return json(200, { ok: true, admin: true, ready: true, ...totals });
};
