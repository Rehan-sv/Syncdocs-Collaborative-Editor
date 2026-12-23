export function Logo({ size = 28, withText }: { size?: number; withText?: boolean }) {
  return (
    <span className="flex items-center gap-2">
      <svg width={size} height={size} viewBox="0 0 32 32">
        <defs>
          <linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#8b5cf6" /><stop offset="1" stopColor="#22d3ee" /></linearGradient>
        </defs>
        <rect width="32" height="32" rx="9" fill="url(#lg)" />
        <path d="M8 9h16v5H8zM8 19h6v5H8zM18 19h6v5h-6z" fill="white" opacity=".95" />
        <path d="M11 14v5M21 14v5" stroke="white" strokeWidth="1.6" />
      </svg>
      {withText && <span className="text-[15px] font-semibold tracking-tight text-white">Sync<span className="text-violet-400">Docs</span></span>}
    </span>
  );
}
