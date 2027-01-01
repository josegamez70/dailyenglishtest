import { useCallback, useEffect, useRef, useState } from 'react';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { FREE_LESSON_LIMIT, FREE_LIMIT_MESSAGE } from './freeLessons';
import { normalizeCefr } from './progressStats';
import { profileHandle } from './profileHandle';
import { shareProfileLoad } from './profileLoad';

export { FREE_LESSON_LIMIT, FREE_LIMIT_MESSAGE };

/** Free accounts show the remaining lessons. Other plans show a name only. */
export function planStatusText(plan: string | null, lessonsLeft: number, academyStudent = false): string | null {
  void lessonsLeft;
  if (academyStudent) return 'Academy student';
  if (!plan) return null;
  if (plan === 'free') return 'Free for now';
  if (plan === 'pro') return 'Premium';
  if (plan === 'tester') return 'Tester';
  if (plan === 'academy') return 'Academy';
  return plan;
}

let client: SupabaseClient | null | undefined;

export function getSupabase(): SupabaseClient | null {
  if (client !== undefined) return client;
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
  client = url && key ? createClient(url, key) : null;
  return client;
}

export async function sendMagicLink(email: string, redirectTo?: string, locale: 'es' | 'it' = 'es') {
  const supabase = getSupabase();
  if (!supabase) throw new Error('Sign-in is not set up yet.');
  const sameOrigin = redirectTo && redirectTo.startsWith(window.location.origin) ? redirectTo : window.location.origin;
  const { error } = await supabase.auth.signInWithOtp({
    email: email.trim(),
    options: { emailRedirectTo: sameOrigin, data: { locale } },
  });
  if (error) throw error;
}

export async function signOut() {
  const supabase = getSupabase();
  if (!supabase) return;
  await supabase.auth.signOut();
}

export async function accessToken(): Promise<string | null> {
  const supabase = getSupabase();
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

export function useAccount() {
  const [email, setEmail] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [plan, setPlan] = useState<string | null>(null);
  const [lessonsUsed, setLessonsUsed] = useState(0);
  const [ready, setReady] = useState(false);
  const [theme, setTheme] = useState<string | null>(null);
  const [defaultLevel, setDefaultLevel] = useState<string | null>(null);
  const [voice, setVoice] = useState<'british' | 'american'>('british');
  const [speed, setSpeed] = useState(1);
  const [displayName, setDisplayName] = useState('');
  const [handle, setHandle] = useState('');
  const [levelChosen, setLevelChosen] = useState(true);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [academyRole, setAcademyRole] = useState<'owner' | 'student' | null>(null);
  const [academyName, setAcademyName] = useState<string | null>(null);
  const [academyChecked, setAcademyChecked] = useState(false);
  const profileRequest = useRef(0);

  const applyProfile = (data: Record<string, unknown>) => {
    setPlan(String(data.plan ?? 'free'));
    setLessonsUsed(Number(data.lessons_used ?? 0));
    if (data.theme != null) setTheme(String(data.theme));
    if (data.default_level != null) setDefaultLevel(normalizeCefr(String(data.default_level)));
    if (data.voice === 'american' || data.voice === 'british') setVoice(data.voice);
    const nextSpeed = Number(data.speed);
    if (nextSpeed === 0.75 || nextSpeed === 1 || nextSpeed === 1.25) setSpeed(nextSpeed);
    if (data.display_name != null) setDisplayName(String(data.display_name).slice(0, 40));
    if ('handle' in data) setHandle(profileHandle(String(data.handle ?? '')));
    if ('level_chosen' in data) setLevelChosen(data.level_chosen === true);
    else setLevelChosen(true);
  };

  const applyMembership = (data: unknown) => {
    const row = Array.isArray(data) ? data[0] : null;
    if (!row || typeof row !== 'object') {
      setAcademyRole(null);
      setAcademyName(null);
      return;
    }
    const record = row as Record<string, unknown>;
    const role = record.role === 'owner' ? 'owner' : null;
    setAcademyRole(role);
    setAcademyName(role === 'owner' && record.academy_name ? String(record.academy_name) : null);
  };

  const refreshProfile = useCallback(async (id?: string, fresh = false) => {
    const supabase = getSupabase();
    const profileId = id ?? userId;
    if (!supabase || !profileId) return;
    return shareProfileLoad(profileId, fresh, async () => {
    const request = ++profileRequest.current;
    const full = await supabase
      .from('profiles')
      .select('plan, lessons_used, theme, default_level, voice, speed, display_name, handle, level_chosen')
      .eq('id', profileId)
      .maybeSingle();
    if (request !== profileRequest.current) return;
    const errorText = `${full.error?.code ?? ''} ${full.error?.message ?? ''}`.toLowerCase();
    const missingLevelChosen = Boolean(full.error && errorText.includes('level_chosen'));
    const missingHandle = Boolean(full.error && errorText.includes('handle'));
    if (!full.error && full.data) {
      applyProfile(full.data as Record<string, unknown>);
    } else if (missingLevelChosen) {
      const withoutLevel = await supabase
        .from('profiles')
        .select('plan, lessons_used, theme, default_level, voice, speed, display_name, handle')
        .eq('id', profileId)
        .maybeSingle();
      if (request !== profileRequest.current) return;
      if (!withoutLevel.error && withoutLevel.data) applyProfile(withoutLevel.data as Record<string, unknown>);
      else {
        const named = await supabase
          .from('profiles')
          .select('plan, lessons_used, theme, default_level, voice, speed, display_name')
          .eq('id', profileId)
          .maybeSingle();
        if (request !== profileRequest.current) return;
        if (!named.error && named.data) applyProfile(named.data as Record<string, unknown>);
      }
    } else if (missingHandle) {
      const named = await supabase
        .from('profiles')
        .select('plan, lessons_used, theme, default_level, voice, speed, display_name')
        .eq('id', profileId)
        .maybeSingle();
      if (request !== profileRequest.current) return;
      if (!named.error && named.data) applyProfile(named.data as Record<string, unknown>);
    } else {
      const basic = await supabase.from('profiles').select('plan, lessons_used').eq('id', profileId).maybeSingle();
      if (request !== profileRequest.current) return;
      if (!basic.error && basic.data) applyProfile(basic.data as Record<string, unknown>);
    }
    const membership = await supabase.rpc('my_academy');
    if (request !== profileRequest.current) return;
    if (!membership.error) applyMembership(membership.data);
    else {
      setAcademyRole(null);
      setAcademyName(null);
    }
    setAcademyChecked(true);
    if (request === profileRequest.current) setProfileLoaded(true);
    });
  }, [userId]);

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) {
      setReady(true);
      return undefined;
    }
    let ignore = false;
    supabase.auth.getSession().then(({ data }) => {
      if (ignore) return;
      const user = data.session?.user;
      setEmail(user?.email ?? null);
      setUserId(user?.id ?? null);
      if (user) {
        setProfileLoaded(false);
        void refreshProfile(user.id);
      } else {
        setProfileLoaded(true);
      }
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user;
      setEmail(user?.email ?? null);
      setUserId(user?.id ?? null);
      if (user) {
        setProfileLoaded(false);
        void refreshProfile(user.id);
      } else {
        setPlan(null);
        setLessonsUsed(0);
        setAcademyRole(null);
        setAcademyName(null);
        setAcademyChecked(false);
        setHandle('');
        setLevelChosen(true);
        setProfileLoaded(true);
      }
    });
    return () => {
      ignore = true;
      data.subscription.unsubscribe();
    };
  }, [refreshProfile]);

  const lessonsLeft = Math.max(0, FREE_LESSON_LIMIT - lessonsUsed);
  const noteLessonsUsed = useCallback((used: number) => {
    if (Number.isFinite(used)) setLessonsUsed(Math.max(0, Math.round(used)));
  }, []);
  return {
    email,
    userId,
    plan,
    lessonsUsed,
    lessonsLeft,
    ready,
    theme,
    defaultLevel,
    voice,
    speed,
    displayName,
    handle,
    setHandle,
    levelChosen,
    setLevelChosen,
    setDefaultLevel,
    profileLoaded,
    academyRole,
    academyName,
    academyChecked,
    signedIn: Boolean(userId),
    refreshProfile,
    noteLessonsUsed,
  };
}
