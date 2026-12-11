import { useState } from 'react';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { api } from '../lib/api';
import type { ApplicationStatus, Match } from '../types';
import { CoverLetterTab, CvTipsTab, InsightsTab, InterviewTab } from './AiTools';
import HighlightedAd from './HighlightedAd';
import ScoreBreakdown from './ScoreBreakdown';
import { scoreTone } from './ui';

const TABS = ['Job ad', 'Your fit', 'Cover letter', 'CV edits', 'Interview prep'] as const;
type Tab = (typeof TABS)[number];

export const STATUS_LABEL: Record<ApplicationStatus, string> = {
  saved: 'Saved', applied: 'Applied', interview: 'Interviewing', offer: 'Offer', rejected: 'Rejected',
};

function posted(raw: string | null): string | null {
  if (!raw) return null;
  const d = new Date(/^\d+$/.test(raw) ? Number(raw) * 1000 : raw);
  return isNaN(d.getTime()) ? null : d.toLocaleDateString();
}

export default function MatchDetail({ match, onUpdate, onBack }: { match: Match; onUpdate: (m: Match) => void; onBack?: () => void }) {
  const [tab, setTab] = useState<Tab>('Job ad');
  const [trackError, setTrackError] = useState('');
  const job = match.job;

  const track = async (status: ApplicationStatus) => {
    setTrackError('');
    try {
      await api.track(job.id, status, match.id);
      onUpdate({ ...match, application_status: status });
    } catch (e) { setTrackError((e as Error).message); }
  };

  const facts = [job.location || (job.remote ? 'Remote' : null), job.job_type, job.salary, posted(job.posted_at) && `Posted ${posted(job.posted_at)}`].filter(Boolean);

  return (
    <article className="px-5 py-6 md:px-8">
      {onBack && (
        <button onClick={onBack} className="mb-4 inline-flex items-center gap-1.5 text-sm text-ink-soft hover:text-ink">
          <ArrowLeft className="size-4" /> All matches
        </button>
      )}
      <header className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-2xl md:text-3xl font-bold">{job.title}</h2>
          <p className="mt-1 text-lg">{job.company}</p>
          <p className="mt-1 text-sm text-ink-soft">{facts.join(', ')}</p>
        </div>
        <div className="shrink-0 sm:text-right">
          <p className={`font-display text-5xl font-bold leading-none tabular-nums ${scoreTone(match.score)}`}>{match.score}</p>
          <p className="mt-1 text-sm text-ink-soft">match out of 100</p>
        </div>
      </header>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <a
          href={job.url} target="_blank" rel="noopener noreferrer"
          onClick={() => { if (!match.application_status) track('saved'); }}
          className="inline-flex h-10 items-center gap-2 rounded-md bg-pine px-4 font-medium text-white hover:bg-pine-dark"
        >
          Apply on {job.source} <ExternalLink className="size-4" aria-hidden />
        </a>
        <label className="inline-flex h-10 items-center gap-2 rounded-md border border-mist bg-white px-3 text-[15px]">
          <span className="text-ink-soft">Tracker</span>
          <select
            value={match.application_status ?? ''} onChange={(e) => track(e.target.value as ApplicationStatus)}
            className="bg-transparent font-medium focus:outline-none"
          >
            <option value="" disabled>Not tracked</option>
            {(Object.keys(STATUS_LABEL) as ApplicationStatus[]).map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
          </select>
        </label>
      </div>
      {trackError && <p className="mt-2 text-sm text-redline">{trackError}</p>}

      <section className="mt-8 grid gap-8 lg:grid-cols-[1fr_1fr]" aria-label="Why this score">
        <ScoreBreakdown match={match} />
        <div className="space-y-5">
          <div>
            <h3 className="text-base font-semibold">In your CV ({match.matched_skills.length})</h3>
            {match.matched_skills.length ? (
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {match.matched_skills.map((s) => (
                  <li key={s}><mark className="hl text-sm text-ink" title={match.evidence[s] || undefined}>{s}</mark></li>
                ))}
              </ul>
            ) : <p className="mt-1 text-sm text-ink-soft">None of the skills in this ad were found in your CV.</p>}
          </div>
          <div>
            <h3 className="text-base font-semibold">Missing ({match.missing_skills.length})</h3>
            {match.missing_skills.length ? (
              <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
                {match.missing_skills.map((s) => <li key={s} className="redline text-sm">{s}</li>)}
              </ul>
            ) : <p className="mt-1 text-sm text-ink-soft">You cover every skill this ad mentions.</p>}
          </div>
        </div>
      </section>

      <div className="mt-10 border-b border-mist" role="tablist" aria-label="Job tools">
        <div className="-mb-px flex gap-5 overflow-x-auto">
          {TABS.map((t) => (
            <button
              key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
              className={`shrink-0 border-b-2 pb-2.5 text-[15px] ${tab === t ? 'border-pine font-medium text-pine' : 'border-transparent text-ink-soft hover:text-ink'}`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>
      <div className="pt-6" role="tabpanel">
        {tab === 'Job ad' && <HighlightedAd text={job.description ?? ''} matched={match.matched_skills} missing={match.missing_skills} />}
        {tab === 'Your fit' && <InsightsTab match={match} onUpdate={onUpdate} />}
        {tab === 'Cover letter' && <CoverLetterTab match={match} />}
        {tab === 'CV edits' && <CvTipsTab match={match} onUpdate={onUpdate} />}
        {tab === 'Interview prep' && <InterviewTab match={match} onUpdate={onUpdate} />}
      </div>
      <p className="mt-10 text-sm text-ink-soft">Listing from {job.source}. Check the original ad before applying; details can change.</p>
    </article>
  );
}
