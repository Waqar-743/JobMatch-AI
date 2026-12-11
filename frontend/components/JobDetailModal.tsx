import React from 'react';
import { Job } from '../types';
import { apiUrl } from '../lib/api';

interface JobDetailModalProps {
  job: Job;
  sessionId: string;
  onClose: () => void;
  onApplied?: (jobId: string) => void;
}

const JobDetailModal: React.FC<JobDetailModalProps> = ({ job, sessionId, onClose, onApplied }) => {
  const [generating, setGenerating] = React.useState(false);
  const [applying, setApplying] = React.useState(false);
  const [customCl, setCustomCl] = React.useState<string | null>(null);
  const [applied, setApplied] = React.useState(job.applied || false);
  const [applyMessage, setApplyMessage] = React.useState<{type: 'success' | 'error', text: string} | null>(null);

  const generateLetter = async () => {
    setGenerating(true);
    try {
      const formData = new FormData();
      formData.append('session_id', sessionId);
      formData.append('job_id', job.id);

      const res = await fetch(apiUrl('/api/generate/cover-letter'), {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      if (data.content) {
        setCustomCl(data.content);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setGenerating(false);
    }
  };

  const applyToJob = async () => {
    setApplying(true);
    setApplyMessage(null);
    try {
      const formData = new FormData();
      formData.append('session_id', sessionId);
      formData.append('job_id', job.id);
      if (customCl) {
        formData.append('notes', 'Applied with custom cover letter');
      }

      const res = await fetch(apiUrl('/api/jobs/apply'), {
        method: 'POST',
        body: formData
      });
      
      const data = await res.json();
      
      if (res.ok) {
        setApplied(true);
        setApplyMessage({ type: 'success', text: data.message });
        if (onApplied) onApplied(job.id);
      } else {
        setApplyMessage({ type: 'error', text: data.detail || 'Failed to apply' });
      }
    } catch (e) {
      console.error(e);
      setApplyMessage({ type: 'error', text: 'Network error. Please try again.' });
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-8" style={{ backgroundColor: 'rgba(15, 23, 42, 0.6)', backdropFilter: 'blur(8px)' }}>
      <div className="bg-white w-full max-w-[1150px] h-[90vh] flex flex-col rounded-2xl shadow-2xl overflow-hidden border border-slate-200">
        <div className="flex items-start justify-between border-b border-slate-100 px-10 py-8 shrink-0">
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-4 flex-wrap">
              <h1 className="text-slate-900 text-4xl font-extrabold tracking-tight">{job.title}</h1>
              <span className="bg-emerald-50 text-emerald-600 text-xs font-black px-3 py-1.5 rounded-full uppercase tracking-widest border border-emerald-100">
                High Match
              </span>
            </div>
            <div className="flex items-center gap-3 text-slate-500 text-lg">
              <span className="font-bold text-primary">{job.company}</span>
              <span className="text-slate-300">•</span>
              <span className="flex items-center gap-1.5"><span className="material-symbols-outlined text-xl">location_on</span> {job.location}</span>
              <span className="text-slate-300">•</span>
              <span className="flex items-center gap-1.5"><span className="material-symbols-outlined text-xl">schedule</span> {job.type}</span>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl hover:bg-slate-100 transition-all">
            <span className="material-symbols-outlined text-slate-400 text-2xl">close</span>
          </button>
        </div>

        <div className="flex flex-1 overflow-hidden">
          <div className="flex-1 overflow-y-auto p-10 pr-6 terminal-scroll">
            <div className="max-w-[720px]">
              <section className="mb-10">
                <h2 className="text-sm font-black text-primary uppercase tracking-[0.2em] mb-4">Job Description</h2>
                <h3 className="text-2xl font-bold mb-4 text-slate-900">Role Overview</h3>
                <p className="text-slate-600 leading-relaxed text-lg">{job.description}</p>
              </section>

              <section className="mb-10">
                <h3 className="text-2xl font-bold mb-4 text-slate-900">Technical Requirements</h3>
                <div className="grid grid-cols-1 gap-4">
                  {job.requirements.map((req, i) => (
                    <div key={i} className="flex items-center gap-4 p-4 rounded-xl bg-slate-50 border border-slate-100">
                      <span className="material-symbols-outlined text-primary">terminal</span>
                      <span className="font-semibold">{req}</span>
                    </div>
                  ))}
                </div>
              </section>

              {customCl && (
                <section className="mb-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
                  <h3 className="text-sm font-black text-primary uppercase tracking-[0.2em] mb-4">Tailored Cover Letter</h3>
                  <div className="p-8 rounded-2xl bg-white border border-primary/20 shadow-xl shadow-primary/5 whitespace-pre-wrap font-sans text-slate-700 leading-relaxed">
                    {customCl}
                  </div>
                </section>
              )}
            </div>
          </div>

          <div className="w-[400px] bg-slate-50/50 p-8 flex flex-col gap-8 border-l border-slate-100 overflow-y-auto terminal-scroll shrink-0">
            <h2 className="text-sm font-black text-slate-500 uppercase tracking-[0.2em]">AI Insights</h2>
            <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm flex flex-col items-center text-center">
              <div className="relative flex items-center justify-center mb-6">
                <svg className="size-36 transform -rotate-90">
                  <circle className="text-slate-100" cx="72" cy="72" fill="transparent" r="64" stroke="currentColor" strokeWidth="12" />
                  <circle className="text-primary" cx="72" cy="72" fill="transparent" r="64" stroke="currentColor" strokeDasharray="402" strokeDashoffset={402 - (402 * job.matchScore) / 100} strokeLinecap="round" strokeWidth="12" />
                </svg>
                <div className="absolute flex flex-col items-center">
                  <span className="text-4xl font-extrabold text-slate-900">{job.matchScore}%</span>
                </div>
              </div>
              <p className="text-sm font-bold text-slate-900 mb-1">Strong Match Alignment</p>
              <p className="text-xs text-slate-500 leading-relaxed px-4">Based on your Agentic development background and seniority.</p>
            </div>

            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-2 text-emerald-600 font-black text-xs uppercase tracking-widest">
                <span className="material-symbols-outlined text-lg">check_circle</span>
                Strengths & Matches
              </div>
              {job.strengths.map((s, i) => (
                <div key={i} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm relative overflow-hidden">
                  <div className="absolute top-0 left-0 w-1 h-full bg-emerald-500"></div>
                  <p className="text-[15px] text-slate-600 leading-relaxed">{s}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="px-10 py-8 border-t border-slate-100 flex flex-col gap-4 bg-white shrink-0">
          {applyMessage && (
            <div className={`flex items-center gap-3 px-4 py-3 rounded-lg ${
              applyMessage.type === 'success' 
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' 
                : 'bg-red-50 text-red-700 border border-red-200'
            }`}>
              <span className="material-symbols-outlined">
                {applyMessage.type === 'success' ? 'check_circle' : 'error'}
              </span>
              <span className="font-semibold">{applyMessage.text}</span>
            </div>
          )}
          <div className="flex items-center justify-between">
            <button className="flex items-center gap-2 text-slate-400 text-sm font-bold hover:text-red-500 transition-colors">
              <span className="material-symbols-outlined text-lg">flag</span>
              Report Position
            </button>
            <div className="flex items-center gap-4">
              <button className="px-8 h-14 rounded-xl border-2 border-slate-200 text-slate-900 text-sm font-extrabold hover:bg-slate-50 transition-all">
                Save Job
              </button>
              <button 
                onClick={generateLetter}
                disabled={generating}
                className="bg-slate-700 hover:bg-slate-800 text-white px-8 h-14 rounded-xl flex items-center gap-3 font-extrabold text-sm shadow-lg transform hover:-translate-y-0.5 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <span className="material-symbols-outlined text-lg">{generating ? 'sync' : 'auto_awesome'}</span>
                {generating ? 'Generating...' : 'Generate Cover Letter'}
              </button>
              <button 
                onClick={applyToJob}
                disabled={applying || applied}
                className={`px-10 h-14 rounded-xl flex items-center gap-3 font-extrabold text-sm shadow-xl transform hover:-translate-y-0.5 transition-all disabled:cursor-not-allowed ${
                  applied 
                    ? 'bg-emerald-500 text-white shadow-emerald-500/30' 
                    : 'bg-primary hover:bg-blue-700 text-white shadow-primary/30 disabled:opacity-50'
                }`}
              >
                <span className="material-symbols-outlined text-lg">
                  {applying ? 'sync' : applied ? 'check_circle' : 'send'}
                </span>
                {applying ? 'Applying...' : applied ? 'Applied!' : 'Apply Now'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default JobDetailModal;
