import { forwardRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';
import { LoaderCircle } from 'lucide-react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

const variants: Record<Variant, string> = {
  primary: 'bg-pine text-white hover:bg-pine-dark disabled:bg-pine/50',
  secondary: 'bg-white text-ink border border-mist hover:border-ink-soft disabled:text-ink-soft',
  ghost: 'text-ink-soft hover:text-ink hover:bg-pine-tint',
  danger: 'bg-redline text-white hover:bg-redline/90 disabled:bg-redline/50',
};

export function Button({
  variant = 'primary', loading, className = '', children, ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; loading?: boolean }) {
  return (
    <button
      {...props}
      disabled={props.disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-md px-4 h-10 text-[15px] font-medium transition-colors disabled:cursor-not-allowed ${variants[variant]} ${className}`}
    >
      {loading && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  ({ className = '', ...props }, ref) => (
    <input
      ref={ref}
      {...props}
      className={`h-11 w-full rounded-md border border-mist bg-white px-3 text-[15px] text-ink placeholder:text-ink-soft/70 focus:border-pine focus:outline-none focus:ring-2 focus:ring-pine/20 ${className}`}
    />
  ),
);

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-ink">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-sm text-ink-soft">{hint}</span>}
    </label>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="rounded-md border-l-4 border-redline bg-redline/5 px-3 py-2 text-sm text-redline">
      {children}
    </p>
  );
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex items-center gap-2 text-ink-soft" role="status">
      <LoaderCircle className="size-5 animate-spin" aria-hidden />
      {label && <span className="text-sm">{label}</span>}
    </div>
  );
}

export function scoreTone(score: number): string {
  if (score >= 75) return 'text-pine';
  if (score >= 50) return 'text-ink';
  return 'text-ink-soft';
}

/** Score drawn as a highlighter stroke whose length is the score. */
export function ScoreStroke({ score, className = '' }: { score: number; className?: string }) {
  return (
    <div className={`h-2 w-full rounded-full bg-mist/70 ${className}`} aria-hidden>
      <div
        className="h-full rounded-full bg-highlight"
        style={{ width: `${Math.max(4, score)}%`, boxShadow: 'inset 0 -2px 0 rgba(0,0,0,.06)' }}
      />
    </div>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <h2 className="text-2xl">{title}</h2>
      {children && <p className="mt-2 text-ink-soft">{children}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
