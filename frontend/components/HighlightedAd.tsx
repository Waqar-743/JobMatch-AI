import { useEffect, useMemo, useState } from 'react';
import { loadAliases, segment } from '../lib/highlight';

export default function HighlightedAd({ text, matched, missing }: { text: string; matched: string[]; missing: string[] }) {
  const [aliases, setAliases] = useState<Record<string, string[]>>({});
  useEffect(() => { loadAliases().then(setAliases); }, []);
  const parts = useMemo(() => segment(text, matched, missing, aliases), [text, matched, missing, aliases]);

  if (!text.trim()) return <p className="text-ink-soft">This job board didn't include a description. Open the ad for full details.</p>;
  return (
    <div>
      <p className="mb-4 flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-soft">
        <span><mark className="hl text-ink">Highlighted</mark> skills are in your CV</span>
        <span><span className="redline text-ink">Underlined</span> skills are missing from it</span>
      </p>
      <div className="whitespace-pre-line text-[15px] leading-7 max-w-[70ch]">
        {parts.map((p, i) =>
          p.kind === 'hit' ? <mark key={i} className="hl text-ink" title={`${p.skill}: in your CV`}>{p.text}</mark>
          : p.kind === 'miss' ? <span key={i} className="redline" title={`${p.skill}: not in your CV`}>{p.text}</span>
          : <span key={i}>{p.text}</span>,
        )}
      </div>
    </div>
  );
}
