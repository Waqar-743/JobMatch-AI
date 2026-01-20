import React, { useState } from 'react';

interface SearchHubProps {
  onStart: (query: string, file: File | null) => void;
}

const SearchHub: React.FC<SearchHubProps> = ({ onStart }) => {
  const [query, setQuery] = useState('');
  const [file, setFile] = useState<File | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  return (
    <div className="max-w-[1200px] w-full mx-auto px-12 py-16">
      <header className="mb-16">
        <div className="flex flex-col gap-6 max-w-3xl">
          <h2 className="text-slate-900 text-6xl font-black heading-tight">
            Find Your Perfect <br/><span className="text-primary">Job Match.</span>
          </h2>
          <p className="text-slate-500 text-xl font-medium leading-relaxed max-w-2xl">
            A sophisticated multi-agent system powered by CrewAI to discover elite roles, analyze fit, and automate outreach.
          </p>
        </div>
      </header>

      <section className="mb-20 grid grid-cols-3 gap-12 relative">
        <div className="absolute top-10 left-[15%] right-[15%] h-[1px] bg-slate-200 -z-10"></div>
        {[
          { icon: 'travel_explore', step: '1. Search', sub: 'Agent-driven market crawl', active: true },
          { icon: 'join_inner', step: '2. Match', sub: 'Deep semantic analysis' },
          { icon: 'draw', step: '3. Write', sub: 'Automated personalization' },
        ].map((item, i) => (
          <div key={i} className="flex flex-col items-center text-center">
            <div className={`size-20 rounded-lg flex items-center justify-center mb-6 shadow-xl ${item.active ? 'bg-primary text-white shadow-primary/20' : 'bg-white border border-slate-200 text-slate-900'}`}>
              <span className="material-symbols-outlined text-4xl">{item.icon}</span>
            </div>
            <h4 className="text-slate-900 font-extrabold text-xl heading-tight">{item.step}</h4>
            <p className="text-slate-500 text-sm mt-2 font-medium">{item.sub}</p>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-12 gap-8 items-stretch">
        <div className="col-span-12 lg:col-span-7 space-y-8">
          <div className="bg-white p-10 rounded-lg shadow-xl shadow-slate-200/50 border border-slate-100">
            <label className="block mb-8">
              <span className="text-slate-900 text-2xl font-extrabold block mb-4 heading-tight">Desired Position</span>
              <div className="relative flex items-center">
                <input 
                  className="w-full h-16 bg-slate-50 border border-slate-200 rounded-lg px-6 text-xl font-medium focus:ring-2 focus:ring-primary focus:border-primary text-slate-900 placeholder:text-slate-400" 
                  placeholder="e.g., Lead AI Engineer" 
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                <div className="absolute right-5 text-primary">
                  <span className="material-symbols-outlined text-2xl">auto_awesome</span>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 mt-5">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1 w-full">Quick Select</span>
                {['Data Scientist', 'Cloud Architect', 'ML Engineer'].map(tag => (
                  <button 
                    key={tag} 
                    onClick={() => setQuery(tag)}
                    className="px-4 py-2 rounded-lg bg-slate-100 text-slate-600 text-xs font-bold hover:bg-primary hover:text-white transition-all"
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </label>
            <button 
              onClick={() => onStart(query || 'Lead AI Engineer', file)}
              className="w-full bg-primary hover:bg-[#0047B3] text-white h-16 rounded-lg font-bold text-lg flex items-center justify-center gap-3 transition-all shadow-lg shadow-primary/30"
            >
              <span className="material-symbols-outlined">rocket</span>
              Initialize Multi-Agent Search
            </button>
          </div>

          <div className="flex items-center gap-5 px-8 py-5 bg-slate-50 rounded-lg border border-slate-200">
            <div className="flex -space-x-3">
              <div className="size-10 rounded-lg bg-blue-100 border-2 border-white flex items-center justify-center text-primary">
                <span className="material-symbols-outlined text-lg">search_check</span>
              </div>
              <div className="size-10 rounded-lg bg-green-100 border-2 border-white flex items-center justify-center text-green-600">
                <span className="material-symbols-outlined text-lg">database</span>
              </div>
              <div className="size-10 rounded-lg bg-amber-100 border-2 border-white flex items-center justify-center text-amber-600">
                <span className="material-symbols-outlined text-lg">description</span>
              </div>
            </div>
            <p className="text-sm text-slate-500 font-semibold">
              Specialized agents are ready to crawl, analyze, and synthesize.
            </p>
          </div>
        </div>

        <div className="col-span-12 lg:col-span-5">
          <div className="bg-white p-10 rounded-lg shadow-xl shadow-slate-200/50 border border-slate-100 h-full flex flex-col">
            <span className="text-slate-900 text-2xl font-extrabold block mb-8 heading-tight">Resume Profile</span>
            <input 
              type="file" 
              id="resume-upload" 
              className="hidden" 
              accept=".pdf,.docx,.doc,text/plain" 
              onChange={handleFileChange}
            />
            <label 
              htmlFor="resume-upload"
              className={`flex-1 border-2 border-dashed rounded-lg transition-all flex flex-col items-center justify-center p-10 cursor-pointer group ${file ? 'border-primary bg-primary/5' : 'border-slate-200 bg-slate-50/50 hover:border-primary hover:bg-primary/5'}`}
            >
              <div className={`size-20 rounded-lg flex items-center justify-center mb-6 transition-all ${file ? 'bg-primary text-white' : 'bg-white shadow-lg text-slate-400 group-hover:text-primary'}`}>
                <span className="material-symbols-outlined text-4xl">{file ? 'task_alt' : 'cloud_upload'}</span>
              </div>
              <h5 className="text-slate-900 font-bold text-xl mb-2">{file ? file.name : 'Upload CV'}</h5>
              <p className="text-slate-500 text-sm font-medium text-center">
                {file ? 'Click to change file' : 'Drag and drop your resume (PDF, DOCX) to help agents find the best fit.'}
              </p>
            </label>
            <div className="mt-8 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-slate-400 text-sm font-bold uppercase tracking-widest">Analysis Mode</span>
                <span className="text-primary text-sm font-bold">Deep Scan Active</span>
              </div>
              <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                <div className="bg-primary w-full h-full"></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SearchHub;
