import React, { useState } from 'react';
import { sendMagicLink } from '../auth';
import { firstContactCopy } from '../firstContactCopy';
import { legalHref, rememberSignInLocale, signInReturnLocale, withLocaleReturnUrl, type UiLocale } from '../locale';
import { signInReturnUrl } from '../returnPath';

export function SignInBox({
  prompt,
  onClose,
  submitLabel = 'Send link',
  formId = 'sign-in',
  locale = 'en',
  hint,
  placeholder,
}: {
  prompt?: boolean;
  onClose?: () => void;
  submitLabel?: string;
  formId?: string;
  locale?: 'en' | UiLocale;
  hint?: string;
  placeholder?: string;
}) {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const localized = locale === 'es' || locale === 'it';
  const copy = localized
    ? {
      ...firstContactCopy(locale).signIn,
      hint: hint ?? firstContactCopy(locale).signIn.hint,
    }
    : {
      prompt: 'Sign in. Daily English Test is free for now.',
      hint: hint ?? "We'll email you a sign-in link. No password needed.",
      email: 'Email',
      sending: 'Sending...',
      sent: 'Check your email for your sign-in link.',
      fallbackError: 'The email could not be sent. Try again.',
      close: 'Close',
    };
  const legal = localized ? firstContactCopy(locale).legalAccept : null;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const signupLocale = rememberSignInLocale(locale);
      await sendMagicLink(
        email,
        withLocaleReturnUrl(signInReturnUrl(window.location), signInReturnLocale(locale)),
        signupLocale,
      );
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : copy.fallbackError);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      id={formId}
      onSubmit={submit}
      className="mx-auto mb-4 w-full max-w-xl scroll-mt-4 rounded-lg border border-slate-300 bg-white p-4 text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-50"
    >
      {prompt && <p className="mb-2 text-base font-semibold">{copy.prompt}</p>}
      <p className="text-base">{copy.hint}</p>
      <label className="mt-3 block text-sm font-semibold" htmlFor="sign-in-email">
        {copy.email}
      </label>
      <div className="mt-1 flex flex-col gap-2 sm:flex-row">
        <input
          id="sign-in-email"
          type="email"
          required
          autoComplete="email"
          placeholder={placeholder}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="min-h-11 w-full rounded-lg border border-slate-400 px-3 py-2 text-base text-slate-900 dark:border-slate-500 dark:bg-slate-900 dark:text-slate-50"
        />
        <button
          type="submit"
          disabled={busy}
          className="min-h-11 w-full shrink-0 rounded-lg bg-blue-700 px-4 py-2 text-base font-bold text-white hover:bg-blue-800 disabled:opacity-60 sm:w-auto"
        >
          {busy ? copy.sending : submitLabel}
        </button>
      </div>
      {sent && <p className="mt-3 text-base font-semibold">{copy.sent}</p>}
      {error && <p className="mt-3 text-base text-red-800 dark:text-red-300">{error}</p>}
      <p className="mt-3 text-sm">
        {legal ? (
          <>
            {legal.beforeTerms}<a href={legalHref('terms', locale)} className="underline">{legal.terms}</a>{legal.middle}<a href={legalHref('privacy', locale)} className="underline">{legal.privacy}</a>{legal.after}
          </>
        ) : (
          <>
            By signing in you agree to our <a href="/terms" className="underline">Terms</a> and <a href="/privacy" className="underline">Privacy Policy</a>.
          </>
        )}
      </p>
      {onClose && (
        <button type="button" onClick={onClose} className="mt-3 text-sm font-semibold underline">
          {copy.close}
        </button>
      )}
    </form>
  );
}
