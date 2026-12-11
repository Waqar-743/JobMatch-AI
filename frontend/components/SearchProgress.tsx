import { Check, LoaderCircle, X } from 'lucide-react';
import type { SearchEvent } from '../types';

export default function SearchProgress({ query, events }: { query: string; events: SearchEvent[] }) {
  const last = events[events.length - 1];
  return (
    <div className="mx-auto max-w-xl px-5 py-16">
      <h1 className="text-3xl font-bold">Searching for “{query}”</h1>
      <p className="mt-2 text-ink-soft">This usually takes 10–30 seconds. You can leave this page; the search keeps running.</p>
      <ol className="mt-8 space-y-3" aria-live="polite">
        {events.map((ev, i) => {
          const isLast = ev === last;
          const failed = ev.stage === 'error';
          const done = !isLast || ev.stage === 'done';
          return (
            <li key={`${ev.at}-${i}`} className="flex items-start gap-3">
              <span className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full ${failed ? 'bg-redline text-white' : done ? 'bg-pine text-white' : 'text-pine'}`}>
                {failed ? <X className="size-3.5" /> : done ? <Check className="size-3.5" /> : <LoaderCircle className="size-5 animate-spin" />}
              </span>
              <span className={isLast ? 'text-ink' : 'text-ink-soft'}>{ev.message}</span>
            </li>
          );
        })}
        {events.length === 0 && (
          <li className="flex items-center gap-3 text-ink-soft"><LoaderCircle className="size-5 animate-spin text-pine" /> Starting…</li>
        )}
      </ol>
    </div>
  );
}
