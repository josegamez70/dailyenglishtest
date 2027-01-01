import React, { useState } from 'react';
import { sendMagicLink } from '../auth';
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
  locale?: 'en' | 'es';
  hint?: string;
  placeholder?: string;
}) {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const spanish = locale === 'es';
  const copy = spanish
    ? {
      prompt: 'Entra. Daily English Test es gratis por ahora.',
      hint: hint ?? 'Te enviamos un enlace para entrar. Sin contraseña. Gratis',
      email: 'Email',
      sending: 'Enviando...',
      sent: 'Revisa tu email: te hemos enviado el enlace para entrar.',
      fallbackError: 'No se pudo enviar el email. Inténtalo de nuevo.',
      close: 'Cerrar',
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

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await sendMagicLink(email, signInReturnUrl(window.location));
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
        {spanish ? (
          <>
            Al entrar aceptas nuestros <a href="/terms" className="underline">Términos</a> y la <a href="/privacy" className="underline">Política de privacidad</a>.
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
