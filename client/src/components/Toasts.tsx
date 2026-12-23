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
        <div key={t.id} className="flex animate-toast items-center gap-2 rounded-full bg-fg px-5 py-3 text-sm font-medium text-ink-950 shadow-xl">
          {t.kind === 'warn' ? <AlertTriangle size={16} className="text-[#ffc21a]" /> : t.kind === 'info' ? <Info size={16} className="text-[#5b8cff]" /> : <CheckCircle2 size={16} className="text-[#12b886]" />}
          {t.text}
        </div>
      ))}
    </div>
  );
}
