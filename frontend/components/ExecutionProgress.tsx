import React, { useEffect, useState } from 'react';
import { LogEntry } from '../types';
import { wsUrl } from '../lib/api';

interface ExecutionProgressProps {
  sessionId: string;
  onComplete: () => void;
}

const ExecutionProgress: React.FC<ExecutionProgressProps> = ({ sessionId, onComplete }) => {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [elapsed, setElapsed] = useState('00:00.00');

  useEffect(() => {
    if (!sessionId) return;

    const ws = new WebSocket(wsUrl(`/ws/${sessionId}`));

    ws.onopen = () => {
      console.log('Connected to progress stream');
      setLogs([{
        timestamp: new Date().toLocaleTimeString(),
        agent: 'SYSTEM',
        message: 'Establishing link to multi-agent swarm...',
        type: 'system'
      }]);
    };

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      
      if (data.event === 'workflow_complete') {
        const finalLog = {
          timestamp: new Date().toLocaleTimeString(),
          agent: 'SYSTEM',
          message: 'Workflow completed successfully. Finalizing dashboard results...',
          type: 'success'
        };
        setLogs(prev => [...prev, finalLog]);
        // Short delay before auto-navigation
        setTimeout(() => onComplete(), 2000);
      } else {
        const newLog: LogEntry = {
          timestamp: new Date().toLocaleTimeString(),
          agent: data.agent || 'SYSTEM',
          message: data.message,
          type: data.event === 'agent_start' ? 'success' : 'agent'
        };
        setLogs(prev => [...prev, newLog]);
      }
    };

    ws.onerror = (err) => {
      console.error('WebSocket error:', err);
    };

    return () => {
      if (ws.readyState === WebSocket.OPEN) ws.close();
    };
  }, [sessionId]);

  useEffect(() => {
    const start = Date.now();
    const interval = setInterval(() => {
      const delta = Date.now() - start;
      const m = Math.floor(delta / 60000).toString().padStart(2, '0');
      const s = Math.floor((delta % 60000) / 1000).toString().padStart(2, '0');
      const ms = Math.floor((delta % 1000) / 10).toString().padStart(2, '0');
      setElapsed(`${m}:${s}.${ms}`);
    }, 40);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="flex-1 flex flex-col items-center py-12 px-6 bg-slate-50">
      <div className="max-w-[1100px] w-full flex flex-col gap-10">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 px-2">
          <div className="space-y-4 max-w-2xl">
            <div className="flex items-center gap-3">
              <span className="px-3 py-1 bg-primary/10 text-primary text-[11px] font-bold rounded-full border border-primary/20 uppercase tracking-widest">Active Execution</span>
              <span className="text-slate-400 text-sm font-mono tracking-tighter">REF: #MATCH-8824-X</span>
            </div>
            <h1 className="text-slate-900 text-5xl md:text-6xl font-black leading-tight tracking-[-0.04em]">
              Agent Execution <span className="text-primary">Progress</span>
            </h1>
            <p className="text-slate-500 text-lg font-medium leading-relaxed max-xl">
              Our specialized multi-agent swarm is currently coordinating search, analysis, and synthesis protocols to secure your next career milestone.
            </p>
          </div>
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col items-center min-w-[180px]">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-1">Elapsed Time</span>
            <span className="text-3xl font-mono font-bold text-primary tabular-nums">{elapsed}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-8 shadow-sm">
            <div className="flex items-center justify-between mb-10">
              <h3 className="text-slate-900 text-xl font-bold">Pipeline Lifecycle</h3>
              <span className="flex h-2.5 w-2.5 rounded-full bg-primary animate-ping"></span>
            </div>
            
            <div className="space-y-0 relative">
              <div className="grid grid-cols-[56px_1fr] gap-x-6 relative pb-12">
                <div className="flex flex-col items-center">
                  <div className="size-14 rounded-2xl bg-primary flex items-center justify-center text-white active-glow z-10 relative">
                    <span className="material-symbols-outlined text-3xl">search_insights</span>
                  </div>
                  <div className="w-px bg-slate-200 h-full absolute top-14 left-[28px]"></div>
                </div>
                <div className="flex flex-col pt-1">
                  <div className="flex items-center gap-3">
                    <p className="text-slate-900 text-xl font-bold">Searching Jobs</p>
                    <span className="px-2 py-0.5 bg-primary/10 text-primary text-[10px] font-bold rounded uppercase">Active</span>
                  </div>
                  <p className="text-primary text-sm font-bold mt-1">Researcher Agent</p>
                </div>
              </div>
              
              <div className="grid grid-cols-[56px_1fr] gap-x-6 relative pb-12 opacity-60">
                <div className="flex flex-col items-center">
                  <div className="size-14 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 z-10 relative">
                    <span className="material-symbols-outlined text-3xl">psychology</span>
                  </div>
                  <div className="w-px bg-slate-200 h-full absolute top-14 left-[28px]"></div>
                </div>
                <div className="flex flex-col pt-1">
                  <p className="text-slate-900 text-xl font-bold">Matching Matrix</p>
                  <p className="text-slate-400 text-sm font-bold mt-1">Analyst Agent</p>
                </div>
              </div>

              <div className="grid grid-cols-[56px_1fr] gap-x-6 relative opacity-60">
                <div className="flex flex-col items-center">
                  <div className="size-14 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 z-10 relative">
                    <span className="material-symbols-outlined text-3xl">history_edu</span>
                  </div>
                </div>
                <div className="flex flex-col pt-1">
                  <p className="text-slate-900 text-xl font-bold">Drafting Assets</p>
                  <p className="text-slate-400 text-sm font-bold mt-1">Writer Agent</p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col gap-6">
            <div className="bg-[#0F172A] rounded-2xl border border-slate-800 shadow-2xl flex flex-col h-[400px] overflow-hidden">
              <div className="bg-slate-900/50 px-5 py-3 flex items-center justify-between border-b border-slate-800">
                <div className="flex gap-2.5">
                  <div className="size-3 rounded-full bg-rose-500/80"></div>
                  <div className="size-3 rounded-full bg-amber-500/80"></div>
                  <div className="size-3 rounded-full bg-emerald-500/80"></div>
                </div>
                <div className="flex items-center gap-2 text-[11px] text-slate-500 font-mono font-medium tracking-widest uppercase">
                  <span className="material-symbols-outlined text-[14px]">terminal</span>
                  agent_runtime.log
                </div>
                <span className="material-symbols-outlined text-slate-500 text-lg">content_copy</span>
              </div>
              <div className="terminal-scroll p-6 flex-1 overflow-y-auto font-mono text-[13px] leading-relaxed space-y-3 bg-slate-950/40">
                {logs.map((log, idx) => (
                  <div key={idx} className="flex gap-4">
                    <span className="text-slate-600 shrink-0">{log.timestamp}</span>
                    <span className={`${log.type === 'success' ? 'text-emerald-400' : 'text-primary'} font-bold shrink-0`}>
                      {log.agent}:
                    </span>
                    <span className="text-slate-300">{log.message}</span>
                  </div>
                ))}
                <div className="flex gap-4 bg-primary/5 -mx-2 px-2 py-1 rounded">
                  <span className="text-slate-600 shrink-0">10:03:15</span>
                  <span className="text-primary font-bold shrink-0">RESEARCHER:</span>
                  <span className="text-white">Analyzing role requirements and cultural markers...</span>
                  <span className="inline-block w-2 h-4 bg-primary animate-pulse ml-1"></span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="bg-white border border-slate-200 p-5 rounded-2xl flex flex-col gap-1">
                <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Agents</span>
                <p className="text-xl font-black">03 <span className="text-sm font-medium text-slate-400">Online</span></p>
              </div>
              <div className="bg-white border border-slate-200 p-5 rounded-2xl flex flex-col gap-1">
                <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Jobs Found</span>
                <p className="text-xl font-black">14 <span className="text-sm font-medium text-slate-400">Matched</span></p>
              </div>
              <div className="bg-white border border-slate-200 p-5 rounded-2xl flex flex-col gap-1">
                <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Llm Load</span>
                <p className="text-xl font-black">1.4k <span className="text-sm font-medium text-slate-400">Tkns</span></p>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col items-center gap-6 pt-10 border-t border-slate-200">
          <button 
            onClick={onComplete}
            className="group flex items-center justify-center gap-3 bg-white hover:bg-rose-50 text-rose-600 border border-rose-200 px-10 py-4 rounded-xl text-base font-bold transition-all"
          >
            <span className="material-symbols-outlined text-xl">cancel</span>
            Terminate Execution Swarm
          </button>
        </div>
      </div>
    </div>
  );
};

export default ExecutionProgress;
