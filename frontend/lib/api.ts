// Base URL of the backend API. Empty string means "same origin" (used when the
// backend serves the built frontend, and in dev through the Vite proxy).
export const API_BASE: string = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');

export const apiUrl = (path: string): string => `${API_BASE}${path}`;

export const wsUrl = (path: string): string => {
  const base = API_BASE || window.location.origin;
  return base.replace(/^http/, 'ws') + path;
};
