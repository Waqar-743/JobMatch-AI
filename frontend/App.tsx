import React, { useState, useCallback } from 'react';
import Sidebar from './components/Sidebar';
import SearchHub from './components/SearchHub';
import ExecutionProgress from './components/ExecutionProgress';
import Dashboard from './components/Dashboard';
import JobDetailModal from './components/JobDetailModal';
import History from './components/History';
import Settings from './components/Settings';
import { AppView, Job } from './types';
import { apiUrl } from './lib/api';

const MOCK_JOBS: Job[] = [
  {
    id: '1',
    title: 'Python AI Developer',
    company: 'TechCorp',
    location: 'San Francisco, CA',
    type: 'Full-time',
    salary: '$160k - $190k',
    matchScore: 95,
    description: 'We are seeking a Python AI Developer to join our core intelligence team. You will be responsible for building complex agentic workflows using CrewAI and LangChain to automate enterprise-level decision-making processes.',
    requirements: [
      '4+ years of Python Experience',
      'LLM Orchestration (CrewAI / LangChain)',
      'Vector Databases (Pinecone, Weaviate)'
    ],
    strengths: [
      '5+ years of production Python & NLP expertise aligns perfectly with the stack.',
      'Prior experience in "FinTech" scaling is a high-value domain match.'
    ],
    gaps: [
      'Resume lacks explicit Kubernetes orchestration; recommendation: highlight Docker skills.'
    ]
  },
  {
    id: '2',
    title: 'Senior ML Engineer',
    company: 'DataFlow Systems',
    location: 'Austin, TX',
    type: 'Full-time',
    salary: '$140k - $175k',
    matchScore: 82,
    description: 'Lead our machine learning efforts in data pipeline optimization.',
    requirements: ['PyTorch', 'TensorFlow', 'CUDA'],
    strengths: ['Strong academic background'],
    gaps: ['Needs more industry experience']
  }
];

const App: React.FC = () => {
  const [currentView, setCurrentView] = useState<AppView>(AppView.SEARCH);
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [coverLetter, setCoverLetter] = useState<string>("");
  const [optimizedCv, setOptimizedCv] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);

  const handleStartSearch = async (query: string, file: File | null) => {
    console.log("Starting search for:", query);
    setJobs([]); // Clear previous results immediately
    setCurrentView(AppView.EXECUTION);
    setLoading(true);
    
    try {
      let currentSessionId = "";
      
      // Step 1: Upload and Extract Text
      if (file) {
        const formData = new FormData();
        formData.append('file', file);
        const uploadRes = await fetch(apiUrl('/api/cv/upload'), {
          method: 'POST',
          body: formData
        });
        const uploadData = await uploadRes.json();
        currentSessionId = uploadData.session_id;
        setSessionId(currentSessionId);
      } else {
        // Handle case where no file is uploaded - maybe throw error or use dummy
        console.error("No CV uploaded");
        return;
      }

      // Step 2: Start Search Swarm
      const searchFormData = new FormData();
      searchFormData.append('query', query);
      searchFormData.append('session_id', currentSessionId);

      const response = await fetch(apiUrl('/api/search/jobs'), {
        method: 'POST',
        body: searchFormData
      });
      
      const result = await response.json();
      if (result.jobs) {
        setJobs(result.jobs);
      }
      if (result.cover_letter) {
        setCoverLetter(result.cover_letter);
      }
      if (result.optimized_cv) {
        setOptimizedCv(result.optimized_cv);
      }
    } catch (error) {
      console.error("Search failed:", error);
    } finally {
      setLoading(false);
      setCurrentView(AppView.DASHBOARD);
    }
  };

  const handleJobSelect = (job: Job) => {
    setSelectedJob(job);
  };

  const handleJobApplied = (jobId: string) => {
    setJobs(prev => prev.map(job => 
      job.id === jobId ? { ...job, applied: true } : job
    ));
  };

  return (
    <div className="flex h-screen overflow-hidden bg-background-light font-display">
      {currentView !== AppView.EXECUTION && (
        <Sidebar activeView={currentView} setView={setCurrentView} />
      )}
      
      <main className="flex-1 flex flex-col overflow-y-auto relative">
        {currentView === AppView.SEARCH && (
          <SearchHub onStart={(query, file) => handleStartSearch(query, file)} />
        )}
        
        {currentView === AppView.EXECUTION && (
          <ExecutionProgress 
            sessionId={sessionId || ''} 
            onComplete={() => setCurrentView(AppView.DASHBOARD)} 
          />
        )}
        
        {currentView === AppView.DASHBOARD && (
          <Dashboard 
            jobs={jobs} 
            coverLetter={coverLetter}
            optimizedCv={optimizedCv}
            onSelectJob={handleJobSelect} 
            selectedJobId={selectedJob?.id || (jobs[0]?.id || '')}
            sessionId={sessionId || undefined}
          />
        )}

        {currentView === AppView.HISTORY && (
          <History sessionId={sessionId || ''} />
        )}

        {currentView === AppView.SETTINGS && (
          <Settings sessionId={sessionId || ''} />
        )}

        {selectedJob && (
          <JobDetailModal 
            job={selectedJob} 
            sessionId={sessionId || ''}
            onClose={() => setSelectedJob(null)}
            onApplied={handleJobApplied}
          />
        )}
      </main>
    </div>
  );
};

export default App;
