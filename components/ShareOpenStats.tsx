import { useEffect, useState } from 'react';
import { accessToken } from '../auth';
import { loadMyShareStats } from '../shareStore';
import { normalizeShareTotals, shareReportLines, type ShareStat, type ShareTotals } from '../shareOpens';

function StatList({ rows }: { rows: ShareStat[] }) {
  if (rows.length === 0) return <p className="text-base">No shared exercises yet.</p>;
  return (
    <ul className="space-y-3">
      {rows.map((row) => (
        <li key={row.shareRef} className="rounded-xl border border-slate-300 px-3 py-3 dark:border-slate-600">
          <p className="text-base font-bold">{row.title}</p>
          {shareReportLines(row).map((line) => <p key={line} className="text-base" data-share-opens="true">{line}</p>)}
        </li>
      ))}
    </ul>
  );
}

/** The signed-in learner sees only the exercises they shared. */
export function MyShareOpens() {
  const [rows, setRows] = useState<ShareStat[] | null>(null);
  useEffect(() => {
    let ignore = false;
    void loadMyShareStats().then((next) => {
      if (!ignore) setRows(next);
    });
    return () => { ignore = true; };
  }, []);
  if (!rows || rows.length === 0) return null;
  return (
    <section className="mt-8">
      <h2 className="text-xl font-bold">Shared exercises</h2>
      <div className="mt-3">
        <StatList rows={rows} />
      </div>
    </section>
  );
}

/** Totals for the admin account. Hidden for everyone else, and while the tables are not applied. */
export function AdminShareOpens() {
  const [totals, setTotals] = useState<ShareTotals | null>(null);
  const [waiting, setWaiting] = useState(false);
  useEffect(() => {
    let ignore = false;
    void (async () => {
      const token = await accessToken();
      if (!token) return;
      const response = await fetch('/api/share-open-stats', { headers: { Authorization: `Bearer ${token}` } });
      if (ignore || response.status === 401 || response.status === 403) return;
      const body = await response.json().catch(() => null) as { admin?: boolean; ready?: boolean; people?: number; channels?: unknown; exercises?: unknown } | null;
      if (!body || ignore || body.admin !== true) return;
      if (body.ready === false) {
        setWaiting(true);
        return;
      }
      setTotals(normalizeShareTotals(body));
    })();
    return () => { ignore = true; };
  }, []);
  if (!waiting && !totals) return null;
  return (
    <section className="mt-8">
      <h2 className="text-xl font-bold">Share totals</h2>
      {waiting && <p className="mt-2 text-base">The open counts start after the database update is applied.</p>}
      {totals && (
        <div className="mt-3 space-y-4">
          {shareReportLines(totals).map((line) => <p key={line} className="text-base font-semibold" data-share-opens="true">{line}</p>)}
          <StatList rows={totals.exercises} />
        </div>
      )}
    </section>
  );
}
