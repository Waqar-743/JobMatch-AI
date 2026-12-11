import type { BreakdownKey, Match } from '../types';
import { ScoreStroke } from './ui';

const ROWS: { key: BreakdownKey; label: string; weight: string; explain: (m: Match) => string }[] = [
  {
    key: 'skills', label: 'Skills', weight: '50%',
    explain: (m) => {
      const total = m.matched_skills.length + m.missing_skills.length;
      return total ? `You have ${m.matched_skills.length} of the ${total} skills this ad mentions.` : 'The ad names no skills we recognise, so this part is left out.';
    },
  },
  { key: 'similarity', label: 'Wording', weight: '25%', explain: () => 'How closely your CV and the ad use the same terms.' },
  { key: 'title', label: 'Job title', weight: '15%', explain: () => 'How well the title fits your CV and what you searched for.' },
  {
    key: 'experience', label: 'Experience', weight: '10%',
    explain: () => 'Years in your CV compared with what the ad asks for.',
  },
];

export default function ScoreBreakdown({ match }: { match: Match }) {
  return (
    <dl className="space-y-4">
      {ROWS.map(({ key, label, weight, explain }) => {
        const value = match.breakdown[key];
        return (
          <div key={key}>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="font-medium">{label} <span className="text-sm font-normal text-ink-soft">({weight} of score)</span></dt>
              <dd className="tabular-nums">{value == null ? 'n/a' : `${value}%`}</dd>
            </div>
            <ScoreStroke score={value ?? 0} className="mt-1.5" />
            <p className="mt-1 text-sm text-ink-soft">{explain(match)}</p>
          </div>
        );
      })}
    </dl>
  );
}
