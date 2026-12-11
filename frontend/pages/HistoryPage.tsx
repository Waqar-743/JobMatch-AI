import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Trash2 } from 'lucide-react';
import { EmptyState, ErrorNote, Spinner } from '../components/ui';
import { api } from '../lib/api';
import type { SearchSummary } from '../types';

const STATUS_TEXT: Record<SearchSummary['status'], string> = {
  queued: 'Waiting to start', running: 'Running', completed: 'Done', failed: "Didn't finish",
};

export default function HistoryPage() {
  const [searches, setSearches] = useState<SearchSummary[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => { api.searches().then(setSearches).catch((e) => setError(e.message)); }, []);

  const remove = async (s: SearchSummary) => {
    if (!confirm(`Delete the search for “${s.query}” and its results?`)) return;
    try {
      await api.deleteSearch(s.id);
      setSearches((prev) => prev?.filter((x) => x.id !== s.id) ?? null);
    } catch (e) { setError((e as Error).message); }
  };

  if (!searches && !error) return <div className="p-8"><Spinner label="Loading searches" /></div>;
  if (searches?.length === 0) {
    return <EmptyState title="No searches yet" action={<Link to="/app" className="font-medium text-pine underline underline-offset-4">Run your first search</Link>} />;
  }

  return (
    <div className="mx-auto max-w-3xl px-5 py-8 md:py-12">
      <h1 className="text-3xl font-bold">Search history</h1>
      <p className="mt-2 text-ink-soft">Results are saved, so you can come back to any search without running it again.</p>
      <div className="mt-4"><ErrorNote>{error}</ErrorNote></div>
      <table className="mt-6 w-full text-left">
        <thead className="border-b border-mist text-sm text-ink-soft">
          <tr>
            <th className="py-2 font-normal">Search</th>
            <th className="hidden py-2 font-normal sm:table-cell">Date</th>
            <th className="py-2 text-right font-normal">Results</th>
            <th className="w-10"><span className="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-mist">
          {searches?.map((s) => (
            <tr key={s.id}>
              <td className="py-3 pr-3">
                <Link to={`/app/searches/${s.id}`} className="font-medium hover:text-pine">{s.query}</Link>
                <p className="text-sm text-ink-soft">{[s.location, s.remote_only && 'remote only'].filter(Boolean).join(', ') || 'Anywhere'}</p>
              </td>
              <td className="hidden py-3 text-sm text-ink-soft sm:table-cell">{new Date(s.created_at).toLocaleDateString()}</td>
              <td className="py-3 text-right text-sm">
                {s.status === 'completed'
                  ? <>{s.match_count} jobs{s.best_score != null && <span className="block text-ink-soft">best {s.best_score}%</span>}</>
                  : <span className={s.status === 'failed' ? 'text-redline' : 'text-ink-soft'}>{STATUS_TEXT[s.status]}</span>}
              </td>
              <td className="py-3 text-right">
                {!['queued', 'running'].includes(s.status) && (
                  <button onClick={() => remove(s)} aria-label={`Delete search ${s.query}`} className="p-1 text-ink-soft hover:text-redline">
                    <Trash2 className="size-4" />
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
