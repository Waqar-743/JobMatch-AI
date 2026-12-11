export default function Logo({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 font-display text-lg font-semibold text-ink ${className}`}>
      <img src="/favicon.svg" alt="" className="size-7" />
      JobMatch
    </span>
  );
}
