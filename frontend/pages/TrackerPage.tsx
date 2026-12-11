import { useCallback, useEffect, useState, type DragEvent } from 'react';
import { Link } from 'react-router';
import { CalendarClock, ExternalLink, Trash2, X } from 'lucide-react';
import { STATUS_LABEL } from '../components/MatchDetail';
import { Button, EmptyState, ErrorNote, Spinner } from '../components/ui';
import { api } from '../lib/api';
import type { Application, ApplicationStats, ApplicationStatus } from '../types';

const COLUMNS: ApplicationStatus[] = ['saved', 'applied', 'interview', 'offer', 'rejected'];

const isDue = (a: Application) =>
  !!a.follow_up_at && !['offer', 'rejected'].includes(a.status) && new Date(a.follow_up_at) <= new Date();

const toDateInput = (iso: string | null) => (iso ? iso.slice(0, 10) : '');

function EditPanel({ app, onClose, onSaved, onRemoved }: {
  app: Application; onClose: () => void; onSaved: (a: Application) => void; onRemoved: (id: string) => void;
}) {
  const [notes, setNotes] = useState(app.notes ?? '');
  const [followUp, setFollowUp] = useState(toDateInput(app.follow_up_at));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      onSaved(await api.updateApplication(app.id, { notes, follow_up_at: followUp ? new Date(followUp + 'T09:00:00').toISOString() : null }));
      onClose();
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };

  const remove = async () => {
    if (!confirm(`Remove ${app.job.title} at ${app.job.company} from your tracker?`)) return;
    try { await api.untrack(app.id); onRemoved(app.id); onClose(); } catch (e) { setError((e as Error).message); }
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-ink/30" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={`Edit ${app.job.title}`} onClick={(e) => e.stopPropagation()}
        className="h-full w-full max-w-md overflow-y-auto bg-paper p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold">{app.job.title}</h2>
            <p className="text-ink-soft">{app.job.company}</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="text-ink-soft hover:text-ink"><X className="size-5" /></button>
        </div>
        <a href={app.job.url} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-pine underline underline-offset-4">
          Open the job ad <ExternalLink className="size-3.5" />
        </a>
        {app.applied_at && <p className="mt-4 text-sm text-ink-soft">Applied {new Date(app.applied_at).toLocaleDateString()}</p>}
        <label className="mt-6 block">
          <span className="mb-1.5 block text-sm font-medium">Follow up on</span>
          <input type="date" value={followUp} onChange={(e) => setFollowUp(e.target.value)} className="h-11 rounded-md border border-mist bg-white px-3" />
        </label>
        <label className="mt-5 block">
          <span className="mb-1.5 block text-sm font-medium">Notes</span>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={8} placeholder="Recruiter name, interview dates, salary discussed…"
            className="w-full rounded-md border border-mist bg-white p-3 text-[15px] focus:border-pine focus:outline-none focus:ring-2 focus:ring-pine/20" />
        </label>
        <div className="mt-3"><ErrorNote>{error}</ErrorNote></div>
        <div className="mt-5 flex items-center justify-between">
          <Button variant="ghost" onClick={remove} className="text-redline hover:text-redline"><Trash2 className="size-4" /> Remove</Button>
          <Button onClick={save} loading={busy}>Save</Button>
        </div>
      </div>
    </div>
  );
}

export default function TrackerPage() {
  const [apps, setApps] = useState<Application[] | null>(null);
  const [stats, setStats] = useState<ApplicationStats | null>(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<Application | null>(null);
  const [dragOver, setDragOver] = useState<ApplicationStatus | null>(null);

  const refreshStats = useCallback(() => api.applicationStats().then(setStats).catch(() => {}), []);
  useEffect(() => {
    api.applications().then(setApps).catch((e) => setError(e.message));
    refreshStats();
  }, [refreshStats]);

  const replace = (a: Application) => setApps((prev) => prev?.map((x) => (x.id === a.id ? a : x)) ?? null);

  const move = async (app: Application, status: ApplicationStatus) => {
    if (app.status === status) return;
    replace({ ...app, status }); // optimistic
    try { replace(await api.updateApplication(app.id, { status })); refreshStats(); }
    catch (e) { replace(app); setError((e as Error).message); }
  };

  const onDrop = (e: DragEvent, status: ApplicationStatus) => {
    e.preventDefault();
    setDragOver(null);
    const app = apps?.find((a) => a.id === e.dataTransfer.getData('text/plain'));
    if (app) move(app, status);
  };

  if (!apps && !error) return <div className="p-8"><Spinner label="Loading your tracker" /></div>;
  if (apps && apps.length === 0) {
    return (
      <EmptyState title="Nothing tracked yet" action={<Link to="/app" className="font-medium text-pine underline underline-offset-4">Find jobs to track</Link>}>
        Save a job from your search results and it appears here. Move it along as you apply, interview and hear back.
      </EmptyState>
    );
  }

  return (
    <div className="px-5 py-8 md:px-8">
      <h1 className="text-3xl font-bold">Applications</h1>
      {stats && (
        <p className="mt-2 text-ink-soft">
          {stats.total} tracked
          {stats.response_rate != null && `, ${stats.response_rate}% of applications reached an interview or offer`}
          {stats.follow_ups_due > 0 && <span className="text-redline">, {stats.follow_ups_due} follow-up{stats.follow_ups_due > 1 ? 's' : ''} due</span>}
        </p>
      )}
      <div className="mt-2"><ErrorNote>{error}</ErrorNote></div>

      <div className="mt-6 grid gap-4 md:grid-flow-col md:auto-cols-[minmax(190px,1fr)] md:overflow-x-auto md:pb-4">
        {COLUMNS.map((col) => {
          const items = apps?.filter((a) => a.status === col) ?? [];
          return (
            <section
              key={col} aria-label={STATUS_LABEL[col]}
              onDragOver={(e) => { e.preventDefault(); setDragOver(col); }} onDragLeave={() => setDragOver(null)} onDrop={(e) => onDrop(e, col)}
              className={`rounded-xl p-3 transition-colors ${dragOver === col ? 'bg-pine-tint' : 'bg-mist/40'}`}
            >
              <h2 className="flex items-center justify-between px-1 text-base">
                {STATUS_LABEL[col]} <span className="text-sm font-normal text-ink-soft tabular-nums">{items.length}</span>
              </h2>
              <ul className="mt-3 space-y-2 min-h-12">
                {items.map((a) => (
                  <li
                    key={a.id} draggable onDragStart={(e) => e.dataTransfer.setData('text/plain', a.id)}
                    className="cursor-grab rounded-lg border border-mist bg-white p-3 active:cursor-grabbing"
                  >
                    <button onClick={() => setEditing(a)} className="block w-full text-left">
                      <p className="font-medium leading-snug">{a.job.title}</p>
                      <p className="text-sm text-ink-soft">{a.job.company}</p>
                    </button>
                    <div className="mt-2 flex items-center justify-between gap-2 text-sm">
                      {a.score != null ? <span className="tabular-nums text-ink-soft">{a.score}% match</span> : <span />}
                      {a.follow_up_at && (
                        <span className={`inline-flex items-center gap-1 ${isDue(a) ? 'text-redline' : 'text-ink-soft'}`}>
                          <CalendarClock className="size-3.5" aria-hidden />{new Date(a.follow_up_at).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                    <select
                      aria-label={`Move ${a.job.title}`} value={a.status} onChange={(e) => move(a, e.target.value as ApplicationStatus)}
                      className="mt-2 h-8 w-full rounded border border-mist bg-paper px-1.5 text-sm"
                    >
                      {COLUMNS.map((c) => <option key={c} value={c}>{STATUS_LABEL[c]}</option>)}
                    </select>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
      {editing && (
        <EditPanel
          app={editing} onClose={() => setEditing(null)}
          onSaved={(a) => { replace(a); refreshStats(); }}
          onRemoved={(id) => { setApps((p) => p?.filter((x) => x.id !== id) ?? null); refreshStats(); }}
        />
      )}
    </div>
  );
}
