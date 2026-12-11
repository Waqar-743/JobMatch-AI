import React, { useEffect, useState } from 'react';
import { JobApplication } from '../types';
import { apiUrl } from '../lib/api';

interface HistoryProps {
  sessionId: string;
}

const statusColors: Record<string, { bg: string; text: string; icon: string }> = {
  pending: { bg: 'bg-slate-100', text: 'text-slate-600', icon: 'schedule' },
  applied: { bg: 'bg-blue-100', text: 'text-blue-700', icon: 'send' },
  interview: { bg: 'bg-purple-100', text: 'text-purple-700', icon: 'event' },
  rejected: { bg: 'bg-red-100', text: 'text-red-700', icon: 'close' },
  accepted: { bg: 'bg-emerald-100', text: 'text-emerald-700', icon: 'check_circle' }
};

const History: React.FC<HistoryProps> = ({ sessionId }) => {
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>('all');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  useEffect(() => {
    fetchApplications();
  }, [sessionId]);

  const fetchApplications = async () => {
    if (!sessionId) {
      setLoading(false);
      return;
    }
    
    try {
      const res = await fetch(apiUrl(`/api/applications/${sessionId}`));
      const data = await res.json();
      setApplications(data.applications || []);
    } catch (e) {
      console.error('Failed to fetch applications:', e);
    } finally {
      setLoading(false);
    }
  };

  const updateStatus = async (applicationId: string, newStatus: string) => {
    setUpdatingId(applicationId);
    try {
      const formData = new FormData();
      formData.append('status', newStatus);
      
      const res = await fetch(apiUrl(`/api/applications/${applicationId}/status`), {
        method: 'PUT',
        body: formData
      });
      
      if (res.ok) {
        setApplications(prev => prev.map(app => 
          app.application_id === applicationId ? { ...app, status: newStatus as JobApplication['status'] } : app
        ));
      }
    } catch (e) {
      console.error('Failed to update status:', e);
    } finally {
      setUpdatingId(null);
    }
  };

  const filteredApplications = filter === 'all' 
    ? applications 
    : applications.filter(app => app.status === filter);

  const stats = {
    total: applications.length,
    applied: applications.filter(a => a.status === 'applied').length,
    interview: applications.filter(a => a.status === 'interview').length,
    accepted: applications.filter(a => a.status === 'accepted').length,
    rejected: applications.filter(a => a.status === 'rejected').length
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="size-12 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
          <p className="text-slate-500 font-medium">Loading applications...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8 max-w-7xl mx-auto w-full">
      <div className="mb-10">
        <h2 className="text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-900 mb-3">Application History</h2>
        <p className="text-lg text-slate-500 max-w-3xl leading-relaxed">
          Track your job applications and manage their status throughout your job search journey.
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
        <div className="bg-white rounded-xl p-6 border border-slate-200 shadow-sm">
          <div className="flex items-center gap-3 mb-2">
            <span className="material-symbols-outlined text-slate-400">folder</span>
            <span className="text-sm font-bold text-slate-500 uppercase tracking-wider">Total</span>
          </div>
          <p className="text-3xl font-extrabold text-slate-900">{stats.total}</p>
        </div>
        <div className="bg-white rounded-xl p-6 border border-blue-100 shadow-sm">
          <div className="flex items-center gap-3 mb-2">
            <span className="material-symbols-outlined text-blue-500">send</span>
            <span className="text-sm font-bold text-blue-600 uppercase tracking-wider">Applied</span>
          </div>
          <p className="text-3xl font-extrabold text-blue-700">{stats.applied}</p>
        </div>
        <div className="bg-white rounded-xl p-6 border border-purple-100 shadow-sm">
          <div className="flex items-center gap-3 mb-2">
            <span className="material-symbols-outlined text-purple-500">event</span>
            <span className="text-sm font-bold text-purple-600 uppercase tracking-wider">Interview</span>
          </div>
          <p className="text-3xl font-extrabold text-purple-700">{stats.interview}</p>
        </div>
        <div className="bg-white rounded-xl p-6 border border-emerald-100 shadow-sm">
          <div className="flex items-center gap-3 mb-2">
            <span className="material-symbols-outlined text-emerald-500">check_circle</span>
            <span className="text-sm font-bold text-emerald-600 uppercase tracking-wider">Accepted</span>
          </div>
          <p className="text-3xl font-extrabold text-emerald-700">{stats.accepted}</p>
        </div>
        <div className="bg-white rounded-xl p-6 border border-red-100 shadow-sm">
          <div className="flex items-center gap-3 mb-2">
            <span className="material-symbols-outlined text-red-500">close</span>
            <span className="text-sm font-bold text-red-600 uppercase tracking-wider">Rejected</span>
          </div>
          <p className="text-3xl font-extrabold text-red-700">{stats.rejected}</p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 mb-6 bg-slate-100 p-1.5 rounded-xl w-fit">
        {['all', 'applied', 'interview', 'accepted', 'rejected'].map((status) => (
          <button
            key={status}
            onClick={() => setFilter(status)}
            className={`px-4 py-2 rounded-lg text-sm font-bold transition-all capitalize ${
              filter === status 
                ? 'bg-white text-slate-900 shadow-sm' 
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            {status}
          </button>
        ))}
      </div>

      {/* Applications List */}
      {filteredApplications.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center">
          <span className="material-symbols-outlined text-6xl text-slate-300 mb-4">work_history</span>
          <h3 className="text-xl font-bold text-slate-700 mb-2">No applications yet</h3>
          <p className="text-slate-500">
            {sessionId 
              ? "Start applying to jobs to see them here!" 
              : "Upload your CV and search for jobs to get started."}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredApplications.map((app) => {
            const statusStyle = statusColors[app.status] || statusColors.pending;
            return (
              <div 
                key={app.application_id}
                className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm hover:shadow-md transition-all"
              >
                <div className="flex items-start justify-between gap-6">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <h3 className="text-xl font-bold text-slate-900">{app.title}</h3>
                      <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${statusStyle.bg} ${statusStyle.text}`}>
                        <span className="material-symbols-outlined text-sm">{statusStyle.icon}</span>
                        {app.status}
                      </span>
                    </div>
                    <div className="flex items-center gap-4 text-slate-500 mb-3">
                      <span className="font-semibold text-primary">{app.company}</span>
                      <span className="text-slate-300">•</span>
                      <span className="flex items-center gap-1">
                        <span className="material-symbols-outlined text-base">location_on</span>
                        {app.location || 'Remote'}
                      </span>
                      <span className="text-slate-300">•</span>
                      <span className="flex items-center gap-1">
                        <span className="material-symbols-outlined text-base">payments</span>
                        {app.salary || 'Competitive'}
                      </span>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="text-sm text-slate-400">
                        Applied: {new Date(app.applied_at).toLocaleDateString('en-US', { 
                          year: 'numeric', 
                          month: 'short', 
                          day: 'numeric' 
                        })}
                      </span>
                      {app.match_score > 0 && (
                        <span className="bg-primary/10 text-primary px-2 py-0.5 rounded text-xs font-bold">
                          {app.match_score}% Match
                        </span>
                      )}
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <select
                      value={app.status}
                      onChange={(e) => updateStatus(app.application_id, e.target.value)}
                      disabled={updatingId === app.application_id}
                      className="px-4 py-2 rounded-lg border border-slate-200 text-sm font-semibold bg-white focus:ring-2 focus:ring-primary focus:border-primary disabled:opacity-50"
                    >
                      <option value="applied">Applied</option>
                      <option value="interview">Interview</option>
                      <option value="accepted">Accepted</option>
                      <option value="rejected">Rejected</option>
                    </select>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default History;
