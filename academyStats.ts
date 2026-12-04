export const ACADEMY_INVITE_KEY = 'academyInvite';
export const ACADEMY_INVITE_DISMISSED_KEY = 'academyInviteDismissed';

/** Uppercase invite code of 6 to 8 letters or digits. Empty when it cannot be a code. */
export function normalizeInviteCode(raw: string): string {
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (cleaned.length < 6 || cleaned.length > 8) return '';
  return cleaned;
}

/** "1 test", "0 tests", "2 lessons". */
export function countPhrase(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

/** Full join link for this site, including deploy previews. */
export function inviteLink(origin: string, code: string): string {
  const base = origin.replace(/\/+$/, '');
  return `${base}/join?code=${encodeURIComponent(code)}`;
}

type CopyArea = {
  value: string;
  style: { position: string; left: string; top: string; opacity: string };
  setAttribute: (name: string, value: string) => void;
  focus: () => void;
  select: () => void;
};

/** Android browsers sometimes block navigator.clipboard. A hidden field still copies. */
export function copyWithHiddenTextarea(
  text: string,
  doc: {
    createElement: (tag: 'textarea') => CopyArea;
    body: { appendChild: (node: CopyArea) => void; removeChild: (node: CopyArea) => void };
    execCommand: (command: string) => boolean;
  },
): boolean {
  try {
    const area = doc.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.left = '-9999px';
    area.style.top = '0';
    area.style.opacity = '0';
    doc.body.appendChild(area);
    area.focus();
    area.select();
    const copied = doc.execCommand('copy');
    doc.body.removeChild(area);
    return copied;
  } catch {
    return false;
  }
}

export async function copyInviteText(
  text: string,
  tools?: {
    writeText?: (value: string) => Promise<void>;
    fallback?: (value: string) => boolean;
  },
): Promise<boolean> {
  const writeText = tools?.writeText
    ?? (typeof navigator !== 'undefined' && navigator.clipboard?.writeText
      ? navigator.clipboard.writeText.bind(navigator.clipboard)
      : undefined);
  if (writeText) {
    try {
      await writeText(text);
      return true;
    } catch {
      /* try the hidden field */
    }
  }
  const fallback = tools?.fallback ?? ((value: string) => {
    if (typeof document === 'undefined') return false;
    return copyWithHiddenTextarea(value, document as unknown as Parameters<typeof copyWithHiddenTextarea>[1]);
  });
  return fallback(text);
}

/**
 * How an academy owner identifies a student.
 * The @ and email when the student has a username. Email stays so a teacher can tell students apart.
 */
export function studentRosterLabel(displayName: string | null | undefined, email: string | null | undefined): string {
  const person = String(displayName ?? '').replace(/\s+/g, ' ').trim();
  const address = String(email ?? '').trim();
  if (person && address) return `${person} – ${address}`;
  if (person) return person;
  if (address) return address;
  return 'Student';
}

/** Bold line on an individual learner's header pill. The @ is the name. An email is never shown. */
export function individualPillName(displayName: string | null | undefined): string {
  const person = String(displayName ?? '').replace(/\s+/g, ' ').trim();
  const handle = person.startsWith('@') ? person : '';
  if (handle && /^@[A-Za-z0-9_]{3,24}$/.test(handle)) return handle.slice(0, 25);
  if (person && !person.includes('@')) return person.slice(0, 40);
  return 'Student';
}

/** Bold line on a student's pill. The @ first, then the part of the email before @, then "Student". */
export function studentPillName(displayName: string | null | undefined, email: string | null | undefined): string {
  const person = String(displayName ?? '').replace(/\s+/g, ' ').trim();
  if (person.startsWith('@') && /^@[A-Za-z0-9_]{3,24}$/.test(person)) return person.slice(0, 25);
  if (person && !person.includes('@')) return person;
  const local = String(email ?? '').split('@')[0]?.trim() ?? '';
  if (local) return local;
  return 'Student';
}

/**
 * Public academy name. The owner's profile display name wins.
 * Otherwise the academy record name, then "Academy".
 */
export function academyPillName(ownerDisplayName: string | null | undefined, academyRecordName: string | null | undefined): string {
  const person = String(ownerDisplayName ?? '').replace(/\s+/g, ' ').trim();
  if (person) return person;
  const academy = String(academyRecordName ?? '').trim();
  return academy || 'Academy';
}

/** The academy entrance and the owner panel. A stored invite must not pull someone off these. */
export function isAcademyRoute(path: string): boolean {
  const clean = path.replace(/\/+$/, '') || '/';
  return clean === '/academy' || clean === '/academy-sign-in' || clean.startsWith('/academy/');
}

/**
 * After sign-in, send the person back to the stored invite.
 * Already being on /join does not navigate again. Members and academy routes are left alone.
 */
export function resumeInvitePath(input: {
  signedIn: boolean;
  academyRole: 'owner' | 'student' | null;
  plan: string | null;
  path: string;
  code: string;
  dismissed: string;
}): string | null {
  if (!input.signedIn) return null;
  if (input.academyRole === 'student' || input.plan === 'academy') return null;
  if (isAcademyRoute(input.path)) return null;
  const code = normalizeInviteCode(input.code);
  if (!code || input.dismissed === code) return null;
  if (input.path.replace(/\/+$/, '') === '/join') return null;
  return `/join?code=${code}`;
}

/** Drop a pending invite so a code that matches no academy cannot resume. */
export function clearStoredAcademyInvite(storage: Pick<Storage, 'removeItem'>): void {
  storage.removeItem(ACADEMY_INVITE_KEY);
  storage.removeItem(ACADEMY_INVITE_DISMISSED_KEY);
}

/** Signed-out invite banner. A null name means the academy name is not available yet. */
export function inviteBannerText(name: string | null): string {
  const academy = name?.trim() || 'an academy';
  return `You have been invited to join ${academy}. Sign in or create an account to join.`;
}

export function joinResultMessage(result: string): string | null {
  if (result === 'ok') return null;
  if (result === 'invalid_code') return 'That code does not match an academy.';
  if (result === 'academy_full') return 'This academy is full.';
  if (result === 'academy_inactive') return 'This academy is not accepting students right now.';
  if (result === 'already_member') return 'You already belong to an academy.';
  if (result === 'missing') return 'Academy joining will work after the database update.';
  return 'Could not join. Try again.';
}

/** Monday 00:00 in the local timezone. */
export function startOfLocalWeek(date: Date): Date {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = start.getDay();
  const fromMonday = day === 0 ? 6 : day - 1;
  start.setDate(start.getDate() - fromMonday);
  start.setHours(0, 0, 0, 0);
  return start;
}

export function countTestsThisWeek(dates: Date[], now = new Date()): number {
  const start = startOfLocalWeek(now).getTime();
  const end = now.getTime();
  return dates.filter((date) => {
    const time = date.getTime();
    return time >= start && time <= end;
  }).length;
}
