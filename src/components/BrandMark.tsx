/** Product mark and name; compact keeps the name for screen readers only. */
export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <svg viewBox="0 0 32 32" aria-hidden className="size-8">
        <circle
          cx="16"
          cy="16"
          r="10"
          fill="none"
          stroke="var(--primary)"
          strokeWidth="2.5"
        />
        <polyline
          points="9,17 13,17 15,12.5 18,20.5 20,16 23,16"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </svg>
      <span className={compact ? "sr-only" : "text-[17px] font-semibold tracking-[-0.02em]"}>Infra Lens</span>
    </span>
  );
}
