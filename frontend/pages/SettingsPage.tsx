import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Trash2 } from 'lucide-react';
import { Button, ErrorNote, Field, Input } from '../components/ui';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import type { Resume } from '../types';

function Section({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <section className="grid gap-4 border-t border-mist py-8 md:grid-cols-[220px_1fr] md:gap-10">
      <div>
        <h2 className="text-lg">{title}</h2>
        <p className="mt-1 text-sm text-ink-soft">{description}</p>
      </div>
      <div>{children}</div>
    </section>
  );
}

export default function SettingsPage() {
  const { user, setUser, logout } = useAuth();
  const [name, setName] = useState(user?.full_name ?? '');
  const [location, setLocation] = useState(user?.default_location ?? '');
  const [remoteOnly, setRemoteOnly] = useState(user?.remote_only ?? false);
  const [minScore, setMinScore] = useState(user?.min_match_score ?? 0);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [resumes, setResumes] = useState<Resume[]>([]);
  const [password, setPassword] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => { api.resumes().then(setResumes).catch(() => {}); }, []);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setSaved(false);
    try {
      setUser(await api.updateMe({ full_name: name || null, default_location: location || null, remote_only: remoteOnly, min_match_score: minScore }));
      setSaved(true);
    } catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  };

  const removeCv = async (r: Resume) => {
    if (!confirm(`Delete ${r.filename}? Past search results stay, but AI tools for them will stop working.`)) return;
    await api.deleteResume(r.id);
    setResumes((prev) => prev.filter((x) => x.id !== r.id));
  };

  const download = async () => {
    const data = await api.exportData();
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: 'jobmatch-data.json' });
    a.click();
    URL.revokeObjectURL(url);
  };

  const deleteAccount = async (e: FormEvent) => {
    e.preventDefault();
    if (!confirm('Permanently delete your account and all of its data? This cannot be undone.')) return;
    setDeleting(true);
    setDeleteError('');
    try { await api.deleteAccount(password); logout(); } catch (err) { setDeleteError((err as Error).message); setDeleting(false); }
  };

  return (
    <div className="mx-auto max-w-4xl px-5 py-8 md:py-12">
      <h1 className="text-3xl font-bold">Settings</h1>
      <p className="mt-2 text-ink-soft">Signed in as {user?.email}</p>

      <div className="mt-8">
        <Section title="Search preferences" description="Used to prefill new searches and filter results.">
          <form onSubmit={save} className="max-w-md space-y-4">
            <Field label="Name"><Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></Field>
            <Field label="Default location"><Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="e.g. Karachi" /></Field>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={remoteOnly} onChange={(e) => setRemoteOnly(e.target.checked)} className="size-4 accent-pine" />
              Only show remote jobs by default
            </label>
            <Field label={`Hide matches below ${minScore}%`}>
              <input type="range" min={0} max={90} step={5} value={minScore} onChange={(e) => setMinScore(Number(e.target.value))} className="w-full accent-pine" />
            </Field>
            <ErrorNote>{error}</ErrorNote>
            <div className="flex items-center gap-3">
              <Button type="submit" loading={busy}>Save preferences</Button>
              {saved && <span className="text-sm text-pine" role="status">Preferences saved</span>}
            </div>
          </form>
        </Section>

        <Section title="Your CVs" description="The newest CV is used for new searches.">
          {resumes.length ? (
            <ul className="divide-y divide-mist border-y border-mist">
              {resumes.map((r, i) => (
                <li key={r.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{r.filename}{i === 0 && <span className="ml-2 text-sm font-normal text-pine">in use</span>}</p>
                    <p className="text-sm text-ink-soft">{r.skills.length} skills, uploaded {new Date(r.created_at).toLocaleDateString()}</p>
                  </div>
                  <button onClick={() => removeCv(r)} aria-label={`Delete ${r.filename}`} className="p-1 text-ink-soft hover:text-redline"><Trash2 className="size-4" /></button>
                </li>
              ))}
            </ul>
          ) : <p className="text-ink-soft">No CVs uploaded. Add one from the Search page.</p>}
        </Section>

        <Section title="Your data" description="Download everything stored in your account as a JSON file.">
          <Button variant="secondary" onClick={download}>Download my data</Button>
        </Section>

        <Section title="Delete account" description="Removes your account, CVs, searches, cover letters and tracker for good.">
          <form onSubmit={deleteAccount} className="max-w-md space-y-3">
            <Field label="Confirm with your password">
              <Input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
            </Field>
            <ErrorNote>{deleteError}</ErrorNote>
            <Button type="submit" variant="danger" loading={deleting}>Delete my account</Button>
          </form>
        </Section>
      </div>
    </div>
  );
}
