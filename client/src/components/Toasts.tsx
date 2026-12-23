import { CheckCircle2, Info, AlertTriangle } from 'lucide-react';
import { useCallback, useState } from 'react';

export interface Toast { id: number; text: string; kind?: 'ok' | 'info' | 'warn' }

export function useToasts() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((text: string, kind: Toast['kind'] = 'ok') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-3), { id, text, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2800);
  }, []);
  return { toasts, push };
}

export function Toasts({ toasts }: { toasts: Toast[] }) {
  return (
    <div className="pointer-events-none fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 flex-col items-center gap-2">
      {toasts.map((t) => (
        <div key={t.id} className="flex animate-fade-in items-center gap-2 rounded-xl border border-white/10 bg-ink-800/95 px-4 py-2.5 text-sm text-slate-100 shadow-2xl backdrop-blur">
          {t.kind === 'warn' ? <AlertTriangle size={16} className="text-amber-400" /> : t.kind === 'info' ? <Info size={16} className="text-cyan-400" /> : <CheckCircle2 size={16} className="text-emerald-400" />}
          {t.text}
        </div>
      ))}
    </div>
  );
}
