import { useEffect, useRef, useState, type RefObject } from 'react';
import { Loader2, Play, Square, X } from 'lucide-react';
import { previewPage, PREVIEWED, readsInput, REMOTE, runCode, RUNNABLE, type Answer, type Run, type Stream } from '../../lib/runner';

interface Chunk { text: string; stream: Stream }
const COLOR: Record<Stream, string> = { out: 'text-slate-200', err: 'text-rose-300', info: 'text-slate-500' };

/** Runs the file for this person only: output is not shared with collaborators. */
export function useRunner(lang: string, getCode: () => string) {
  const [open, setOpen] = useState(false);
  const [running, setRunning] = useState(false);
  const [output, setOutput] = useState<Chunk[]>([]);
  const [status, setStatus] = useState<{ text: string; ok: boolean } | null>(null);
  const [page, setPage] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [ask, setAsk] = useState<{ reply: (line: Answer) => void } | null>(null);
  const inputBox = useRef<HTMLTextAreaElement>(null);
  const warned = useRef(false);
  const job = useRef<Run | null>(null);
  const turn = useRef(0);

  const reset = () => { turn.current++; job.current?.stop(); job.current = null; setRunning(false); setOutput([]); setStatus(null); setPage(null); setAsk(null); };
  useEffect(() => { warned.current = false; return reset; }, [lang]); // eslint-disable-line react-hooks/exhaustive-deps

  const run = async () => {
    if (!RUNNABLE.has(lang) && !PREVIEWED.has(lang)) return;
    reset();
    setOpen(true);
    const me = turn.current, code = getCode();
    if (!code.trim()) { setStatus({ text: 'There is no code to run yet', ok: false }); return; }
    if (PREVIEWED.has(lang)) { const html = await previewPage(lang, code); if (me === turn.current) setPage(html); return; }
    // Pressing Run again without typing anything runs it anyway
    if (REMOTE.has(lang) && !input && !warned.current && readsInput(lang, code)) {
      warned.current = true;
      setStatus({ text: 'This program needs input first', ok: false });
      setOutput([{ text: 'Type everything the program will ask for in the Input box, one answer per line. Then press Run again.\n', stream: 'info' }]);
      setTimeout(() => inputBox.current?.focus());
      return;
    }
    warned.current = false;
    setRunning(true);
    job.current = runCode(lang, code, input, {
      write: (text, stream) => { if (me === turn.current && text) setOutput((o) => { const last = o[o.length - 1]; return last?.stream === stream ? [...o.slice(0, -1), { text: last.text + text, stream }] : [...o, { text, stream }]; }); },
      ask: (reply) => { if (me === turn.current) setAsk({ reply: (line) => { setAsk(null); reply(line); } }); },
      done: (text, ok) => { if (me === turn.current) { setAsk(null); setRunning(false); setStatus({ text, ok }); } },
    });
  };
  return { open, setOpen, running, output, status, page, input, setInput, inputBox, ask, run, stop: () => job.current?.stop(), lang, canRun: RUNNABLE.has(lang) || PREVIEWED.has(lang) };
}
type Runner = ReturnType<typeof useRunner>;

export function RunButton({ r }: { r: Runner }) {
  if (!r.canRun) return <span className="pl-2 text-[12px] text-slate-500">Plain text can’t be run</span>;
  return r.running ? (
    <button onClick={r.stop} className="flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-[13px] font-medium text-white hover:bg-rose-500"><Square size={13} /> Stop</button>
  ) : (
    <button onClick={r.run} title="Run (Ctrl+Enter)" className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-[13px] font-medium text-white hover:bg-emerald-500"><Play size={14} /> {PREVIEWED.has(r.lang) ? 'Preview' : 'Run'}</button>
  );
}

/** The line being typed, right after the program's question, as in a terminal. */
function AnswerLine({ reply }: { reply: (line: Answer) => void }) {
  const [line, setLine] = useState('');
  return (
    <input autoFocus aria-label="Type your answer and press Enter" title="Press Enter to send, or Ctrl+D for no more input" value={line} onChange={(e) => setLine(e.target.value)} spellCheck={false} autoComplete="off"
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing) return;
        if (e.key === 'Enter' && !e.ctrlKey) { e.preventDefault(); reply(line); }
        else if (e.key === 'd' && e.ctrlKey) { e.preventDefault(); reply(null); }
      }}
      placeholder="type here, then press Enter" className="w-72 max-w-full border-b border-emerald-500 bg-transparent p-0 text-white caret-emerald-400 outline-none placeholder:text-slate-600" />
  );
}

export function RunPanel({ r }: { r: Runner }) {
  const end = useRef<HTMLDivElement>(null) as RefObject<HTMLDivElement>;
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [r.output, r.status, r.ask]);
  if (!r.open) return null;
  const preview = PREVIEWED.has(r.lang), takesInput = REMOTE.has(r.lang);
  return (
    <section aria-label="Output" className="flex h-[42%] min-h-40 shrink-0 flex-col border-t border-white/10 bg-ink-900">
      <div className="flex h-9 shrink-0 items-center gap-3 border-b border-white/[0.06] px-3 text-[12px]">
        <span className="font-semibold text-slate-200">{preview ? 'Preview' : 'Output'}</span>
        {r.ask && <span role="status" className="text-emerald-400">Waiting for you to type an answer</span>}
        {r.running && !r.ask && <span className="flex items-center gap-1.5 text-slate-400"><Loader2 size={12} className="animate-spin" /> Running…</span>}
        {r.status && <span role="status" className={r.status.ok ? 'text-emerald-400' : 'text-amber-300'}>{r.status.text}</span>}
        {REMOTE.has(r.lang) && <span className="ml-auto hidden truncate text-slate-500 md:inline">Your code is sent to Compiler Explorer (godbolt.org) to run, so leave out private data.</span>}
        <button aria-label="Close output" onClick={() => r.setOpen(false)} className={`${REMOTE.has(r.lang) ? 'ml-auto md:ml-0' : 'ml-auto'} rounded p-1 text-slate-400 hover:bg-white/5 hover:text-white`}><X size={14} /></button>
      </div>
      <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
        {preview ? (
          r.page !== null && <iframe title="Preview" srcDoc={r.page} sandbox={r.lang === 'html' ? 'allow-scripts allow-modals allow-forms' : ''} className="h-full w-full flex-1 bg-white" />
        ) : (
          <pre tabIndex={0} className="min-h-0 min-w-0 flex-1 overflow-auto whitespace-pre p-3 font-mono text-[13px] leading-relaxed">
            {r.output.map((c, i) => <span key={i} className={COLOR[c.stream]}>{c.text}</span>)}
            {r.ask && <AnswerLine reply={r.ask.reply} />}
            {!r.running && r.status?.ok && r.output.length === 0 && <span className="text-slate-500">The program finished without printing anything.</span>}
            <div ref={end} />
          </pre>
        )}
        {takesInput && (
          <label className="flex h-20 shrink-0 flex-col border-t border-white/[0.06] sm:h-auto sm:w-56 sm:border-l sm:border-t-0">
            <span className="px-3 pt-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Input</span>
            <textarea ref={r.inputBox} value={r.input} onChange={(e) => r.setInput(e.target.value)} spellCheck={false} placeholder="What the program should read, one answer per line" className="min-h-0 flex-1 resize-none bg-transparent px-3 py-1.5 font-mono text-[13px] text-slate-200 outline-none placeholder:font-sans placeholder:text-slate-600" />
          </label>
        )}
      </div>
    </section>
  );
}
