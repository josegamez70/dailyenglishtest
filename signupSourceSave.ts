import { getSupabase } from './auth';
import { shareOpenQuery } from './shareOpens';
import { logExerciseShareEvent } from './shareStore';
import {
  SIGNUP_SOURCE_SAVED_KEY,
  normalizeSignupSource,
  readStoredTouch,
  signupUtm,
  SIGNUP_SOURCE_KEY,
  type SignupTouch,
} from './signupSource';

const EMPTY: SignupTouch = {
  v: 1,
  utmSource: '',
  utmMedium: '',
  utmCampaign: '',
  referrerHost: '',
  landingPath: '',
  shareCode: '',
  shareKind: '',
};

function markSaved(): void {
  try {
    localStorage.setItem(SIGNUP_SOURCE_SAVED_KEY, '1');
  } catch {
    /* ignore */
  }
}

/** Write the first visit once. A missing database function does not block sign-in. */
export async function saveSignupSource(): Promise<void> {
  try {
    if (localStorage.getItem(SIGNUP_SOURCE_SAVED_KEY) === '1') return;
  } catch {
    return;
  }
  const supabase = getSupabase();
  if (!supabase) return;
  const touch = readStoredTouch(localStorage.getItem(SIGNUP_SOURCE_KEY)) ?? EMPTY;
  const { data, error } = await supabase.rpc('set_signup_source', {
    source: normalizeSignupSource(touch),
    utm: signupUtm(touch),
    referrer: touch.referrerHost,
    share_code: touch.shareCode,
    landing: touch.landingPath,
  });
  if (error) return;
  if (data === 'saved') {
    const query = touch.landingPath.includes('?') ? touch.landingPath.slice(touch.landingPath.indexOf('?')) : '';
    const open = shareOpenQuery(query);
    if (open) {
      await logExerciseShareEvent({
        shareId: open.shareId,
        channel: open.channel,
        kind: 'signup',
        signedIn: true,
        score: null,
      });
    }
  }
  if (data === 'saved' || data === 'kept') markSaved();
}
