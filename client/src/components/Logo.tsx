/** Two cursors that meet: one page, more than one person. */
export function Logo({ size = 30, withText }: { size?: number; withText?: boolean }) {
  return (
    <span className="logo flex items-center gap-2">
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
        <rect width="32" height="32" rx="10" fill="#2743e6" />
        <path className="logo-a" d="M7 6v13l3.7-3.2 2.5 5.7 2.6-1.1-2.5-5.6H18z" fill="#fff" />
        <path className="logo-b" d="M25 26V13l-3.7 3.2-2.5-5.7-2.6 1.1 2.5 5.6H14z" fill="#ffc21a" />
      </svg>
      {withText && <span className="font-display text-[21px] font-bold tracking-tight text-fg">SyncDocs</span>}
    </span>
  );
}
