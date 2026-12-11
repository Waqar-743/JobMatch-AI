import { Link, useParams } from 'react-router';
import SearchProgress from '../components/SearchProgress';
import { EmptyState, ErrorNote, Spinner } from '../components/ui';
import { useSearch } from '../lib/useSearch';

export default function ResultsPage() {
  const { id = '' } = useParams();
  const { search, events, error, running } = useSearch(id);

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
  return (
    <ul className="p-8">{search.matches.map((m) => <li key={m.id}>{m.score}% {m.job.title}</li>)}</ul>
  );
}
