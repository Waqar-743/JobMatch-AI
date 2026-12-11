import { useEffect, useState, type ReactNode } from 'react';
import { Check, Copy } from 'lucide-react';
import { api } from '../lib/api';
import type { CoverLetter, Match } from '../types';
import { Button, ErrorNote, Input, Spinner } from './ui';

type Update = (m: Match) => void;

function useAiAction(run: () => Promise<Match>, onUpdate: Update) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const go = async () => {
    setBusy(true);
    setError('');
    try { onUpdate(await run()); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  return { busy, error, go };
}

function Generate({ intro, label, busy, error, onClick }: { intro: string; label: string; busy: boolean; error: string; onClick: () => void }) {
  return (
    <div className="max-w-prose">
      <p className="text-ink-soft">{intro}</p>
      <Button className="mt-4" onClick={onClick} loading={busy}>{busy ? 'Writing…' : label}</Button>
      <div className="mt-3"><ErrorNote>{error}</ErrorNote></div>
    </div>
  );
}

function List({ title, items, marker }: { title: string; items: string[]; marker?: ReactNode }) {
  if (!items.length) return null;
  return (
    <section>
      <h3 className="text-base font-semibold">{title}</h3>
      <ul className="mt-2 space-y-2">
        {items.map((it, i) => <li key={i} className="flex gap-2">{marker}<span>{it}</span></li>)}
      </ul>
    </section>
  );
}

export function InsightsTab({ match, onUpdate }: { match: Match; onUpdate: Update }) {
  const a = useAiAction(() => api.insights(match.id), onUpdate);
  const ins = match.insights;
  if (!ins) return <Generate intro="Get a short, plain-language read on where you're strong for this job and what to address." label="Explain my fit" {...a} onClick={a.go} />;
  return (
    <div className="max-w-prose space-y-6">
      <p className="text-lg">{ins.summary}</p>
      <List title="Strengths" items={ins.strengths} marker={<span className="mt-2 size-2 shrink-0 rounded-full bg-highlight ring-1 ring-ink/20" />} />
      <List title="Gaps" items={ins.gaps} marker={<span className="mt-2 size-2 shrink-0 rounded-full bg-redline" />} />
      <List title="What to do" items={ins.tips} marker={<span className="mt-2 size-2 shrink-0 rounded-full bg-pine" />} />
    </div>
  );
}

export function CvTipsTab({ match, onUpdate }: { match: Match; onUpdate: Update }) {
  const a = useAiAction(() => api.cvSuggestions(match.id), onUpdate);
  const tips = match.cv_suggestions;
  if (!tips) return <Generate intro="Get specific edits that surface your real experience for this ad. It never suggests claiming skills you don't have." label="Suggest CV edits" {...a} onClick={a.go} />;
  return (
    <div className="max-w-prose space-y-6">
      <List title="Edits for this job" items={tips.suggestions} marker={<span className="mt-2 size-2 shrink-0 rounded-full bg-pine" />} />
      {tips.keywords_to_add.length > 0 && (
        <section>
          <h3 className="text-base font-semibold">Keywords to include, if they're true for you</h3>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {tips.keywords_to_add.map((k) => <li key={k} className="rounded border border-mist bg-white px-2 py-0.5 text-sm">{k}</li>)}
          </ul>
        </section>
      )}
    </div>
  );
}

export function InterviewTab({ match, onUpdate }: { match: Match; onUpdate: Update }) {
  const a = useAiAction(() => api.interviewPrep(match.id), onUpdate);
  const prep = match.interview_prep;
  if (!prep) return <Generate intro="Practise with questions this employer is likely to ask, based on the ad and your CV." label="Prepare interview questions" {...a} onClick={a.go} />;
  return (
    <ol className="max-w-prose space-y-3">
      {prep.questions.map((q, i) => (
        <li key={i}>
          <details className="group rounded-lg border border-mist bg-white px-4 py-3">
            <summary className="cursor-pointer list-none font-medium">
              <span className="mr-2 text-ink-soft tabular-nums">{i + 1}.</span>{q.question}
            </summary>
            <div className="mt-3 space-y-2 text-[15px]">
              <p><span className="font-medium">Why they ask: </span>{q.why_asked}</p>
              <p><span className="font-medium">How to answer: </span>{q.answer_tips}</p>
            </div>
          </details>
        </li>
      ))}
    </ol>
  );
}

const TONES = ['professional', 'enthusiastic', 'concise', 'friendly'] as const;

export function CoverLetterTab({ match }: { match: Match }) {
  const [letters, setLetters] = useState<CoverLetter[] | null>(null);
  const [current, setCurrent] = useState<CoverLetter | null>(null);
  const [draft, setDraft] = useState('');
  const [tone, setTone] = useState<(typeof TONES)[number]>('professional');
  const [words, setWords] = useState(300);
  const [instructions, setInstructions] = useState('');
  const [busy, setBusy] = useState<'' | 'write' | 'refine' | 'save'>('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    api.coverLetters(match.job.id).then((ls) => {
      setLetters(ls);
      if (ls[0]) { setCurrent(ls[0]); setDraft(ls[0].content); }
    }).catch((e) => setError(e.message));
  }, [match.job.id]);

  const run = async (kind: 'write' | 'refine' | 'save', fn: () => Promise<CoverLetter>) => {
    setBusy(kind);
    setError('');
    try {
      const cl = await fn();
      setLetters((prev) => [cl, ...(prev ?? []).filter((l) => l.id !== cl.id)]);
      setCurrent(cl);
      setDraft(cl.content);
      if (kind === 'refine') setInstructions('');
    } catch (e) { setError((e as Error).message); } finally { setBusy(''); }
  };

  const copy = async () => {
    await navigator.clipboard.writeText(draft);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  if (letters === null && !error) return <Spinner label="Loading cover letters" />;

  return (
    <div className="max-w-prose space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-sm">
          <span className="mb-1 block font-medium">Tone</span>
          <select value={tone} onChange={(e) => setTone(e.target.value as typeof tone)} className="h-10 rounded-md border border-mist bg-white px-2 capitalize">
            {TONES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium">Length</span>
          <select value={words} onChange={(e) => setWords(Number(e.target.value))} className="h-10 rounded-md border border-mist bg-white px-2">
            <option value={180}>Short (~180 words)</option>
            <option value={300}>Standard (~300 words)</option>
            <option value={450}>Detailed (~450 words)</option>
          </select>
        </label>
        <Button variant={current ? 'secondary' : 'primary'} loading={busy === 'write'} onClick={() => run('write', () => api.createCoverLetter(match.id, tone, words))}>
          {current ? 'Write a new draft' : 'Write cover letter'}
        </Button>
      </div>
      <ErrorNote>{error}</ErrorNote>

      {current && (
        <>
          <div className="flex items-center justify-between text-sm text-ink-soft">
            <span>Draft {current.version}{current.tone ? `, ${current.tone}` : ''}</span>
            {letters && letters.length > 1 && (
              <select
                aria-label="Earlier drafts" value={current.id}
                onChange={(e) => { const l = letters.find((x) => x.id === e.target.value)!; setCurrent(l); setDraft(l.content); }}
                className="h-8 rounded-md border border-mist bg-white px-2"
              >
                {letters.map((l) => <option key={l.id} value={l.id}>Draft {l.version}, {new Date(l.created_at).toLocaleString()}</option>)}
              </select>
            )}
          </div>
          <textarea
            value={draft} onChange={(e) => setDraft(e.target.value)} rows={16} aria-label="Cover letter"
            className="w-full rounded-lg border border-mist bg-white p-4 text-[15px] leading-7 focus:border-pine focus:outline-none focus:ring-2 focus:ring-pine/20"
          />
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={copy}>{copied ? <Check className="size-4" /> : <Copy className="size-4" />}{copied ? 'Copied' : 'Copy'}</Button>
            <Button variant="secondary" disabled={draft === current.content} loading={busy === 'save'} onClick={() => run('save', () => api.saveCoverLetter(current.id, draft))}>
              Save edits
            </Button>
          </div>
          <form
            className="flex flex-col gap-2 sm:flex-row"
            onSubmit={(e) => { e.preventDefault(); run('refine', () => api.refineCoverLetter(current.id, instructions)); }}
          >
            <Input value={instructions} onChange={(e) => setInstructions(e.target.value)} placeholder="Ask for a change, e.g. mention my final-year project" minLength={3} required />
            <Button type="submit" variant="secondary" loading={busy === 'refine'} className="shrink-0">Revise</Button>
          </form>
        </>
      )}
    </div>
  );
}
