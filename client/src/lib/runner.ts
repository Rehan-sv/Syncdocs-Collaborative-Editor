/**
 * Runs code from the code editor, never on the SyncDocs server. JavaScript, TypeScript, Python and SQL run in
 * a worker inside a sandboxed frame: it has its own empty origin, so it cannot reach this site's data
 * or cookies, and it can always be stopped. Java and C++ need a real compiler, so they go to Compiler Explorer.
 */
export type Stream = 'out' | 'err' | 'info';
/** An answer typed by the person, or null for "no more input". */
export type Answer = string | null;
export interface RunHandlers {
  write: (text: string, stream: Stream) => void;
  /** The program is waiting for a line. Call reply once. */
  ask: (reply: (line: Answer) => void) => void;
  done: (summary: string, ok: boolean) => void;
}
export interface Run { stop: () => void }

const PYODIDE = 'https://cdn.jsdelivr.net/pyodide/v314.0.8/full/';
const SQLJS = 'https://cdn.jsdelivr.net/npm/sql.js@1.17.0/dist/';
const TIME_LIMIT = 30_000;

/** Shared by every worker: collects output and sends it in batches, up to a limit. */
const PRELUDE = `
let buf = [], size = 0, total = 0, last = 0, cut = false;
const flush = () => { if (buf.length) { postMessage({ t: 'write', parts: buf }); buf = []; size = 0; } last = Date.now(); };
const write = (text, stream) => {
  if (cut || !text) return;
  total += text.length;
  if (total > 200000) { cut = true; buf.push(['\\n[Output stopped: too long]\\n', 'info']); flush(); return; }
  const prev = buf[buf.length - 1];
  if (prev && prev[1] === stream) prev[0] += text; else buf.push([text, stream]);
  size += text.length;
  if (size > 8000 || Date.now() - last > 50) flush();
};
const finish = (ok, note) => { flush(); postMessage({ t: 'done', ok, note }); };
// For code that cannot pause: ask, then wait to be ended. The program starts again with the answer added,
// and the page hides what was already printed.
const askAndRestart = () => { flush(); postMessage({ t: 'need', restart: true }); for (;;) {} };
`;

const JS_WORKER = `
const show = (v, depth = 0, seen = []) => {
  if (typeof v === 'string') return depth ? JSON.stringify(v) : v;
  if (typeof v === 'function') return '[Function ' + (v.name || 'anonymous') + ']';
  if (typeof v === 'bigint') return v + 'n';
  if (typeof v !== 'object' || v === null) return Object.is(v, -0) ? '-0' : String(v);
  if (v instanceof Error) return v.stack && v.stack.includes(v.message) ? clean(v.stack) : String(v);
  if (seen.includes(v)) return '[Circular]';
  if (v instanceof Date) return isNaN(v) ? 'Invalid Date' : v.toISOString();
  if (v instanceof RegExp) return String(v);
  if (v instanceof Promise) return 'Promise {}';
  if (depth > 4) return Array.isArray(v) ? '[Array]' : '[Object]';
  const s = [...seen, v], go = (x) => show(x, depth + 1, s);
  const wrap = (open, items, close) => {
    if (!items.length) return open + close;
    const one = open + ' ' + items.join(', ') + ' ' + close;
    if (one.length <= 72 && !one.includes('\\n')) return one;
    const pad = '  '.repeat(depth + 1);
    return open + '\\n' + pad + items.join(',\\n' + pad) + '\\n' + '  '.repeat(depth) + close;
  };
  if (Array.isArray(v) || ArrayBuffer.isView(v) && !(v instanceof DataView)) { const a = Array.from(v), items = a.slice(0, 200).map(go); if (a.length > 200) items.push('… ' + (a.length - 200) + ' more'); return wrap('[', items, ']'); }
  if (v instanceof Map) return 'Map(' + v.size + ') ' + wrap('{', [...v].map(([k, x]) => go(k) + ' => ' + go(x)), '}');
  if (v instanceof Set) return 'Set(' + v.size + ') ' + wrap('{', [...v].map(go), '}');
  const cls = v.constructor && v.constructor !== Object && v.constructor.name;
  return (cls ? cls + ' ' : '') + wrap('{', Object.keys(v).slice(0, 200).map((k) => (/^[\\w$]+$/.test(k) ? k : JSON.stringify(k)) + ': ' + go(v[k])), '}');
};
let offset = 0;
const clean = (stack) => stack.split('\\n').filter((l) => !/^\\s+at /.test(l) || /<anonymous>:\\d+:\\d+\\)?$/.test(l))
  .map((l) => l.replace(/\\(?(?:eval at [^,]*, )?<anonymous>:(\\d+):(\\d+)\\)?$/, (_, a, b) => '(line ' + (a - offset) + ':' + b + ')').replace(/^\\s+at eval /, '    at ')).join('\\n');
const log = (stream) => (...a) => {
  if (typeof a[0] === 'string' && /%[sdifoOjc]/.test(a[0]) && a.length > 1) {
    let i = 1; const f = a[0].replace(/%[sdifoOjc%]/g, (m) => m === '%%' ? '%' : i >= a.length ? m : m === '%c' ? (i++, '') : m === '%d' || m === '%i' ? String(parseInt(a[i++])) : m === '%f' ? String(parseFloat(a[i++])) : show(a[i++]));
    a = [f, ...a.slice(i)];
  }
  write(a.map((x) => show(x)).join(' ') + '\\n', stream);
};
const table = (d) => {
  if (typeof d !== 'object' || d === null) return log('out')(d);
  const rows = Object.entries(d), cols = [...new Set(rows.flatMap(([, r]) => typeof r === 'object' && r ? Object.keys(r) : ['Value']))];
  write(grid(['', ...cols], rows.map(([k, r]) => [k, ...cols.map((c) => typeof r === 'object' && r ? (c in r ? show(r[c], 1) : '') : show(r, 1))])), 'out');
};
const counts = {}, times = {};
Object.assign(console, { log: log('out'), info: log('out'), debug: log('out'), warn: log('err'), error: log('err'), trace: log('err'), dir: (v) => log('out')(v), table, clear() {},
  assert: (c, ...a) => { if (!c) log('err')('Assertion failed:', ...a); }, group: log('out'), groupEnd() {},
  count: (k = 'default') => log('out')(k + ': ' + (counts[k] = (counts[k] || 0) + 1)), time: (k = 'default') => { times[k] = performance.now(); },
  timeEnd: (k = 'default') => log('out')(k + ': ' + (performance.now() - times[k]).toFixed(2) + ' ms') });

// The program is over when its code, timers and downloads are all finished
let pending = 0, main = false, failed = false, ended = false;
const check = () => { if (main && pending === 0) setTimeout(() => { if (main && pending === 0 && !ended) { ended = true; finish(!failed); } }, 20); };
const timers = new Set(), T = setTimeout, CT = clearTimeout, I = setInterval, CI = clearInterval, F = self.fetch;
const fail = (e) => { failed = true; write((e instanceof Error ? clean(e.stack || String(e)) : 'Uncaught ' + show(e, 1)) + '\\n', 'err'); };
const drop = (id) => { if (timers.delete(id)) { pending--; check(); } };
const user = {
  setTimeout: (fn, ms, ...a) => { const id = T(() => { try { fn(...a); } catch (e) { fail(e); } drop(id); }, ms); timers.add(id); pending++; return id; },
  setInterval: (fn, ms, ...a) => { const id = I(() => { try { fn(...a); } catch (e) { fail(e); CI(id); drop(id); } }, ms); timers.add(id); pending++; return id; },
  clearTimeout: (id) => { CT(id); drop(id); }, clearInterval: (id) => { CI(id); drop(id); },
  fetch: (...a) => { pending++; return F(...a).finally(() => T(() => { pending--; check(); }, 20)); },
};
self.addEventListener('unhandledrejection', (e) => { e.preventDefault(); fail(e.reason); });

onmessage = async ({ data }) => {
  const answers = data.answers.slice();
  let seed = data.seed; // the same "random" numbers after a restart, or a guessing game would change its number
  Math.random = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  user.prompt = (q) => { if (q !== undefined) write(String(q) + (/\\s$/.test(q) ? '' : ' '), 'out'); if (!answers.length) askAndRestart(); const l = answers.shift(); write((l ?? '') + '\\n', 'info'); return l; };
  user.alert = (m) => log('out')(m);
  user.require = (n) => { throw new Error('Packages are not available here: "' + n + '"'); };
  user.module = { exports: {} }; user.exports = user.module.exports;
  postMessage({ t: 'started' });
  try {
    const AsyncFunction = (async () => {}).constructor;
    const probe = await new AsyncFunction('return new Error("x").stack')(); const m = probe.match(/<anonymous>:(\\d+)/); offset = m ? m[1] - 1 : 2;
    await new AsyncFunction(...Object.keys(user), data.code)(...Object.values(user));
  } catch (e) { fail(e); }
  main = true; check();
};
`;

const GRID = `
const grid = (head, rows) => {
  const cells = [head, ...rows].map((r) => r.map((c) => String(c).replace(/\\n/g, ' ')));
  const w = head.map((_, i) => Math.min(60, Math.max(...cells.map((r) => (r[i] ?? '').length))));
  const line = (r) => '| ' + r.map((c, i) => (c.length > 60 ? c.slice(0, 59) + '…' : c).padEnd(w[i])).join(' | ') + ' |\\n';
  return line(cells[0]) + '|' + w.map((n) => '-'.repeat(n + 2)).join('|') + '|\\n' + cells.slice(1).map(line).join('');
};
`;

const PY_INPUT = `
import io, sys
from pyodide.ffi import run_sync
from _syncdocs import line
class _Typed(io.TextIOBase):
    encoding = 'utf-8'
    def readable(self): return True
    def readline(self, size=-1):
        sys.stdout.flush()
        return run_sync(line())
    def read(self, size=-1):
        out = ''
        while (text := self.readline()): out += text
        return out
    def readlines(self, hint=-1): return self.read().splitlines(True)
sys.stdin = _Typed()
`;

const PY_WORKER = `
let reply;
onmessage = async ({ data }) => {
  if ('answer' in data) { reply(data.answer); return; }
  let py;
  try {
    write('Starting Python… the first time takes a few seconds.\\n', 'info'); flush();
    const { loadPyodide } = await import('${PYODIDE}pyodide.mjs');
    py = await loadPyodide({ indexURL: '${PYODIDE}' });
    await py.loadPackagesFromImports(data.code, { messageCallback() {}, errorCallback() {} });
  } catch (e) { write('Python could not be loaded. Check your internet connection and try again.\\n' + e.message + '\\n', 'err'); return finish(false); }
  const answers = data.answers.slice();
  py.setStdin({ stdin: () => { if (!answers.length) askAndRestart(); const l = answers.shift(); write((l ?? '') + '\\n', 'info'); return l === null ? undefined : l; } });
  const sink = (stream) => { const d = new TextDecoder(); return { write: (b) => { write(d.decode(b, { stream: true }), stream); return b.length; } }; };
  py.setStdout(sink('out')); py.setStderr(sink('err'));
  // Newer browsers can really pause Python; the others use the restart above
  if (!data.noPause && await py.runPythonAsync('from pyodide.ffi import can_run_sync; can_run_sync()')) {
    py.registerJsModule('_syncdocs', { line: () => new Promise((resolve) => {
      reply = (l) => { write((l ?? '') + '\\n', 'info'); flush(); resolve(l === null ? '' : l + '\\n'); };
      flush(); postMessage({ t: 'need' });
    }) });
    py.runPython(${JSON.stringify(PY_INPUT)});
  }
  postMessage({ t: 'started' });
  try {
    await py.runPythonAsync(data.code, { filename: 'main.py', globals: py.toPy({ __name__: '__main__' }) });
    py.runPython('import sys; sys.stdout.flush(); sys.stderr.flush()');
    finish(true);
  } catch (e) {
    const text = String(e.message), at = text.indexOf('  File "main.py"');
    if (/^SystemExit(: ?(0|None)?)?$/m.test(text)) return finish(true);
    write((at > 0 ? 'Traceback (most recent call last):\\n' + text.slice(at) : text).trimEnd() + '\\n', 'err');
    finish(false);
  }
};
`;

const SQL_WORKER = `
onmessage = async ({ data }) => {
  let db;
  try {
    importScripts('${SQLJS}sql-wasm.js');
    db = new (await initSqlJs({ locateFile: (f) => '${SQLJS}' + f })).Database();
  } catch (e) { write('The database could not be loaded. Check your internet connection and try again.\\n', 'err'); return finish(false); }
  postMessage({ t: 'started' });
  let ok = true, shown = 0;
  try {
    for (const st of db.iterateStatements(data.code)) {
      const rows = []; let more = 0;
      while (st.step()) { if (rows.length < 500) rows.push(st.get().map((v) => v === null ? 'NULL' : v instanceof Uint8Array ? '[blob]' : v)); else more++; }
      const cols = st.getColumnNames();
      if (cols.length) { write((shown++ ? '\\n' : '') + grid(cols, rows) + (more ? '… ' + more + ' more rows\\n' : ''), 'out'); }
      else { const n = db.getRowsModified(); if (/^\\s*(insert|update|delete)/i.test(st.getSQL().replace(/^(\\s|--.*\\n|\\/\\*[\\s\\S]*?\\*\\/)*/, ''))) write(n + ' row' + (n === 1 ? '' : 's') + ' changed\\n', 'info'); }
    }
  } catch (e) { ok = false; write('Error: ' + e.message + '\\n', 'err'); }
  finish(ok);
};
`;

const FRAME = `<script>
let w;
onmessage = ({ data }) => {
  if (w) { w.postMessage(data); return; }
  // Python needs a module worker, which a frame without an origin can only start from a data: address
  w = data.module ? new Worker('data:text/javascript;charset=utf-8,' + encodeURIComponent(data.worker), { type: 'module' })
    : new Worker(URL.createObjectURL(new Blob([data.worker], { type: 'text/javascript' })));
  w.onmessage = (e) => parent.postMessage(e.data, '*');
  w.onerror = (e) => { e.preventDefault(); parent.postMessage({ t: 'crash', text: e.message || 'The program could not start' }, '*'); };
  w.postMessage(data.job);
};
</scr` + `ipt>`;

const seconds = (ms: number) => (ms < 1000 ? `${Math.max(1, Math.round(ms))} ms` : `${(ms / 1000).toFixed(1)} s`);

interface FrameOptions { module?: boolean; noPause?: boolean }
function runInFrame(worker: string, code: string, h: RunHandlers, opts: FrameOptions = {}): Run {
  const answers: Answer[] = [], seed = Math.floor(Math.random() * 2 ** 31);
  let shown = 0; // characters on screen, to hide the repeat after a restart
  let current: Run;
  let over = false;
  const start = () => {
    let skip = shown;
    current = oneFrame(worker, { code, answers, seed, noPause: opts.noPause }, Boolean(opts.module), {
      write: (text, stream) => {
        const fresh = text.slice(skip);
        skip -= text.length - fresh.length;
        if (fresh) { shown += fresh.length; h.write(fresh, stream); }
      },
      ask: h.ask,
      done: (s, ok) => { if (!over) { over = true; h.done(s, ok); } },
    }, () => h.ask((line) => { if (!over) { answers.push(line); start(); } }));
  };
  start();
  return { stop: () => { current.stop(); if (!over) { over = true; h.done('Stopped', false); } } };
}

function oneFrame(worker: string, job: object, module: boolean, h: RunHandlers, restart: () => void): Run {
  const frame = document.createElement('iframe');
  frame.setAttribute('sandbox', 'allow-scripts');
  frame.style.display = 'none';
  frame.srcdoc = FRAME;
  let over = false;
  let began = performance.now();
  // Covers downloading Python too; replaced by the real limit when the program starts
  let limit = window.setTimeout(() => end('Stopped: it took too long to load', false), 90_000);
  const close = () => {
    over = true;
    clearTimeout(limit);
    window.removeEventListener('message', on);
    frame.remove(); // also ends the worker, even in an endless loop
  };
  const end = (summary: string, ok: boolean) => { if (!over) { close(); h.done(summary, ok); } };
  const startLimit = () => {
    clearTimeout(limit);
    limit = window.setTimeout(() => end(`Stopped after ${TIME_LIMIT / 1000} seconds. Is there an endless loop?`, false), TIME_LIMIT);
  };
  const on = (e: MessageEvent) => {
    if (e.source !== frame.contentWindow || typeof e.data !== 'object' || e.data === null) return;
    const m = e.data;
    if (m.t === 'started') {
      began = performance.now();
      startLimit();
    } else if (m.t === 'need') {
      if (m.restart) { close(); restart(); return; }
      const asked = performance.now();
      clearTimeout(limit); // thinking time does not count
      h.ask((line) => {
        if (over) return;
        began += performance.now() - asked;
        startLimit();
        frame.contentWindow?.postMessage({ answer: line }, '*');
      });
    } else if (m.t === 'write' && Array.isArray(m.parts)) {
      for (const [text, stream] of m.parts) h.write(String(text), stream === 'err' || stream === 'info' ? stream : 'out');
    } else if (m.t === 'crash') { h.write(`${String(m.text)}\n`, 'err'); end('Stopped by an error', false); }
    else if (m.t === 'done') {
      if (m.note) h.write(`${String(m.note)}\n`, 'info');
      end(m.ok ? `Finished in ${seconds(performance.now() - began)}` : 'Stopped by an error', Boolean(m.ok));
    }
  };
  window.addEventListener('message', on);
  frame.onload = () => frame.contentWindow?.postMessage({ worker, module, job }, '*');
  document.body.append(frame);
  return { stop: () => end('Stopped', false) };
}

interface CompilerReply {
  code: number; didExecute?: boolean; timedOut?: boolean; truncated?: boolean; execTime?: number;
  stdout?: { text: string }[]; stderr?: { text: string }[]; buildResult?: { code: number; stderr?: { text: string }[]; stdout?: { text: string }[] };
}
const lines = (l?: { text: string }[]) => (l?.length ? `${l.map((x) => x.text).join('\n')}\n`.replace(/\x1b\[[0-9;]*[A-Za-z]/g, '') : '');

function runRemote(compiler: string, lang: string, args: string, source: string, stdin: string, h: RunHandlers): Run {
  const ctl = new AbortController();
  let over = false;
  const end = (summary: string, ok: boolean) => { if (!over) { over = true; clearTimeout(limit); h.done(summary, ok); } };
  const limit = window.setTimeout(() => { ctl.abort(); end('Stopped: no answer after 45 seconds', false); }, 45_000);
  h.write('Compiling…\n', 'info');
  (async () => {
    try {
      const res = await fetch(`https://godbolt.org/api/compiler/${compiler}/compile`, {
        method: 'POST', signal: ctl.signal, credentials: 'omit', referrerPolicy: 'no-referrer',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ source, lang, allowStoreCodeDebug: false, options: { userArguments: args, executeParameters: { args: [], stdin }, compilerOptions: { executorRequest: true }, filters: { execute: true } } }),
      });
      if (over) return;
      if (res.status === 429) { end('The compiler service is busy. Wait a minute and try again.', false); return; }
      if (!res.ok) throw new Error(String(res.status));
      const r = (await res.json()) as CompilerReply;
      if (over) return;
      if (r.buildResult && r.buildResult.code !== 0) { h.write(lines(r.buildResult.stderr) || lines(r.buildResult.stdout), 'err'); end('Could not compile', false); return; }
      const warnings = lines(r.buildResult?.stderr);
      if (warnings) h.write(warnings, 'info');
      h.write(lines(r.stdout), 'out');
      h.write(lines(r.stderr), 'err');
      if (r.truncated) h.write('[Output stopped: too long]\n', 'info');
      if (r.timedOut) end('Stopped: the program ran for too long', false);
      else end(r.code === 0 ? `Finished in ${seconds(r.execTime ?? 0)}` : `Ended with exit code ${r.code}`, r.code === 0);
    } catch {
      end('Could not reach the compiler service. Check your internet connection.', false);
    }
  })();
  return { stop: () => { ctl.abort(); end('Stopped', false); } };
}

/** Languages with text output. The rest are either previewed or cannot run. */
export const RUNNABLE = new Set(['javascript', 'typescript', 'python', 'java', 'cpp', 'sql', 'json']);
/** These leave the browser to be compiled, which the editor says next to the output. */
export const REMOTE = new Set(['java', 'cpp']);
/** Whether a program sent away to run reads input. It cannot pause there, so it is asked for up front. */
export const readsInput = (lang: string, code: string) => {
  const bare = code.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
  return lang === 'java' ? /\bSystem\s*\.\s*in\b|\bSystem\s*\.\s*console\s*\(|\bIO\s*\.\s*readln\b/.test(bare) : lang === 'cpp' && /\b(cin|w?scanf|scanf_s|getchar|getc|fgetc|fgets|gets|stdin)\b/.test(bare);
};
export const PREVIEWED = new Set(['html', 'css', 'markdown']);

/** `input` is only for the languages that are sent away; the others ask while they run. */
export function runCode(lang: string, code: string, input: string, h: RunHandlers): Run {
  switch (lang) {
    case 'javascript':
    case 'typescript': {
      let stopped = false;
      let inner: Run | undefined;
      import('sucrase').then(({ transform }) => {
        if (stopped) return;
        let js: string;
        try { js = transform(code, { transforms: [...(lang === 'typescript' ? ['typescript' as const] : []), 'jsx', 'imports'], production: true }).code; }
        catch (e) { h.write(`${(e as Error).message}\n`, 'err'); h.done('Stopped by an error', false); return; }
        inner = runInFrame(PRELUDE + GRID + JS_WORKER, js, h);
      }, () => { if (!stopped) h.done('Could not load the runner. Refresh the page and try again.', false); });
      return { stop: () => { if (inner) inner.stop(); else if (!stopped) h.done('Stopped', false); stopped = true; } };
    }
    case 'python': return runInFrame(PRELUDE + PY_WORKER, code, h, { module: true });
    case 'sql': return runInFrame(PRELUDE + GRID + SQL_WORKER, code, h);
    // One file named by the service, so a public class of any name has to be allowed: "public" becomes spaces
    case 'java': return runRemote('java2100', 'java', '', code.replace(/((?:^|[;}])[ \t]*)public(?=\s+(?:(?:final|abstract|sealed|strictfp)\s+)*(?:class|interface|enum|record)\b)/gm, '$1      '), input, h);
    case 'cpp': return runRemote('g142', 'c++', '-O1 -std=c++20 -Wall', code, input, h);
    default: {
      try { h.write(`${JSON.stringify(JSON.parse(code), null, 2)}\n`, 'out'); h.done('Valid JSON', true); }
      catch (e) { h.write(`${(e as Error).message}\n`, 'err'); h.done('Not valid JSON', false); }
      return { stop() {} };
    }
  }
}

const esc = (s: string) => s.replace(/<\/style/gi, '<\\/style');
/** A page to show in a sandboxed frame. */
export async function previewPage(lang: string, code: string): Promise<string> {
  if (lang === 'html') return code;
  const base = 'body{font:16px/1.6 system-ui,sans-serif;margin:24px;color:#111}';
  if (lang === 'css') {
    return `<!doctype html><style>${base}</style><style>${esc(code)}</style><h1>Heading</h1><h2>Smaller heading</h2><p>A paragraph with <a href="#">a link</a>, <strong>bold</strong> and <em>italic</em> text.</p>
<button class="btn button">Button</button> <input placeholder="Text box"><ul><li>First item</li><li>Second item</li></ul><div class="card box container"><p>A div with the classes card, box and container</p></div>
<table><tr><th>Name</th><th>Score</th></tr><tr><td>Ada</td><td>10</td></tr></table>`;
  }
  const { marked } = await import('marked');
  return `<!doctype html><style>${base}pre{background:#f3f4f6;padding:12px;border-radius:8px;overflow:auto}code{font-family:ui-monospace,monospace}blockquote{border-left:3px solid #ccc;margin-left:0;padding-left:16px;color:#555}table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:6px 10px}img{max-width:100%}</style>${await marked.parse(code)}`;
}
