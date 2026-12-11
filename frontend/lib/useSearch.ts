import { useCallback, useEffect, useRef, useState } from 'react';
import { api, tokenStore, wsUrl } from './api';
import type { SearchDetail, SearchEvent } from '../types';

const ACTIVE = new Set(['queued', 'running']);

/**
 * Loads a search and, while it runs, follows live progress over WebSocket.
 * Falls back to polling if the WebSocket can't connect (some hosts block it).
 */
export function useSearch(id: string) {
  const [search, setSearch] = useState<SearchDetail | null>(null);
  const [events, setEvents] = useState<SearchEvent[]>([]);
  const [error, setError] = useState('');
  const pollRef = useRef<number | undefined>(undefined);

  const load = useCallback(async () => {
    try {
      const s = await api.search(id);
      setSearch(s);
      setEvents(s.events);
      return s;
    } catch (e) {
      setError((e as Error).message);
      return null;
    }
  }, [id]);

  useEffect(() => {
    let ws: WebSocket | null = null;
    let closed = false;

    const startPolling = () => {
      if (pollRef.current) return;
      pollRef.current = window.setInterval(async () => {
        const s = await load();
        if (s && !ACTIVE.has(s.status)) window.clearInterval(pollRef.current);
      }, 3000);
    };

    load().then((s) => {
      if (closed || !s || !ACTIVE.has(s.status)) return;
      ws = new WebSocket(wsUrl(`/ws/searches/${id}?token=${encodeURIComponent(tokenStore.get() ?? '')}`));
      const seen = new Set<string>();
      ws.onmessage = (msg) => {
        const ev = JSON.parse(msg.data) as SearchEvent;
        if (ev.stage === 'ping') return;
        const key = `${ev.at}|${ev.stage}`;
        if (!seen.has(key)) {
          seen.add(key);
          setEvents((prev) => (prev.some((p) => `${p.at}|${p.stage}` === key) ? prev : [...prev, ev]));
        }
        if (ev.status && !ACTIVE.has(ev.status)) load();
      };
      ws.onerror = () => startPolling();
      ws.onclose = (e) => { if (!closed && e.code !== 1000) load().then((s2) => s2 && ACTIVE.has(s2.status) && startPolling()); };
    });

    return () => {
      closed = true;
      ws?.close();
      window.clearInterval(pollRef.current);
      pollRef.current = undefined;
    };
  }, [id, load]);

  return { search, events, error, reload: load, running: !search || ACTIVE.has(search.status) };
}
