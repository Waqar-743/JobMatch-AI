import { useRef, useState, type DragEvent } from 'react';
import { FileText, Upload } from 'lucide-react';
import { api } from '../lib/api';
import type { Resume } from '../types';
import { ErrorNote, Spinner } from './ui';

export default function CvPanel({ resume, onChange }: { resume: Resume | null; onChange: (r: Resume) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const upload = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    setBusy(true);
    try {
      onChange(await api.uploadResume(file));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    upload(e.dataTransfer.files[0]);
  };

  const picker = (
    <input ref={inputRef} type="file" accept=".pdf,.docx,.txt" className="sr-only" onChange={(e) => upload(e.target.files?.[0])} />
  );

  if (!resume) {
    return (
      <div>
        {picker}
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={`flex w-full flex-col items-center gap-3 rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
            dragging ? 'border-pine bg-pine-tint' : 'border-mist bg-white hover:border-pine'
          }`}
        >
          {busy ? <Spinner label="Reading your CV" /> : (
            <>
              <Upload className="size-7 text-pine" aria-hidden />
              <span className="font-medium">Add your CV</span>
              <span className="text-sm text-ink-soft">Drop a PDF, DOCX or TXT file here, or click to choose. Up to 5 MB.</span>
            </>
          )}
        </button>
        <div className="mt-3"><ErrorNote>{error}</ErrorNote></div>
      </div>
    );
  }

  const skills = showAll ? resume.skills : resume.skills.slice(0, 14);
  return (
    <div onDragOver={(e) => e.preventDefault()} onDrop={onDrop}>
      {picker}
      <div className="flex items-start gap-3">
        <FileText className="mt-0.5 size-5 shrink-0 text-pine" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{resume.filename}</p>
          <p className="text-sm text-ink-soft">
            {resume.skills.length} skills found, uploaded {new Date(resume.created_at).toLocaleDateString()}
          </p>
        </div>
        <button
          type="button" onClick={() => inputRef.current?.click()} disabled={busy}
          className="shrink-0 text-sm font-medium text-pine underline underline-offset-4 disabled:opacity-50"
        >
          {busy ? 'Uploading…' : 'Replace'}
        </button>
      </div>
      {resume.skills.length > 0 ? (
        <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Skills found in your CV">
          {skills.map((s) => <li key={s} className="rounded bg-pine-tint px-2 py-0.5 text-sm text-pine">{s}</li>)}
          {resume.skills.length > 14 && (
            <li>
              <button type="button" onClick={() => setShowAll(!showAll)} className="px-2 py-0.5 text-sm text-ink-soft underline underline-offset-4">
                {showAll ? 'Show fewer' : `+${resume.skills.length - 14} more`}
              </button>
            </li>
          )}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-ink-soft">No known skills were detected. Matching will rely on the wording of your CV.</p>
      )}
      <div className="mt-3"><ErrorNote>{error}</ErrorNote></div>
    </div>
  );
}
