import { api } from './api';

let aliasesPromise: Promise<Record<string, string[]>> | null = null;
export const loadAliases = () => (aliasesPromise ??= api.skillAliases().catch(() => ({})));

export interface Segment { text: string; kind?: 'hit' | 'miss'; skill?: string }

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Split text into plain / matched-skill / missing-skill segments. */
export function segment(
  text: string, matched: string[], missing: string[], aliases: Record<string, string[]>,
): Segment[] {
  const lookup = new Map<string, { skill: string; kind: 'hit' | 'miss' }>();
  const add = (skills: string[], kind: 'hit' | 'miss') => {
    for (const skill of skills) {
      for (const a of aliases[skill] ?? [skill.toLowerCase()]) lookup.set(a.toLowerCase(), { skill, kind });
    }
  };
  add(missing, 'miss');
  add(matched, 'hit');
  if (!lookup.size) return [{ text }];

  const pattern = [...lookup.keys()].sort((a, b) => b.length - a.length).map(escape).join('|');
  const re = new RegExp(`(?<![a-z0-9+#])(${pattern})(?![a-z0-9+#])`, 'gi');
  const out: Segment[] = [];
  let last = 0;
  for (const m of text.matchAll(re)) {
    const idx = m.index ?? 0;
    if (idx > last) out.push({ text: text.slice(last, idx) });
    const hit = lookup.get(m[0].toLowerCase());
    out.push({ text: m[0], kind: hit?.kind, skill: hit?.skill });
    last = idx + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}
