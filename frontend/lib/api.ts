import type {
  Application, ApplicationStats, ApplicationStatus, CoverLetter, Match, Resume,
  SearchDetail, SearchSummary, User,
} from '../types';

// Base URL of the backend API. Empty string means "same origin" (used when the
// backend serves the built frontend, and in dev through the Vite proxy).
export const API_BASE: string = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');

export const apiUrl = (path: string): string => `${API_BASE}${path}`;

export const wsUrl = (path: string): string => {
  const base = API_BASE || window.location.origin;
  return base.replace(/^http/, 'ws') + path;
};

const TOKEN_KEY = 'jobmatch.token';
export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t: string) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

let onUnauthorized: () => void = () => {};
export const setUnauthorizedHandler = (fn: () => void) => { onUnauthorized = fn; };

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = {};
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload: BodyInit | undefined;
  if (body instanceof FormData) payload = body;
  else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  let res: Response;
  try {
    res = await fetch(apiUrl(path), { method, headers, body: payload });
  } catch {
    throw new ApiError(0, "Can't reach the server. Check your connection and try again.");
  }
  if (res.status === 401 && token) onUnauthorized();
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (typeof data.detail === 'string') message = data.detail;
      else if (Array.isArray(data.detail) && data.detail[0]?.msg) message = data.detail[0].msg;
    } catch { /* non-JSON error body */ }
    throw new ApiError(res.status, message);
  }
  return res.status === 204 ? (undefined as T) : res.json();
}

interface TokenResponse { access_token: string; user: User }

export const api = {
  register: (email: string, password: string, full_name?: string) =>
    request<TokenResponse>('POST', '/api/auth/register', { email, password, full_name }),
  login: (email: string, password: string) =>
    request<TokenResponse>('POST', '/api/auth/login', { email, password }),
  me: () => request<User>('GET', '/api/auth/me'),
  updateMe: (data: Partial<Pick<User, 'full_name' | 'default_location' | 'remote_only' | 'min_match_score'>>) =>
    request<User>('PATCH', '/api/auth/me', data),

  uploadResume: (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return request<Resume>('POST', '/api/resumes', fd);
  },
  resumes: () => request<Resume[]>('GET', '/api/resumes'),
  deleteResume: (id: string) => request<void>('DELETE', `/api/resumes/${id}`),
  suggestRoles: (id: string) => request<{ roles: string[] }>('POST', `/api/resumes/${id}/suggest-roles`),

  startSearch: (data: { query: string; location?: string; remote_only?: boolean; resume_id?: string }) =>
    request<SearchSummary>('POST', '/api/searches', data),
  searches: () => request<SearchSummary[]>('GET', '/api/searches'),
  search: (id: string) => request<SearchDetail>('GET', `/api/searches/${id}`),
  deleteSearch: (id: string) => request<void>('DELETE', `/api/searches/${id}`),

  match: (id: string) => request<Match>('GET', `/api/matches/${id}`),
  insights: (id: string) => request<Match>('POST', `/api/matches/${id}/insights`),
  cvSuggestions: (id: string) => request<Match>('POST', `/api/matches/${id}/cv-suggestions`),
  interviewPrep: (id: string) => request<Match>('POST', `/api/matches/${id}/interview-prep`),
  createCoverLetter: (matchId: string, tone: string, words: number) =>
    request<CoverLetter>('POST', `/api/matches/${matchId}/cover-letters`, { tone, words }),
  coverLetters: (jobId: string) => request<CoverLetter[]>('GET', `/api/jobs/${jobId}/cover-letters`),
  refineCoverLetter: (id: string, instructions: string) =>
    request<CoverLetter>('POST', `/api/cover-letters/${id}/refine`, { instructions }),
  saveCoverLetter: (id: string, content: string) =>
    request<CoverLetter>('PUT', `/api/cover-letters/${id}`, { content }),

  track: (job_id: string, status: ApplicationStatus, match_id?: string) =>
    request<Application>('POST', '/api/applications', { job_id, status, match_id }),
  applications: () => request<Application[]>('GET', '/api/applications'),
  applicationStats: () => request<ApplicationStats>('GET', '/api/applications/stats'),
  updateApplication: (id: string, data: { status?: ApplicationStatus; notes?: string; follow_up_at?: string | null }) =>
    request<Application>('PATCH', `/api/applications/${id}`, data),
  untrack: (id: string) => request<void>('DELETE', `/api/applications/${id}`),

  skillAliases: () => request<Record<string, string[]>>('GET', '/api/meta/skills'),

  exportData: () => request<unknown>('GET', '/api/account/export'),
  deleteAccount: (password: string) => request<void>('DELETE', '/api/account', { password }),
};
