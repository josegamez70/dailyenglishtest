import { useEffect, useState } from 'react';
import { DIGEST_BLOCKS_ON, type DigestBlocks } from '../dailyDigestBlocks';
import { loadDailyEmailPrefs, saveDailyEmailPrefs } from '../dailyEmailPrefs';

const BLOCKS: { key: keyof DigestBlocks; column: 'daily_digest_tasks' | 'daily_digest_vhs' | 'daily_digest_situations' | 'daily_digest_scoreboard'; label: string; hint: string }[] = [
  { key: 'tasks', column: 'daily_digest_tasks', label: 'Task packs', hint: 'Today\'s reading, listening, and grammar packs.' },
  { key: 'vhs', column: 'daily_digest_vhs', label: 'VHS tape of the day', hint: 'The Video Club scene for today.' },
  { key: 'situations', column: 'daily_digest_situations', label: 'Real Life Situations', hint: 'Today\'s conversations for B1, B2, and C1.' },
  { key: 'scoreboard', column: 'daily_digest_scoreboard', label: 'Yesterday\'s scoreboard', hint: 'The top 3 Daily Challenge and practice results from yesterday.' },
];

function SwitchRow({
  id,
  label,
  hint,
  on,
  disabled,
  onToggle,
}: {
  id: string;
  label: string;
  hint: string;
  on: boolean;
  disabled?: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-base font-semibold" id={`${id}-label`}>{label}</p>
        <p className="text-sm text-slate-600 dark:text-slate-300">{hint}</p>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={on}
        aria-labelledby={`${id}-label`}
        disabled={disabled}
        onClick={onToggle}
        className={on
          ? 'quiz-advance min-h-11 shrink-0 rounded-lg bg-blue-700 px-4 py-2 text-base font-bold text-white disabled:opacity-60'
          : 'min-h-11 shrink-0 rounded-lg border-2 border-slate-700 px-4 py-2 text-base font-bold disabled:opacity-60 dark:border-slate-200'}
      >
        {on ? 'On' : 'Off'}
      </button>
    </div>
  );
}

export function DailyEmailSettings({ userId }: { userId: string | null }) {
  const [receive, setReceive] = useState(true);
  const [blocks, setBlocks] = useState<DigestBlocks>({ ...DIGEST_BLOCKS_ON });
  const [taskPackEmailsOff, setTaskPackEmailsOff] = useState(false);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [blocksReady, setBlocksReady] = useState(true);
  const [optOutReady, setOptOutReady] = useState(true);

  useEffect(() => {
    if (!userId) return undefined;
    let ignore = false;
    void loadDailyEmailPrefs(userId).then((prefs) => {
      if (ignore) return;
      setReceive(prefs.receive);
      setBlocks(prefs.blocks);
      setTaskPackEmailsOff(prefs.taskPackEmailsOff);
      setBlocksReady(prefs.blocksReady);
      setOptOutReady(prefs.optOutReady);
      if (prefs.missing) setStatus('These choices will save after the database update.');
    });
    return () => {
      ignore = true;
    };
  }, [userId]);

  useEffect(() => {
    const hash = window.location.hash;
    const params = new URLSearchParams(window.location.search);
    if (hash !== '#daily-email' && params.get('daily-email') !== '1') return undefined;
    const timer = window.setTimeout(() => {
      document.getElementById('daily-email')?.scrollIntoView({ block: 'start' });
    }, 50);
    return () => window.clearTimeout(timer);
  }, []);

  const persist = async (patch: Parameters<typeof saveDailyEmailPrefs>[1], revert: () => void) => {
    if (!userId || busy) return;
    setBusy(true);
    setStatus('Saving...');
    const result = await saveDailyEmailPrefs(userId, patch);
    setBusy(false);
    if (!result.ok) {
      revert();
      setStatus(result.missing
        ? 'These choices will save after the database update.'
        : 'Could not save. Try again.');
      return;
    }
    setStatus('Saved');
  };

  return (
    <section id="daily-email" className="scroll-mt-4 space-y-4 border-t border-slate-300 pt-5 dark:border-slate-600">
      <h2 className="text-xl font-bold">Daily email</h2>
      <p className="text-sm text-slate-600 dark:text-slate-300">
        One morning message with the parts you leave on. Turning a part off does not stop Task packs in the app.
      </p>
      <SwitchRow
        id="daily-email-receive"
        label="Receive the daily email"
        hint="Turn this off to stop the whole daily email. You can turn it back on here."
        on={receive}
        disabled={!userId || busy || !optOutReady}
        onToggle={() => {
          const next = !receive;
          setReceive(next);
          void persist({ daily_digest_opt_out: !next }, () => setReceive(!next));
        }}
      />
      {taskPackEmailsOff && (
        <p className="text-sm text-slate-700 dark:text-slate-200">
          Task packs emails are off, so the daily email stays paused. Turn Task packs email reminders back on from the <a className="underline" href="/tasks">Tasks page</a>.
        </p>
      )}
      <fieldset className="space-y-4" disabled={!receive}>
        <legend className="text-sm font-semibold">What to include</legend>
        {BLOCKS.map((block) => (
          <SwitchRow
            key={block.key}
            id={`daily-email-${block.key}`}
            label={block.label}
            hint={block.hint}
            on={blocks[block.key]}
            disabled={!userId || busy || !receive || !blocksReady}
            onToggle={() => {
              const next = !blocks[block.key];
              setBlocks((current) => ({ ...current, [block.key]: next }));
              void persist({ [block.column]: next }, () => {
                setBlocks((current) => ({ ...current, [block.key]: !next }));
              });
            }}
          />
        ))}
      </fieldset>
      {!receive && (
        <p className="text-sm text-slate-600 dark:text-slate-300">Turn the daily email back on to change these parts.</p>
      )}
      {receive && !blocks.tasks && !blocks.vhs && !blocks.situations && !blocks.scoreboard && (
        <p className="text-sm text-slate-700 dark:text-slate-200">All four parts are off, so no daily email is sent.</p>
      )}
      {status && <p className="text-base font-semibold" role="status">{status}</p>}
    </section>
  );
}
