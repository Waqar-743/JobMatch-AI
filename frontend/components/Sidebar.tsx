import React from 'react';
import { AppView } from '../types';

interface SidebarProps {
  activeView: AppView;
  setView: (view: AppView) => void;
}

const Sidebar: React.FC<SidebarProps> = ({ activeView, setView }) => {
  return (
    <aside className="w-72 border-r border-slate-200 bg-white flex flex-col justify-between p-8 shrink-0">
      <div className="flex flex-col gap-10">
        <div className="flex items-center gap-3">
          <div className="bg-primary size-11 rounded-lg flex items-center justify-center text-white shadow-sm">
            <span className="material-symbols-outlined text-2xl font-bold">hub</span>
          </div>
          <div className="flex flex-col">
            <h1 className="text-slate-900 text-xl font-black heading-tight">CrewAI</h1>
            <p className="text-primary text-[11px] uppercase tracking-tighter font-extrabold -mt-0.5">Matcher</p>
          </div>
        </div>

        <nav className="flex flex-col gap-1.5">
          <button 
            onClick={() => setView(AppView.SEARCH)}
            className={`flex items-center gap-3 text-left w-full px-4 py-3 rounded-lg transition-all ${
              activeView === AppView.SEARCH 
                ? 'bg-primary text-white font-semibold shadow-md shadow-primary/20' 
                : 'text-slate-500 hover:bg-slate-50'
            }`}
          >
            <span className="material-symbols-outlined text-xl">search</span>
            <span className="text-[15px]">Search Hub</span>
          </button>
          
          <button 
            onClick={() => setView(AppView.DASHBOARD)}
            className={`flex items-center gap-3 text-left w-full px-4 py-3 rounded-lg transition-all ${
              activeView === AppView.DASHBOARD 
                ? 'bg-primary text-white font-semibold shadow-md shadow-primary/20' 
                : 'text-slate-500 hover:bg-slate-50'
            }`}
          >
            <span className="material-symbols-outlined text-xl">analytics</span>
            <span className="text-[15px] font-medium">Matches</span>
          </button>

          <button 
            onClick={() => setView(AppView.HISTORY)}
            className={`flex items-center gap-3 text-left w-full px-4 py-3 rounded-lg transition-all ${
              activeView === AppView.HISTORY 
                ? 'bg-primary text-white font-semibold shadow-md shadow-primary/20' 
                : 'text-slate-500 hover:bg-slate-50'
            }`}
          >
            <span className="material-symbols-outlined text-xl">work_history</span>
            <span className="text-[15px] font-medium">History</span>
          </button>
          
          <button 
            onClick={() => setView(AppView.SETTINGS)}
            className={`flex items-center gap-3 text-left w-full px-4 py-3 rounded-lg transition-all ${
              activeView === AppView.SETTINGS 
                ? 'bg-primary text-white font-semibold shadow-md shadow-primary/20' 
                : 'text-slate-500 hover:bg-slate-50'
            }`}
          >
            <span className="material-symbols-outlined text-xl">settings</span>
            <span className="text-[15px] font-medium">Settings</span>
          </button>
        </nav>
      </div>

      <div className="flex flex-col gap-5 border-t border-slate-100 pt-8">
        <div className="flex items-center gap-3 px-2">
          <div className="size-2.5 bg-green-500 rounded-full animate-pulse shadow-sm shadow-green-500/50"></div>
          <p className="text-slate-600 text-sm font-semibold">3 Agents Active</p>
        </div>
        <button className="flex items-center gap-3 px-2 text-slate-500 hover:text-primary transition-colors text-left w-full">
          <span className="material-symbols-outlined text-xl">help_center</span>
          <span className="text-sm font-semibold">Support Center</span>
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
