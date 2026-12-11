import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import MatchDetail, { STATUS_LABEL } from '../components/MatchDetail';
import SearchProgress from '../components/SearchProgress';
import { EmptyState, ErrorNote, ScoreStroke, Spinner, scoreTone } from '../components/ui';
import { useAuth } from '../lib/auth';
import { useSearch } from '../lib/useSearch';
import type { Match } from '../types';

export default function ResultsPage() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const { search, events, error, running } = useSearch(id);
  const [params, setParams] = useSearchParams();
  const [matches, setMatches] = useState<Match[]>([]);
  const [minScore, setMinScore] = useState(user?.min_match_score ?? 0);
  const [remoteOnly, setRemoteOnly] = useState(false);

  useEffect(() => { if (search) setMatches(search.matches); }, [search]);

  const visible = useMemo(
    () => matches.filter((m) => m.score >= minScore && (!remoteOnly || m.job.remote || /remote/i.test(m.job.location ?? ''))),
    [matches, minScore, remoteOnly],
  );
  const selectedId = params.get('job');
  const selected = matches.find((m) => m.id === selectedId) ?? null;
  const desktopSelected = selected ?? visible[0] ?? null;
  const select = (m: Match | null) => setParams(m ? { job: m.id } : {}, { replace: !m });
  const update = (m: Match) => setMatches((prev) => prev.map((x) => (x.id === m.id ? m : x)));

  if (error) return <div className="mx-auto max-w-xl p-8"><ErrorNote>{error}</ErrorNote></div>;
  if (!search) return <div className="p-8"><Spinner label="Loading search" /></div>;
  if (running) return <SearchProgress query={search.query} events={events} />;
  if (search.status === 'failed') {
    return (
      <EmptyState title="This search didn't finish" action={<Link to="/app" className="font-medium text-pine underline underline-offset-4">Start a new search</Link>}>
        {search.error || 'Something went wrong while fetching jobs.'}
      </EmptyState>
    );
  }
  if (!matches.length) {
    return (
      <EmptyState title="No openings found" action={<Link to="/app" className="font-medium text-pine underline underline-offset-4">Try another search</Link>}>
        The job boards had nothing for “{search.query}”{search.location ? ` in ${search.location}` : ''}. A broader title or no location usually helps.
      </EmptyState>
    );
  }

  const list = (
    <div className="flex h-full flex-col">
      <div className="border-b border-mist px-5 py-4">
        <h1 className="text-xl font-bold">{search.query}{search.location ? `, ${search.location}` : ''}</h1>
        <p className="text-sm text-ink-soft">{visible.length} of {matches.length} jobs shown, best match first</p>
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
          <label className="flex items-center gap-2">
            Min. score
            <input type="range" min={0} max={90} step={10} value={minScore} onChange={(e) => setMinScore(Number(e.target.value))} className="w-24 accent-pine" />
            <span className="w-7 tabular-nums">{minScore}</span>
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={remoteOnly} onChange={(e) => setRemoteOnly(e.target.checked)} className="size-4 accent-pine" /> Remote only
          </label>
        </div>
      </div>
      <ul className="flex-1 overflow-y-auto divide-y divide-mist">
        {visible.map((m) => {
          const active = desktopSelected?.id === m.id;
          return (
            <li key={m.id}>
              <button
                onClick={() => select(m)} aria-current={active}
                className={`w-full px-5 py-4 text-left transition-colors ${active ? 'md:bg-white md:shadow-[inset_3px_0_0_var(--color-pine)]' : 'hover:bg-white/60'}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium leading-snug">{m.job.title}</p>
                    <p className="truncate text-sm text-ink-soft">{m.job.company}{m.job.location ? `, ${m.job.location}` : ''}</p>
                  </div>
                  <span className={`font-display text-2xl font-bold tabular-nums ${scoreTone(m.score)}`}>{m.score}</span>
                </div>
                <ScoreStroke score={m.score} className="mt-2.5" />
                {m.application_status && <p className="mt-2 text-xs font-medium text-pine">{STATUS_LABEL[m.application_status]}</p>}
              </button>
            </li>
          );
        })}
        {!visible.length && <li className="px-5 py-8 text-sm text-ink-soft">No jobs pass these filters. Lower the minimum score to see more.</li>}
      </ul>
    </div>
  );

  return (
    <>
      {/* Mobile: list, or the chosen job full screen */}
      <div className="md:hidden">
        {selected ? <MatchDetail match={selected} onUpdate={update} onBack={() => select(null)} /> : list}
      </div>
      {/* Desktop: two panes */}
      <div className="hidden md:grid md:h-dvh md:grid-cols-[minmax(300px,380px)_1fr]">
        <div className="min-h-0 border-r border-mist">{list}</div>
        <div className="min-h-0 overflow-y-auto">
          {desktopSelected ? <MatchDetail match={desktopSelected} onUpdate={update} /> : <EmptyState title="Choose a job to see the details" />}
        </div>
      </div>
    </>
  );
}
