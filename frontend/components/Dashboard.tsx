import React, { useState, useEffect, useRef } from 'react';
import { Job } from '../types';
import { apiUrl } from '../lib/api';

interface DashboardProps {
  jobs: Job[];
  coverLetter?: string;
  optimizedCv?: string;
  onSelectJob: (job: Job) => void;
  selectedJobId: string;
  sessionId?: string;
}

// Match percentage color coding
const getMatchColor = (score: number) => {
  if (score >= 80) return { bg: 'bg-emerald-100', text: 'text-emerald-700', border: 'border-emerald-200', circle: '#27AE60' };
  if (score >= 60) return { bg: 'bg-yellow-100', text: 'text-yellow-700', border: 'border-yellow-200', circle: '#F39C12' };
  if (score >= 40) return { bg: 'bg-orange-100', text: 'text-orange-700', border: 'border-orange-200', circle: '#E67E22' };
  return { bg: 'bg-red-100', text: 'text-red-700', border: 'border-red-200', circle: '#E74C3C' };
};

const Dashboard: React.FC<DashboardProps> = ({ 
  jobs, 
  coverLetter, 
  optimizedCv, 
  onSelectJob, 
  selectedJobId,
  sessionId 
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'remote' | 'urgent'>('all');
  const [showCoverLetterModal, setShowCoverLetterModal] = useState(false);
  const [editableCoverLetter, setEditableCoverLetter] = useState('');
  const [animatedScore, setAnimatedScore] = useState(0);
  const [applying, setApplying] = useState(false);
  const [applySuccess, setApplySuccess] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [showJobDetails, setShowJobDetails] = useState(false); // New state to toggle view
  const [applicationSuccess, setApplicationSuccess] = useState(false); // For Copy & Apply success
  const editorRef = useRef<HTMLTextAreaElement>(null);

  const activeJob = jobs.find(j => j.id === selectedJobId) || jobs[0];

  // Filter jobs based on search and filter type
  const filteredJobs = jobs.filter(job => {
    const matchesSearch = job.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          job.company.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesFilter = filterType === 'all' || 
                          (filterType === 'remote' && job.location?.toLowerCase().includes('remote')) ||
                          (filterType === 'urgent' && job.matchScore >= 80);
    return matchesSearch && matchesFilter;
  });

  // Animate match score when job changes
  useEffect(() => {
    if (activeJob) {
      setAnimatedScore(0);
      const target = activeJob.matchScore;
      const duration = 1000;
      const steps = 60;
      const increment = target / steps;
      let current = 0;
      
      const timer = setInterval(() => {
        current += increment;
        if (current >= target) {
          setAnimatedScore(target);
          clearInterval(timer);
        } else {
          setAnimatedScore(Math.floor(current));
        }
      }, duration / steps);

      return () => clearInterval(timer);
    }
  }, [activeJob?.id]);

  // Set editable cover letter when modal opens
  useEffect(() => {
    if (showCoverLetterModal && coverLetter) {
      setEditableCoverLetter(coverLetter);
    }
  }, [showCoverLetterModal, coverLetter]);

  const handleApplyNow = () => {
    setShowCoverLetterModal(true);
  };

  const handleEasyApply = async (job: Job, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!sessionId) return;
    
    setApplying(true);
    try {
      const formData = new FormData();
      formData.append('session_id', sessionId);
      formData.append('job_id', job.id);

      const res = await fetch(apiUrl('/api/jobs/apply'), {
        method: 'POST',
        body: formData
      });
      
      const data = await res.json();
      if (res.ok) {
        setApplySuccess(job.id);
        setTimeout(() => setApplySuccess(null), 3000);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setApplying(false);
    }
  };

  const handleCopyLetter = async () => {
    try {
      await navigator.clipboard.writeText(editableCoverLetter);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      console.error('Failed to copy:', e);
    }
  };

  if (!activeJob) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="text-center">
          <span className="material-symbols-outlined text-6xl text-slate-300 mb-4">work_off</span>
          <h3 className="text-xl font-bold text-slate-700 mb-2">No jobs found</h3>
          <p className="text-slate-500">Try a new search to find matching opportunities.</p>
        </div>
      </div>
    );
  }

  // SVG Calculations
  const radius = 70;
  const strokeWidth = 10;
  const viewBoxSize = (radius + strokeWidth) * 2;
  const center = viewBoxSize / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (circumference * animatedScore) / 100;
  const matchColors = getMatchColor(activeJob.matchScore);

  return (
    <div className="flex h-full overflow-hidden">
      {/* Left Panel - Job Listings (40%) */}
      <div className="w-[40%] border-r border-slate-200 bg-slate-50/50 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-6 border-b border-slate-200 bg-white">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xs font-black uppercase tracking-[0.15em] text-slate-500">Found Opportunities</h2>
            <span className="bg-primary/10 text-primary text-[10px] px-3 py-1.5 rounded-full font-black uppercase tracking-wider">
              {filteredJobs.length} Results
            </span>
          </div>
          
          {/* Search Bar */}
          <div className="relative mb-4">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xl">search</span>
            <input
              type="text"
              placeholder="Search by title or company..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-3 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
            />
          </div>
          
          {/* Filter Buttons */}
          <div className="flex gap-2">
            {[
              { key: 'all', label: 'All Jobs', icon: 'list' },
              { key: 'urgent', label: 'High Match', icon: 'bolt' },
              { key: 'remote', label: 'Remote', icon: 'home_work' }
            ].map((filter) => (
              <button
                key={filter.key}
                onClick={() => setFilterType(filter.key as any)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-all ${
                  filterType === filter.key
                    ? 'bg-primary text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <span className="material-symbols-outlined text-sm">{filter.icon}</span>
                {filter.label}
              </button>
            ))}
          </div>
        </div>

        {/* Job Cards List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {filteredJobs.map((job) => {
            const colors = getMatchColor(job.matchScore);
            const isSelected = selectedJobId === job.id && showJobDetails;
            const isApplied = applySuccess === job.id || job.applied;
            
            return (
              <div
                key={job.id}
                onClick={() => {
                  onSelectJob(job);
                  setShowJobDetails(true); // Show job details when clicked
                }}
                className={`bg-white rounded-xl p-5 cursor-pointer transition-all duration-200 ${
                  isSelected 
                    ? 'border-2 border-primary shadow-lg shadow-primary/10 scale-[1.01]' 
                    : 'border border-slate-200 hover:border-slate-300 hover:shadow-md'
                }`}
              >
                <div className="flex justify-between items-start mb-3">
                  {/* Match Badge - Hide when selected */}
                  {!isSelected && (
                    <span className={`text-[10px] font-black px-2.5 py-1 rounded-md ${colors.bg} ${colors.text}`}>
                      {job.matchScore}% MATCH
                    </span>
                  )}
                  {isSelected && (
                    <span className="text-[10px] font-black px-2.5 py-1 rounded-md bg-primary/10 text-primary flex items-center gap-1">
                      <span className="material-symbols-outlined text-xs">visibility</span>
                      VIEWING
                    </span>
                  )}
                  
                  {/* Job Type Badge */}
                  <span className="text-[10px] font-bold px-2 py-1 rounded bg-slate-100 text-slate-500">
                    {job.type || 'Full-time'}
                  </span>
                </div>

                <h4 className="font-bold text-lg text-slate-900 mb-1 leading-tight">{job.title}</h4>
                <p className="text-sm text-slate-500 font-medium mb-3">{job.company}</p>
                
                <div className="flex items-center gap-3 text-xs text-slate-400 mb-4">
                  <span className="flex items-center gap-1">
                    <span className="material-symbols-outlined text-sm">location_on</span>
                    {job.location || 'Remote'}
                  </span>
                  {job.salary && (
                    <span className="flex items-center gap-1 text-emerald-600 font-semibold">
                      <span className="material-symbols-outlined text-sm">payments</span>
                      {job.salary}
                    </span>
                  )}
                </div>

                {/* Easy Apply Button */}
                <button
                  onClick={(e) => handleEasyApply(job, e)}
                  disabled={applying || isApplied}
                  className={`w-full py-2.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-2 ${
                    isApplied
                      ? 'bg-emerald-500 text-white'
                      : 'bg-primary hover:bg-blue-700 text-white shadow-sm hover:shadow-md'
                  }`}
                >
                  <span className="material-symbols-outlined text-sm">
                    {isApplied ? 'check_circle' : 'bolt'}
                  </span>
                  {isApplied ? 'Applied!' : 'Easy Apply'}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Right Panel - Job Details & Analysis (60%) */}
      <div className="w-[60%] flex flex-col overflow-hidden bg-white">
        {/* Job Header */}
        <div className="p-6 border-b border-slate-200">
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-2">
                <h1 className="text-2xl font-extrabold text-slate-900">{activeJob.title}</h1>
                <span className={`px-3 py-1 rounded-full text-xs font-bold ${matchColors.bg} ${matchColors.text}`}>
                  {activeJob.matchScore}% Match
                </span>
              </div>
              <div className="flex items-center gap-4 text-sm text-slate-500">
                <a href="#" className="font-semibold text-primary hover:underline flex items-center gap-1">
                  {activeJob.company}
                  <span className="material-symbols-outlined text-sm">open_in_new</span>
                </a>
                <span className="flex items-center gap-1">
                  <span className="material-symbols-outlined text-sm">location_on</span>
                  {activeJob.location || 'Remote'}
                </span>
                <span className="flex items-center gap-1 text-emerald-600 font-semibold">
                  <span className="material-symbols-outlined text-sm">payments</span>
                  {activeJob.salary || 'Competitive'}
                </span>
              </div>
            </div>
            
            {/* Action Buttons */}
            <div className="flex items-center gap-2">
              <button className="p-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 transition-all">
                <span className="material-symbols-outlined text-slate-500">bookmark</span>
              </button>
              <button className="p-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 transition-all">
                <span className="material-symbols-outlined text-slate-500">share</span>
              </button>
              <button
                onClick={handleApplyNow}
                className="px-6 py-2.5 bg-primary hover:bg-blue-700 text-white rounded-lg font-bold text-sm flex items-center gap-2 shadow-lg shadow-primary/20 transition-all hover:-translate-y-0.5"
              >
                <span className="material-symbols-outlined text-lg">send</span>
                Apply Now
              </button>
            </div>
          </div>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-6">
          {!showJobDetails ? (
            /* Match Analysis Section - Full Width (shown initially) */
            <div className="bg-gradient-to-br from-slate-50 to-slate-100/50 rounded-2xl p-8 border border-slate-200">
              <h3 className="text-xs font-black uppercase tracking-[0.15em] text-slate-500 mb-8 flex items-center gap-2">
                <span className="material-symbols-outlined text-base text-primary">analytics</span>
                Match Analysis
              </h3>
              
              <div className="grid grid-cols-2 gap-8">
                {/* Left - Circular Progress */}
                <div className="flex flex-col items-center justify-center">
                  <div className="relative w-52 h-52">
                    <svg viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`} className="w-full h-full transform -rotate-90">
                      {/* Background Circle */}
                      <circle
                        cx={center}
                        cy={center}
                        r={radius}
                        fill="transparent"
                        stroke="#E2E8F0"
                        strokeWidth={strokeWidth}
                      />
                      {/* Progress Circle */}
                      <circle
                        cx={center}
                        cy={center}
                        r={radius}
                        fill="transparent"
                        stroke={matchColors.circle}
                        strokeWidth={strokeWidth}
                        strokeDasharray={circumference}
                        strokeDashoffset={offset}
                        strokeLinecap="round"
                        className="transition-all duration-1000 ease-out"
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-5xl font-extrabold text-slate-900 tabular-nums">{animatedScore}%</span>
                      <span className="text-[10px] font-black text-slate-400 tracking-[0.2em] uppercase mt-1">Synergy</span>
                    </div>
                  </div>
                  <p className="text-center text-slate-500 mt-4 text-sm">
                    Click on a job to view full details
                  </p>
                </div>

                {/* Right - Strengths & Gaps */}
                <div className="space-y-6">
                  {/* Core Strengths */}
                  <div>
                    <h4 className="text-[11px] font-black text-emerald-600 uppercase tracking-wider mb-3 flex items-center gap-2">
                      <span className="material-symbols-outlined text-sm">verified</span>
                      Core Strengths
                    </h4>
                    <div className="space-y-2">
                      {activeJob.strengths?.map((strength, i) => (
                        <div 
                          key={i} 
                          className="flex items-start gap-3 p-3 bg-emerald-50 rounded-lg border border-emerald-100 animate-in fade-in slide-in-from-bottom-2"
                          style={{ animationDelay: `${i * 150}ms` }}
                        >
                          <span className="material-symbols-outlined text-emerald-600 text-lg shrink-0">check_circle</span>
                          <p className="text-sm text-slate-700 leading-relaxed">{strength}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Identified Gaps */}
                  {activeJob.gaps && activeJob.gaps.length > 0 && (
                    <div>
                      <h4 className="text-[11px] font-black text-orange-600 uppercase tracking-wider mb-3 flex items-center gap-2">
                        <span className="material-symbols-outlined text-sm">warning</span>
                        Areas to Improve
                      </h4>
                      <div className="space-y-2">
                        {activeJob.gaps.map((gap, i) => (
                          <div key={i} className="flex items-start gap-3 p-3 bg-orange-50 rounded-lg border border-orange-100">
                            <span className="material-symbols-outlined text-orange-500 text-lg shrink-0">priority_high</span>
                            <p className="text-sm text-slate-700 leading-relaxed">{gap}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            /* Job Description Section - Full Width (shown when job clicked) */
            <div className="bg-white rounded-2xl p-8 border border-slate-200">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xs font-black uppercase tracking-[0.15em] text-slate-500 flex items-center gap-2">
                  <span className="material-symbols-outlined text-base text-slate-400">description</span>
                  Full Job Description
                </h3>
                <button 
                  onClick={() => setShowJobDetails(false)}
                  className="flex items-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-xs font-bold text-slate-600 transition-all"
                >
                  <span className="material-symbols-outlined text-sm">analytics</span>
                  Back to Analysis
                </button>
              </div>
              
              <div className="prose prose-sm max-w-none text-slate-600">
                <p className="leading-relaxed mb-6 text-base">{activeJob.description}</p>
                
                {activeJob.requirements && activeJob.requirements.length > 0 && (
                  <>
                    <h4 className="text-sm font-bold text-slate-900 mt-8 mb-4">Requirements</h4>
                    <ul className="space-y-3">
                      {activeJob.requirements.map((req, i) => (
                        <li key={i} className="flex items-start gap-3">
                          <span className="material-symbols-outlined text-primary text-sm mt-0.5">arrow_right</span>
                          <span>{req}</span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}

                {/* Strengths Summary in Job Details View */}
                {activeJob.strengths && activeJob.strengths.length > 0 && (
                  <div className="mt-8 p-4 bg-emerald-50 rounded-xl border border-emerald-100">
                    <h4 className="text-sm font-bold text-emerald-700 mb-3 flex items-center gap-2">
                      <span className="material-symbols-outlined text-sm">verified</span>
                      Your Matching Strengths
                    </h4>
                    <ul className="space-y-2">
                      {activeJob.strengths.map((strength, i) => (
                        <li key={i} className="text-sm text-slate-700 flex items-start gap-2">
                          <span className="material-symbols-outlined text-emerald-600 text-sm mt-0.5">check</span>
                          {strength}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Cover Letter Modal */}
      {showCoverLetterModal && (
        <div 
          className="fixed inset-0 z-50 flex justify-end"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.5)', backdropFilter: 'blur(4px)' }}
          onClick={() => setShowCoverLetterModal(false)}
        >
          <div 
            className="w-full max-w-2xl bg-white h-full shadow-2xl flex flex-col animate-in slide-in-from-right duration-300"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="p-6 border-b border-slate-200 flex items-center justify-between bg-gradient-to-r from-primary to-blue-600">
              <div>
                <h2 className="text-xl font-bold text-white">Generated Cover Letter</h2>
                <p className="text-blue-100 text-sm">For {activeJob.title} at {activeJob.company}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.open('#', '_blank')}
                  className="px-4 py-2 bg-white/20 hover:bg-white/30 text-white rounded-lg text-sm font-bold flex items-center gap-2 transition-all"
                >
                  <span className="material-symbols-outlined text-lg">description</span>
                  View CV
                </button>
                <button
                  onClick={handleCopyLetter}
                  className={`px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2 transition-all ${
                    copied 
                      ? 'bg-emerald-500 text-white' 
                      : 'bg-white/20 hover:bg-white/30 text-white'
                  }`}
                >
                  <span className="material-symbols-outlined text-lg">
                    {copied ? 'check' : 'content_copy'}
                  </span>
                  {copied ? 'Copied!' : 'Copy'}
                </button>
                <button
                  onClick={() => setShowCoverLetterModal(false)}
                  className="p-2 hover:bg-white/20 rounded-lg transition-all"
                >
                  <span className="material-symbols-outlined text-white text-xl">close</span>
                </button>
              </div>
            </div>

            {/* Editor Toolbar */}
            <div className="px-6 py-3 border-b border-slate-200 flex items-center gap-2 bg-slate-50">
              <button className="p-2 hover:bg-slate-200 rounded transition-all" title="Bold">
                <span className="material-symbols-outlined text-slate-600 text-lg">format_bold</span>
              </button>
              <button className="p-2 hover:bg-slate-200 rounded transition-all" title="Italic">
                <span className="material-symbols-outlined text-slate-600 text-lg">format_italic</span>
              </button>
              <button className="p-2 hover:bg-slate-200 rounded transition-all" title="Underline">
                <span className="material-symbols-outlined text-slate-600 text-lg">format_underlined</span>
              </button>
              <div className="w-px h-6 bg-slate-300 mx-2"></div>
              <button className="p-2 hover:bg-slate-200 rounded transition-all" title="Bullet List">
                <span className="material-symbols-outlined text-slate-600 text-lg">format_list_bulleted</span>
              </button>
              <button className="p-2 hover:bg-slate-200 rounded transition-all" title="Numbered List">
                <span className="material-symbols-outlined text-slate-600 text-lg">format_list_numbered</span>
              </button>
              <div className="flex-1"></div>
              <span className="text-xs text-slate-400 font-medium">
                {editableCoverLetter.length} characters
              </span>
            </div>

            {/* Editable Cover Letter */}
            <div className="flex-1 overflow-y-auto p-6">
              <textarea
                ref={editorRef}
                value={editableCoverLetter}
                onChange={(e) => setEditableCoverLetter(e.target.value)}
                className="w-full h-full min-h-[500px] p-6 border border-slate-200 rounded-xl text-slate-700 leading-relaxed resize-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all font-sans text-[15px]"
                placeholder="Your cover letter will appear here..."
              />
            </div>

            {/* Modal Footer */}
            <div className="p-6 border-t border-slate-200 flex items-center justify-between bg-slate-50">
              <button
                onClick={() => setShowCoverLetterModal(false)}
                className="px-6 py-3 text-slate-600 font-bold text-sm hover:text-slate-900 transition-all"
              >
                Cancel
              </button>
              <div className="flex items-center gap-3">
                <button className="px-6 py-3 border-2 border-slate-200 rounded-xl font-bold text-sm text-slate-700 hover:bg-slate-100 transition-all flex items-center gap-2">
                  <span className="material-symbols-outlined text-lg">save</span>
                  Save Draft
                </button>
                <button 
                  onClick={async () => {
                    await handleCopyLetter();
                    // Apply to the job
                    if (sessionId && activeJob) {
                      try {
                        const formData = new FormData();
                        formData.append('session_id', sessionId);
                        formData.append('job_id', activeJob.id);
                        const res = await fetch(apiUrl('/api/jobs/apply'), {
                          method: 'POST',
                          body: formData
                        });
                        if (res.ok) {
                          setApplicationSuccess(true);
                          setApplySuccess(activeJob.id);
                          setTimeout(() => {
                            setApplicationSuccess(false);
                            setShowCoverLetterModal(false);
                          }, 3000);
                        }
                      } catch (e) {
                        console.error('Apply failed:', e);
                      }
                    }
                  }}
                  disabled={applicationSuccess}
                  className={`px-8 py-3 rounded-xl font-bold text-sm flex items-center gap-2 shadow-lg transition-all ${
                    applicationSuccess 
                      ? 'bg-emerald-500 text-white shadow-emerald-500/20' 
                      : 'bg-primary hover:bg-blue-700 text-white shadow-primary/20'
                  }`}
                >
                  <span className="material-symbols-outlined text-lg">
                    {applicationSuccess ? 'check_circle' : 'send'}
                  </span>
                  {applicationSuccess ? 'Applied Successfully!' : 'Copy & Apply'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
