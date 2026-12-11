import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { Sparkles } from 'lucide-react';
import CvPanel from '../components/CvPanel';
import { Button, ErrorNote, Field, Input, Spinner } from '../components/ui';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import type { Resume, SearchSummary } from '../types';

export default function SearchPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [resume, setResume] = useState<Resume | null>(null);
  const [loading, setLoading] = useState(true);
  const [recent, setRecent] = useState<SearchSummary[]>([]);
  const [query, setQuery] = useState('');
  const [location, setLocation] = useState(user?.default_location ?? '');
  const [remoteOnly, setRemoteOnly] = useState(user?.remote_only ?? false);
  const [roles, setRoles] = useState<string[]>([]);
  const [rolesBusy, setRolesBusy] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([api.resumes(), api.searches()])
      .then(([rs, ss]) => { setResume(rs[0] ?? null); setRecent(ss.slice(0, 5)); })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const suggest = async () => {
    if (!resume) return;
    setRolesBusy(true);
    setError('');
    try {
      setRoles((await api.suggestRoles(resume.id)).roles);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setRolesBusy(false);
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const s = await api.startSearch({ query, location: location || undefined, remote_only: remoteOnly, resume_id: resume?.id });
      navigate(`/app/searches/${s.id}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  if (loading) return <div className="p-8"><Spinner label="Loading" /></div>;

  return (
    <div className="mx-auto max-w-3xl px-5 py-8 md:py-12">
      <h1 className="text-3xl md:text-4xl font-bold">
        {user?.full_name ? `Find your next role, ${user.full_name.split(' ')[0]}` : 'Find your next role'}
      </h1>
      <p className="mt-2 text-ink-soft">Each opening is scored against your CV. The best matches come first.</p>

      <section className="mt-8 rounded-xl border border-mist bg-white p-5 md:p-6" aria-labelledby="cv-heading">
        <h2 id="cv-heading" className="text-lg">Your CV</h2>
        <div className="mt-4"><CvPanel resume={resume} onChange={(r) => { setResume(r); setRoles([]); }} /></div>
      </section>

      <form onSubmit={submit} className="mt-6 space-y-4" aria-label="Job search">
        <Field label="Job title or keywords">
          <Input
            required minLength={2} value={query} onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. Python developer, data analyst, UI designer"
          />
        </Field>
        {resume && (
          <div className="flex flex-wrap items-center gap-2">
            {roles.map((r) => (
              <button
                key={r} type="button" onClick={() => setQuery(r)}
                className={`rounded-full border px-3 py-1 text-sm ${query === r ? 'border-pine bg-pine-tint text-pine' : 'border-mist bg-white hover:border-ink-soft'}`}
              >
                {r}
              </button>
            ))}
            {roles.length === 0 && (
              <button type="button" onClick={suggest} disabled={rolesBusy} className="inline-flex items-center gap-1.5 text-sm text-pine disabled:opacity-60">
                <Sparkles className="size-4" aria-hidden /> {rolesBusy ? 'Reading your CV…' : 'Suggest roles from my CV'}
              </button>
            )}
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
          <Field label="Location" hint="Optional. Leave empty to search everywhere.">
            <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="e.g. London, Berlin, Lahore" />
          </Field>
          <label className="flex h-11 items-center gap-2 sm:mb-7">
            <input type="checkbox" checked={remoteOnly} onChange={(e) => setRemoteOnly(e.target.checked)} className="size-4 accent-pine" />
            <span className="text-[15px]">Remote only</span>
          </label>
        </div>
        <ErrorNote>{error}</ErrorNote>
        <Button type="submit" loading={busy} disabled={!resume} className="w-full sm:w-auto px-6 h-11">
          Find matching jobs
        </Button>
        {!resume && <p className="text-sm text-ink-soft">Add your CV first so each job can be scored.</p>}
      </form>

      {recent.length > 0 && (
        <section className="mt-12" aria-labelledby="recent-heading">
          <h2 id="recent-heading" className="text-lg">Recent searches</h2>
          <ul className="mt-3 divide-y divide-mist border-y border-mist">
            {recent.map((s) => (
              <li key={s.id}>
                <Link to={`/app/searches/${s.id}`} className="flex items-center justify-between gap-4 py-3 hover:text-pine">
                  <span className="min-w-0 truncate">{s.query}{s.location ? `, ${s.location}` : ''}</span>
                  <span className="shrink-0 text-sm text-ink-soft">
                    {s.status === 'completed' ? `${s.match_count} jobs${s.best_score != null ? `, best ${s.best_score}%` : ''}` : s.status}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
