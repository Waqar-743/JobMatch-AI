import React, { useEffect, useState } from 'react';
import { UserSettings } from '../types';
import { apiUrl } from '../lib/api';

interface SettingsProps {
  sessionId: string;
}

const Settings: React.FC<SettingsProps> = ({ sessionId }) => {
  const [settings, setSettings] = useState<UserSettings>({
    default_location: '',
    job_alerts_enabled: true,
    email_notifications: true,
    preferred_job_types: ['Full-time', 'Remote'],
    min_match_score: 70
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{type: 'success' | 'error', text: string} | null>(null);

  const jobTypeOptions = ['Full-time', 'Part-time', 'Contract', 'Remote', 'Hybrid', 'Internship'];

  useEffect(() => {
    fetchSettings();
  }, [sessionId]);

  const fetchSettings = async () => {
    if (!sessionId) {
      setLoading(false);
      return;
    }
    
    try {
      const res = await fetch(apiUrl(`/api/settings/${sessionId}`));
      const data = await res.json();
      setSettings(data);
    } catch (e) {
      console.error('Failed to fetch settings:', e);
    } finally {
      setLoading(false);
    }
  };

  const saveSettings = async () => {
    if (!sessionId) {
      setMessage({ type: 'error', text: 'Please upload a CV first to save settings.' });
      return;
    }
    
    setSaving(true);
    setMessage(null);
    
    try {
      const formData = new FormData();
      formData.append('default_location', settings.default_location);
      formData.append('job_alerts_enabled', settings.job_alerts_enabled.toString());
      formData.append('email_notifications', settings.email_notifications.toString());
      formData.append('preferred_job_types', settings.preferred_job_types.join(','));
      formData.append('min_match_score', settings.min_match_score.toString());
      
      const res = await fetch(apiUrl(`/api/settings/${sessionId}`), {
        method: 'POST',
        body: formData
      });
      
      if (res.ok) {
        setMessage({ type: 'success', text: 'Settings saved successfully!' });
      } else {
        setMessage({ type: 'error', text: 'Failed to save settings. Please try again.' });
      }
    } catch (e) {
      console.error('Failed to save settings:', e);
      setMessage({ type: 'error', text: 'Network error. Please try again.' });
    } finally {
      setSaving(false);
    }
  };

  const toggleJobType = (type: string) => {
    setSettings(prev => ({
      ...prev,
      preferred_job_types: prev.preferred_job_types.includes(type)
        ? prev.preferred_job_types.filter(t => t !== type)
        : [...prev.preferred_job_types, type]
    }));
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="size-12 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
          <p className="text-slate-500 font-medium">Loading settings...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8 max-w-4xl mx-auto w-full">
      <div className="mb-10">
        <h2 className="text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-900 mb-3">Settings</h2>
        <p className="text-lg text-slate-500 max-w-3xl leading-relaxed">
          Customize your job search preferences and notification settings.
        </p>
      </div>

      {message && (
        <div className={`mb-6 flex items-center gap-3 px-4 py-3 rounded-lg ${
          message.type === 'success' 
            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' 
            : 'bg-red-50 text-red-700 border border-red-200'
        }`}>
          <span className="material-symbols-outlined">
            {message.type === 'success' ? 'check_circle' : 'error'}
          </span>
          <span className="font-semibold">{message.text}</span>
        </div>
      )}

      <div className="space-y-8">
        {/* Location Settings */}
        <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-sm">
          <div className="flex items-start gap-4 mb-6">
            <div className="size-12 rounded-xl bg-blue-100 flex items-center justify-center">
              <span className="material-symbols-outlined text-2xl text-blue-600">location_on</span>
            </div>
            <div>
              <h3 className="text-xl font-bold text-slate-900">Location Preferences</h3>
              <p className="text-slate-500 text-sm">Set your preferred job location</p>
            </div>
          </div>
          <div>
            <label className="block text-sm font-bold text-slate-700 mb-2">Default Location</label>
            <input
              type="text"
              value={settings.default_location}
              onChange={(e) => setSettings(prev => ({ ...prev, default_location: e.target.value }))}
              placeholder="e.g., San Francisco, CA or Remote"
              className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-primary focus:border-primary text-slate-900 placeholder:text-slate-400"
            />
          </div>
        </div>

        {/* Job Type Preferences */}
        <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-sm">
          <div className="flex items-start gap-4 mb-6">
            <div className="size-12 rounded-xl bg-purple-100 flex items-center justify-center">
              <span className="material-symbols-outlined text-2xl text-purple-600">work</span>
            </div>
            <div>
              <h3 className="text-xl font-bold text-slate-900">Job Type Preferences</h3>
              <p className="text-slate-500 text-sm">Select the types of jobs you're interested in</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            {jobTypeOptions.map((type) => (
              <button
                key={type}
                onClick={() => toggleJobType(type)}
                className={`px-4 py-2 rounded-xl text-sm font-bold transition-all ${
                  settings.preferred_job_types.includes(type)
                    ? 'bg-primary text-white shadow-md shadow-primary/20'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {settings.preferred_job_types.includes(type) && (
                  <span className="material-symbols-outlined text-sm mr-1 align-middle">check</span>
                )}
                {type}
              </button>
            ))}
          </div>
        </div>

        {/* Match Score */}
        <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-sm">
          <div className="flex items-start gap-4 mb-6">
            <div className="size-12 rounded-xl bg-emerald-100 flex items-center justify-center">
              <span className="material-symbols-outlined text-2xl text-emerald-600">analytics</span>
            </div>
            <div>
              <h3 className="text-xl font-bold text-slate-900">Match Score Threshold</h3>
              <p className="text-slate-500 text-sm">Only show jobs above this match percentage</p>
            </div>
          </div>
          <div>
            <div className="flex items-center justify-between mb-3">
              <label className="text-sm font-bold text-slate-700">Minimum Match Score</label>
              <span className="text-2xl font-extrabold text-primary">{settings.min_match_score}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              step="5"
              value={settings.min_match_score}
              onChange={(e) => setSettings(prev => ({ ...prev, min_match_score: parseInt(e.target.value) }))}
              className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-primary"
            />
            <div className="flex justify-between text-xs text-slate-400 mt-2">
              <span>0%</span>
              <span>50%</span>
              <span>100%</span>
            </div>
          </div>
        </div>

        {/* Notifications */}
        <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-sm">
          <div className="flex items-start gap-4 mb-6">
            <div className="size-12 rounded-xl bg-amber-100 flex items-center justify-center">
              <span className="material-symbols-outlined text-2xl text-amber-600">notifications</span>
            </div>
            <div>
              <h3 className="text-xl font-bold text-slate-900">Notifications</h3>
              <p className="text-slate-500 text-sm">Manage your notification preferences</p>
            </div>
          </div>
          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 rounded-xl bg-slate-50">
              <div>
                <p className="font-bold text-slate-900">Job Alerts</p>
                <p className="text-sm text-slate-500">Get notified about new matching jobs</p>
              </div>
              <button
                onClick={() => setSettings(prev => ({ ...prev, job_alerts_enabled: !prev.job_alerts_enabled }))}
                className={`relative w-14 h-8 rounded-full transition-colors ${
                  settings.job_alerts_enabled ? 'bg-primary' : 'bg-slate-300'
                }`}
              >
                <div className={`absolute top-1 w-6 h-6 rounded-full bg-white shadow-md transition-transform ${
                  settings.job_alerts_enabled ? 'translate-x-7' : 'translate-x-1'
                }`}></div>
              </button>
            </div>
            <div className="flex items-center justify-between p-4 rounded-xl bg-slate-50">
              <div>
                <p className="font-bold text-slate-900">Email Notifications</p>
                <p className="text-sm text-slate-500">Receive updates via email</p>
              </div>
              <button
                onClick={() => setSettings(prev => ({ ...prev, email_notifications: !prev.email_notifications }))}
                className={`relative w-14 h-8 rounded-full transition-colors ${
                  settings.email_notifications ? 'bg-primary' : 'bg-slate-300'
                }`}
              >
                <div className={`absolute top-1 w-6 h-6 rounded-full bg-white shadow-md transition-transform ${
                  settings.email_notifications ? 'translate-x-7' : 'translate-x-1'
                }`}></div>
              </button>
            </div>
          </div>
        </div>

        {/* Save Button */}
        <div className="flex justify-end">
          <button
            onClick={saveSettings}
            disabled={saving}
            className="bg-primary hover:bg-blue-700 text-white px-10 py-4 rounded-xl flex items-center gap-3 font-extrabold text-sm shadow-xl shadow-primary/30 transform hover:-translate-y-0.5 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <span className="material-symbols-outlined">{saving ? 'sync' : 'save'}</span>
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default Settings;
