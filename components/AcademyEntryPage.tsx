import { useState } from 'react';
import { accessToken } from '../auth';
import { SignInBox } from './SignInBox';
import { SiteFooter } from './LegalPages';

type RegisterCode = 'ok' | 'already_academy' | 'student_linked' | 'not_allowed' | 'auth_required' | 'error';

async function registerAcademy(): Promise<RegisterCode> {
  const token = await accessToken();
  if (!token) return 'auth_required';
  try {
    const response = await fetch('/api/register-academy', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    const body = await response.json() as { code?: string };
    if (body.code === 'ok' || body.code === 'already_academy' || body.code === 'student_linked' || body.code === 'not_allowed' || body.code === 'auth_required') {
      return body.code;
    }
  } catch {
    return 'error';
  }
  return 'error';
}

/** The separate academy entrance. A learner becomes an academy only by asking this server. */
export function AcademyEntryPage({
  signedIn,
  plan,
  academyRole,
}: {
  signedIn: boolean;
  plan: string | null;
  academyRole: 'owner' | 'student' | null;
}) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const academy = plan === 'academy';

  const register = async () => {
    if (busy) return;
    setBusy(true);
    setNote(null);
    const code = await registerAcademy();
    setBusy(false);
    if (code === 'ok' || code === 'already_academy') {
      window.location.href = '/academy';
      return;
    }
    if (code === 'student_linked') setNote('This account is already linked to an academy. Stay on the learner sign-in.');
    else if (code === 'not_allowed') setNote('This account cannot become an academy.');
    else setNote('The academy account could not be opened. Try again.');
  };

  return (
    <div className="flex min-h-screen flex-col items-center bg-[#e7eef6] px-3 py-6 text-[#172033] dark:bg-[#172033] dark:text-slate-100">
      <main className="w-full max-w-xl">
        <h1 className="text-3xl font-bold">Academy owners</h1>
        {!signedIn && (
          <>
            <p className="mt-3 text-base">Teachers and academy owners sign in here. A new academy does not need an invitation. Learners stay on their own account.</p>
            <div className="mt-6">
              <SignInBox submitLabel="Send academy link" formId="academy-sign-in" />
            </div>
            <p className="mt-4 text-center text-sm"><a className="underline" href="/">Learner sign-in</a></p>
          </>
        )}
        {signedIn && academy && (
          <>
            <p className="mt-3 text-base">Your academy account is signed in. The teacher panel, Tasks, and this academy’s scoreboard stay available.</p>
            <p className="mt-4">
              <a className="inline-flex min-h-11 items-center rounded-lg bg-blue-700 px-4 py-3 text-base font-bold text-white" href="/academy">Open my academy</a>
            </p>
          </>
        )}
        {signedIn && !academy && academyRole === 'student' && (
          <>
            <p className="mt-3 text-base">This account is linked to an academy as a student. Use the learner sign-in for lessons.</p>
            <p className="mt-4">
              <a className="inline-flex min-h-11 items-center rounded-lg bg-blue-700 px-4 py-3 text-base font-bold text-white" href="/">Continue as a learner</a>
            </p>
          </>
        )}
        {signedIn && !academy && academyRole !== 'student' && (
          <>
            <p className="mt-3 text-base">Make this account an academy. Your lessons, results, vocabulary, and badges stay here. Then name the academy and share a student code.</p>
            <button
              type="button"
              disabled={busy}
              onClick={() => { void register(); }}
              className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-blue-700 px-4 py-3 text-base font-bold text-white disabled:opacity-60"
            >
              {busy ? 'Opening...' : 'Open my academy'}
            </button>
            {note && <p className="mt-3 text-base" role="alert">{note}</p>}
          </>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
