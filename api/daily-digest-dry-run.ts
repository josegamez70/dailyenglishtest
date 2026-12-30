import { planDailyDigest } from '../dailyDigestJob.ts';
import { runtimeEnv, secretMatches } from '../taskMail.ts';

/** Lists who would be mailed and the HTML. It never sends. */
export default async (req: Request) => {
  if (!secretMatches(req.headers.get('x-tasks-secret'), runtimeEnv())) {
    return new Response(JSON.stringify({ ok: false, reason: 'unauthorized' }), { status: 401 });
  }
  const plan = await planDailyDigest();
  return new Response(JSON.stringify({
    ok: true,
    enabled: plan.enabled,
    wouldSend: false,
    phase: plan.phase,
    day: plan.day,
    yesterday: plan.yesterday,
    missing: plan.missing === true,
    recipients: plan.recipients,
    subject: plan.subject,
    html: plan.sampleHtml,
    text: plan.sampleText,
  }), { headers: { 'content-type': 'application/json' } });
};

export const config = {
  path: '/api/daily-digest-dry-run',
  method: 'POST',
};
