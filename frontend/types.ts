export enum AppView {
  SEARCH = 'SEARCH',
  EXECUTION = 'EXECUTION',
  DASHBOARD = 'DASHBOARD',
  JOB_DETAIL = 'JOB_DETAIL',
  HISTORY = 'HISTORY',
  SETTINGS = 'SETTINGS'
}

export interface Job {
  id: string;
  title: string;
  company: string;
  location: string;
  type: string;
  salary: string;
  matchScore: number;
  description: string;
  requirements: string[];
  strengths: string[];
  gaps: string[];
  applied?: boolean;
}

export interface JobApplication {
  application_id: string;
  job_id: string;
  title: string;
  company: string;
  location: string;
  salary: string;
  type: string;
  status: 'pending' | 'applied' | 'interview' | 'rejected' | 'accepted';
  applied_at: string;
  notes: string | null;
  match_score: number;
}

export interface UserSettings {
  default_location: string;
  job_alerts_enabled: boolean;
  email_notifications: boolean;
  preferred_job_types: string[];
  min_match_score: number;
}

export interface SearchResults {
  jobs: Job[];
  cover_letter: string;
  optimized_cv: string;
}

export interface LogEntry {
  timestamp: string;
  agent: string;
  message: string;
  type: 'system' | 'agent' | 'success';
}
