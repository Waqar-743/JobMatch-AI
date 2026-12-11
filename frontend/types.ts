// Mirrors the backend schemas in app/schemas.py.

export interface User {
  id: string;
  email: string;
  full_name: string | null;
  default_location: string | null;
  remote_only: boolean;
  min_match_score: number;
  created_at: string;
}

export interface Resume {
  id: string;
  filename: string;
  skills: string[];
  created_at: string;
  characters: number;
}

export interface Job {
  id: string;
  source: string;
  url: string;
  title: string;
  company: string;
  location: string | null;
  remote: boolean;
  job_type: string | null;
  salary: string | null;
  description: string | null;
  posted_at: string | null;
}

export type BreakdownKey = 'skills' | 'similarity' | 'title' | 'experience';

export interface Insights {
  summary: string;
  strengths: string[];
  gaps: string[];
  tips: string[];
}

export interface CvSuggestions {
  suggestions: string[];
  keywords_to_add: string[];
}

export interface InterviewPrep {
  questions: { question: string; why_asked: string; answer_tips: string }[];
}

export type ApplicationStatus = 'saved' | 'applied' | 'interview' | 'offer' | 'rejected';

export interface Match {
  id: string;
  rank: number;
  score: number;
  breakdown: Record<BreakdownKey, number | null>;
  matched_skills: string[];
  missing_skills: string[];
  evidence: Record<string, string>;
  insights: Insights | null;
  cv_suggestions: CvSuggestions | null;
  interview_prep: InterviewPrep | null;
  job: Job;
  application_status: ApplicationStatus | null;
}

export type SearchStatus = 'queued' | 'running' | 'completed' | 'failed';

export interface SearchEvent {
  stage: string;
  message: string;
  at: string;
  count?: number;
  status?: SearchStatus;
}

export interface SearchSummary {
  id: string;
  query: string;
  location: string | null;
  remote_only: boolean;
  status: SearchStatus;
  error: string | null;
  created_at: string;
  completed_at: string | null;
  match_count: number;
  best_score: number | null;
}

export interface SearchDetail extends SearchSummary {
  events: SearchEvent[];
  matches: Match[];
}

export interface CoverLetter {
  id: string;
  job_id: string;
  content: string;
  tone: string | null;
  version: number;
  parent_id: string | null;
  created_at: string;
}

export interface Application {
  id: string;
  status: ApplicationStatus;
  notes: string | null;
  applied_at: string | null;
  follow_up_at: string | null;
  created_at: string;
  updated_at: string;
  match_id: string | null;
  score: number | null;
  job: Job;
}

export interface ApplicationStats {
  total: number;
  by_status: Record<ApplicationStatus, number>;
  response_rate: number | null;
  follow_ups_due: number;
}
