import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlignCenter, AlignLeft, AlignRight, Bold, DollarSign, FileUp, Italic, PaintBucket, Percent, Redo2, Undo2 } from 'lucide-react';
import { useUndo, usePeers, useYMap, type Peer } from '../../hooks/useYMap';
import { addr, colName, computeSheet, display, FUNCTIONS, parseAddr, parseDelimited, shiftFormula, toDelimited, type NumFormat } from '../../lib/formula';
import { download, Sep, Swatches, Toolbar, ToolButton, type DocEditorProps } from './shared';

interface Cell { v: string; b?: boolean; i?: boolean; al?: 'left' | 'center' | 'right'; bg?: string; f?: NumFormat }
interface Shown { text: string; error?: boolean; numeric: boolean; cell: Cell }
/** Anchor (r, c) and the opposite corner (r2, c2). */
interface Sel { r: number; c: number; r2: number; c2: number }

const COLS = 26;
const BASE_ROWS = 100;
const MAX_ROWS = 1000;
const FILLS = ['#4c1d95', '#164e63', '#14532d', '#713f12', '#7f1d1d'];
/** Fills are stored as their dark-mode colour. Light mode shows a pale one, so text stays readable. */
const PALE: Record<string, string> = { '#4c1d95': '#ddd6fe', '#164e63': '#bdeffa', '#14532d': '#bbf0cd', '#713f12': '#fdeb9b', '#7f1d1d': '#fecaca' };
const fill = (c?: string) => (c && PALE[c] ? `light-dark(${PALE[c]}, ${c})` : c);
const clamp = (n: number, max: number) => Math.max(0, Math.min(max, n));
const box = (s: Sel) => ({ r1: Math.min(s.r, s.r2), r2: Math.max(s.r, s.r2), c1: Math.min(s.c, s.c2), c2: Math.max(s.c, s.c2) });

interface RowProps {
  r: number;
  data?: (Shown | undefined)[];
  /** Selected columns in this row, or -1 */
  c1: number; c2: number;
  active: number;
  edit: string | null;
  peers?: Peer[];
  onEdit: (text: string) => void;
}

const Row = memo(function Row({ r, data, c1, c2, active, edit, peers, onEdit }: RowProps) {
  return (
    <tr>
      <th scope="row" className={`sticky left-0 z-[1] border-b border-r border-fg/[0.07] text-center text-[11px] font-normal ${c1 >= 0 ? 'bg-ink-700 text-fg' : 'bg-ink-850 text-slate-500'}`}>{r + 1}</th>
      {Array.from({ length: COLS }, (_, c) => {
        const d = data?.[c];
        const peer = peers?.find((p) => p.at === addr(r, c));
        const isActive = c === active;
        return (
          <td key={c} data-r={r} data-c={c} title={peer ? `${peer.name} is here` : undefined}
            className={`relative h-[26px] overflow-hidden whitespace-nowrap border-b border-r border-fg/[0.06] px-1.5 text-[13px] ${d?.error ? 'text-rose-400' : 'text-slate-200'}`}
            style={{
              background: c >= c1 && c <= c2 && !isActive ? `color-mix(in srgb, var(--color-accent) 22%, ${fill(d?.cell.bg) ?? 'transparent'})` : fill(d?.cell.bg),
              fontWeight: d?.cell.b ? 600 : undefined, fontStyle: d?.cell.i ? 'italic' : undefined,
              textAlign: d?.cell.al ?? (d?.numeric ? 'right' : 'left'),
              boxShadow: isActive ? 'inset 0 0 0 2px var(--color-accent)' : peer ? `inset 0 0 0 2px ${peer.color}` : undefined,
            }}>
            {isActive && edit !== null
              ? <input autoFocus aria-label={`Edit ${addr(r, c)}`} value={edit} onChange={(e) => onEdit(e.target.value)} className="absolute inset-0 bg-ink-950 px-1.5 text-left text-[13px] text-fg outline-2 -outline-offset-2 outline-brand-500" />
              : d?.text}
          </td>
        );
      })}
    </tr>
  );
});

export default function SpreadsheetEditor({ doc, awareness, name, exportRef, push }: DocEditorProps) {
  const cellMap = useMemo(() => doc.getMap<Cell>('cells'), [doc]);
  const metaMap = useMemo(() => doc.getMap<number>('meta'), [doc]);
  const cells = useYMap(cellMap);
  const meta = useYMap(metaMap);
  const undo = useUndo([cellMap, metaMap]);
  const peers = usePeers(awareness);
  const rows = clamp(meta.rows ?? BASE_ROWS, MAX_ROWS);

  const [sel, setSel] = useState<Sel>({ r: 0, c: 0, r2: 0, c2: 0 });
  const [edit, setEditState] = useState<string | null>(null);
  /** Current even inside a blur that fires before the next render, so Escape is never undone by it. */
  const editing = useRef<string | null>(null);
  const setEdit = useCallback((v: string | null) => { editing.current = v; setEditState(v); }, []);
  /** Typing in the formula bar rather than in the cell. */
  const [bar, setBar] = useState(false);
  const grid = useRef<HTMLDivElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const dragging = useRef(false);
  /** The last copy from this sheet, so pasting it here keeps formulas. */
  const clip = useRef<{ text: string; r: number; c: number; cells: (Cell | undefined)[][] } | null>(null);
  const activeKey = addr(sel.r, sel.c);
  const area = box(sel);

  const computed = useMemo(() => computeSheet(Object.fromEntries(Object.entries(cells).map(([k, c]) => [k, String(c.v ?? '')]))), [cells]);
  // Reuse a row's data when nothing in it changed, so only edited rows re-render.
  const rowCache = useRef<Record<number, { sig: string; data: (Shown | undefined)[] }>>({});
  const rowData = useMemo(() => {
    const byRow: Record<number, (Shown | undefined)[]> = {};
    for (const [k, cell] of Object.entries(cells)) {
      const p = parseAddr(k);
      if (!p || p.c >= COLS) continue;
      const v = computed[k]!;
      (byRow[p.r] ??= Array(COLS).fill(undefined))[p.c] = { text: display(v.value, cell.f), error: v.error, numeric: typeof v.value === 'number', cell };
    }
    const next: typeof rowCache.current = {};
    for (const [r, data] of Object.entries(byRow)) {
      const sig = JSON.stringify(data), old = rowCache.current[Number(r)];
      next[Number(r)] = old?.sig === sig ? old : { sig, data };
    }
    return (rowCache.current = next);
  }, [cells, computed]);
  const peersByRow = useMemo(() => {
    const m: Record<number, Peer[]> = {};
    for (const p of peers) { const a = p.at ? parseAddr(p.at) : null; if (a) (m[a.r] ??= []).push(p); }
    return m;
  }, [peers]);

  useEffect(() => { awareness.setLocalStateField('at', activeKey); }, [awareness, activeKey]);
  useEffect(() => { grid.current?.focus(); }, []);
  useEffect(() => {
    grid.current?.querySelector(`td[data-r="${sel.r2}"][data-c="${sel.c2}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [sel.r2, sel.c2]);

  /** Change cells; a cell left with no text and no formatting is removed. */
  const write = useCallback((changes: [string, Partial<Cell>][]) => {
    undo.stopCapturing();
    doc.transact(() => {
      for (const [k, patch] of changes) {
        const next = { ...(cellMap.get(k) ?? { v: '' }), ...patch };
        for (const f of Object.keys(next) as (keyof Cell)[]) if (next[f] === undefined || next[f] === false) delete next[f];
        if (next.v === '' && Object.keys(next).length === 1) cellMap.delete(k); else cellMap.set(k, next);
      }
    });
  }, [doc, cellMap, undo]);

  const eachSelected = <T,>(fn: (r: number, c: number) => T): T[] => {
    const out: T[] = [];
    for (let r = area.r1; r <= area.r2; r++) for (let c = area.c1; c <= area.c2; c++) out.push(fn(r, c));
    return out;
  };
  const format = (patch: Partial<Cell>) => write(eachSelected((r, c) => [addr(r, c), patch]));
  const go = (r: number, c: number, extend = false) => {
    const r2 = clamp(r, rows - 1), c2 = clamp(c, COLS - 1);
    setSel((s) => (extend ? { ...s, r2, c2 } : { r: r2, c: c2, r2, c2 }));
  };
  const commit = (dr = 0, dc = 0) => {
    const text = editing.current;
    if (text !== null && text !== (cellMap.get(activeKey)?.v ?? '')) write([[activeKey, { v: text }]]);
    setEdit(null);
    if (dr || dc) go(sel.r + dr, sel.c + dc);
    grid.current?.focus({ preventScroll: true });
  };

  /** Write a block of text at (r, c), adding rows if needed. */
  const place = (block: string[][], r0: number, c0: number, styles?: (Cell | undefined)[][]) => {
    const height = Math.min(block.length, MAX_ROWS - r0);
    const changes: [string, Partial<Cell>][] = [];
    let cut = height < block.length;
    for (let r = 0; r < height; r++) block[r]!.forEach((v, c) => {
      if (c0 + c >= COLS) { cut = true; return; }
      changes.push([addr(r0 + r, c0 + c), styles ? { b: undefined, i: undefined, al: undefined, bg: undefined, f: undefined, ...styles[r]?.[c], v } : { v }]);
    });
    doc.transact(() => {
      if (r0 + height > rows) metaMap.set('rows', Math.min(MAX_ROWS, r0 + height + 20));
      write(changes);
    });
    if (cut) push(`Only the first ${COLS} columns and ${MAX_ROWS} rows fit`, 'warn');
    return height;
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const mod = e.ctrlKey || e.metaKey;
    if (edit !== null) {
      if (e.key === 'Enter') { e.preventDefault(); commit(e.shiftKey ? -1 : 1, 0); }
      else if (e.key === 'Tab') { e.preventDefault(); commit(0, e.shiftKey ? -1 : 1); }
      else if (e.key === 'Escape') { setEdit(null); grid.current?.focus({ preventScroll: true }); }
      return;
    }
    const arrows: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1], PageUp: [-20, 0], PageDown: [20, 0] };
    const a = arrows[e.key];
    if (a) { e.preventDefault(); if (e.shiftKey) go(sel.r2 + a[0], sel.c2 + a[1], true); else go(sel.r + a[0], sel.c + a[1]); }
    else if (e.key === 'Enter' || e.key === 'F2') { e.preventDefault(); setEdit(cells[activeKey]?.v ?? ''); }
    else if (e.key === 'Tab') { e.preventDefault(); go(sel.r, sel.c + (e.shiftKey ? -1 : 1)); }
    else if (e.key === 'Home') { e.preventDefault(); go(mod ? 0 : sel.r, 0); }
    else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); format({ v: '' }); }
    else if (mod && e.key.toLowerCase() === 'b') { e.preventDefault(); format({ b: !cells[activeKey]?.b }); }
    else if (mod && e.key.toLowerCase() === 'i') { e.preventDefault(); format({ i: !cells[activeKey]?.i }); }
    else if (mod && e.key.toLowerCase() === 'a') { e.preventDefault(); setSel({ r: 0, c: 0, r2: rows - 1, c2: COLS - 1 }); }
    else if (mod && e.key.toLowerCase() === 'd') {
      e.preventDefault(); // fill down from the top row of the selection
      write(eachSelected((r, c): [string, Partial<Cell>] => {
        const top = cells[addr(area.r1, c)];
        return [addr(r, c), { ...top, v: shiftFormula(top?.v ?? '', r - area.r1, 0) }];
      }));
    }
    else if (e.key.length === 1 && !mod && !e.altKey) { e.preventDefault(); setEdit(e.key); }
  };

  const onCopy = (e: React.ClipboardEvent, cut = false) => {
    if (edit !== null) return;
    e.preventDefault();
    const lastRow = Math.min(area.r2, Math.max(area.r1, ...Object.keys(rowData).map(Number)));
    const rs = Array.from({ length: lastRow - area.r1 + 1 }, (_, i) => area.r1 + i), cs = Array.from({ length: area.c2 - area.c1 + 1 }, (_, i) => area.c1 + i);
    const text = toDelimited(rs.map((r) => cs.map((c) => rowData[r]?.data[c]?.text ?? '')), '\t');
    e.clipboardData.setData('text/plain', text);
    clip.current = { text, r: area.r1, c: area.c1, cells: rs.map((r) => cs.map((c) => cells[addr(r, c)])) };
    if (cut) format({ v: '' });
  };
  const onPaste = (e: React.ClipboardEvent) => {
    if (edit !== null) return;
    e.preventDefault();
    const text = e.clipboardData.getData('text/plain');
    if (!text && !clip.current) return;
    const own = clip.current && clip.current.text === text.replace(/\r\n/g, '\n') ? clip.current : null;
    const block = own
      ? own.cells.map((row) => row.map((c) => shiftFormula(c?.v ?? '', area.r1 - own.r, area.c1 - own.c)))
      : parseDelimited(text, '\t');
    place(block, area.r1, area.c1, own?.cells);
    setSel({ r: area.r1, c: area.c1, r2: clamp(area.r1 + block.length - 1, MAX_ROWS - 1), c2: clamp(area.c1 + Math.max(...block.map((b) => b.length)) - 1, COLS - 1) });
  };

  const importCsv = async (f: File) => {
    const n = place(parseDelimited(await f.text(), ','), sel.r, sel.c);
    push(`Imported ${n} rows at ${activeKey}`);
  };

  useEffect(() => {
    exportRef.current = () => {
      const last = Math.max(-1, ...Object.keys(rowData).map(Number));
      const table = Array.from({ length: last + 1 }, (_, r) => Array.from({ length: COLS }, (_, c) => {
        const v = computed[addr(r, c)]?.value;
        return v === undefined ? '' : display(v);
      }));
      const width = Math.max(1, ...table.map((row) => row.reduce((n, v, c) => (v === '' ? n : c + 1), 0)));
      download(name, 'csv', '\uFEFF' + toDelimited(table.map((row) => row.slice(0, width)), ','), 'text/csv');
    };
    return () => { exportRef.current = null; };
  }, [exportRef, name, rowData, computed]);

  const cellAt = (e: React.PointerEvent | React.MouseEvent) => {
    const td = (e.target as HTMLElement).closest('td');
    return td ? { r: Number(td.dataset.r), c: Number(td.dataset.c) } : null;
  };
  const resize = (c: number, e: React.PointerEvent) => {
    e.preventDefault(); e.stopPropagation();
    const start = e.clientX, w0 = meta[`w${c}`] ?? 104;
    const move = (ev: PointerEvent) => metaMap.set(`w${c}`, Math.max(40, Math.min(600, w0 + ev.clientX - start)));
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const picked = area.r1 !== area.r2 || area.c1 !== area.c2
    ? Object.entries(computed).flatMap(([k, v]) => {
      const p = parseAddr(k)!;
      return typeof v.value === 'number' && p.r >= area.r1 && p.r <= area.r2 && p.c >= area.c1 && p.c <= area.c2 ? [v.value] : [];
    }) : [];
  const total = picked.reduce((a, b) => a + b, 0);
  const cur = cells[activeKey];
  const width = (c: number) => meta[`w${c}`] ?? 104;

  return (
    <>
      <Toolbar>
        <ToolButton title="Undo (Ctrl+Z)" onClick={() => undo.undo()}><Undo2 size={16} /></ToolButton>
        <ToolButton title="Redo (Ctrl+Y)" onClick={() => undo.redo()}><Redo2 size={16} /></ToolButton>
        <Sep />
        <ToolButton title="Bold (Ctrl+B)" active={cur?.b} onClick={() => format({ b: !cur?.b })}><Bold size={16} /></ToolButton>
        <ToolButton title="Italic (Ctrl+I)" active={cur?.i} onClick={() => format({ i: !cur?.i })}><Italic size={16} /></ToolButton>
        <Sep />
        <ToolButton title="Align left" active={cur?.al === 'left'} onClick={() => format({ al: 'left' })}><AlignLeft size={16} /></ToolButton>
        <ToolButton title="Align centre" active={cur?.al === 'center'} onClick={() => format({ al: 'center' })}><AlignCenter size={16} /></ToolButton>
        <ToolButton title="Align right" active={cur?.al === 'right'} onClick={() => format({ al: 'right' })}><AlignRight size={16} /></ToolButton>
        <Sep />
        <ToolButton title="Two decimals" active={cur?.f === 'num'} onClick={() => format({ f: cur?.f === 'num' ? undefined : 'num' })}>.00</ToolButton>
        <ToolButton title="Currency" active={cur?.f === 'cur'} onClick={() => format({ f: cur?.f === 'cur' ? undefined : 'cur' })}><DollarSign size={15} /></ToolButton>
        <ToolButton title="Percent" active={cur?.f === 'pct'} onClick={() => format({ f: cur?.f === 'pct' ? undefined : 'pct' })}><Percent size={15} /></ToolButton>
        <Sep />
        <Swatches label="Fill" colors={FILLS} show={fill} value={cur?.bg} onPick={(bg) => format({ bg })} />
        <ToolButton title="Clear fill" onClick={() => format({ bg: undefined })}><PaintBucket size={15} /></ToolButton>
        <Sep />
        <ToolButton title="Import CSV at the selected cell" onClick={() => file.current?.click()}><FileUp size={16} /> Import CSV</ToolButton>
        <input ref={file} type="file" accept=".csv,text/csv" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) importCsv(f); e.target.value = ''; }} />
      </Toolbar>
      <div className="flex shrink-0 items-center border-b border-fg/[0.06] bg-ink-900/60 text-[13px]">
        <span className="w-20 border-r border-fg/[0.06] py-1.5 text-center font-mono text-slate-400">{activeKey}</span>
        <input
          aria-label="Cell contents" value={edit ?? cur?.v ?? ''} placeholder="Type a value, or a formula like =SUM(A1:A10)"
          title={`Functions: ${FUNCTIONS.join(', ')}`}
          onChange={(e) => setEdit(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); commit(e.key === 'Enter' ? 1 : 0, e.key === 'Tab' ? 1 : 0); } else if (e.key === 'Escape') { setEdit(null); setBar(false); grid.current?.focus(); } }}
          onFocus={() => setBar(true)} onBlur={() => { if (editing.current !== null) commit(); setBar(false); }}
          className="min-w-0 flex-1 bg-transparent px-3 py-1.5 font-mono text-slate-100 outline-none placeholder:font-sans placeholder:text-slate-600"
        />
      </div>
      <div
        ref={grid} tabIndex={0} role="grid" aria-label="Spreadsheet" className="min-h-0 flex-1 select-none overflow-auto bg-ink-900 outline-none"
        onKeyDown={onKeyDown} onCopy={onCopy} onCut={(e) => onCopy(e, true)} onPaste={onPaste}
        onPointerDown={(e) => {
          const at = cellAt(e);
          if (!at || e.button !== 0 || (e.target as HTMLElement).tagName === 'INPUT') return;
          e.preventDefault();
          if (edit !== null) commit();
          grid.current?.focus({ preventScroll: true });
          dragging.current = true;
          window.addEventListener('pointerup', () => { dragging.current = false; }, { once: true });
          go(at.r, at.c, e.shiftKey);
        }}
        onPointerOver={(e) => { const at = dragging.current && cellAt(e); if (at) go(at.r, at.c, true); }}
        onDoubleClick={(e) => { if (cellAt(e) && edit === null) setEdit(cur?.v ?? ''); }}
      >
        <table className="table-fixed border-separate border-spacing-0" style={{ width: 48 + Array.from({ length: COLS }, (_, c) => width(c)).reduce((a, b) => a + b, 0) }}>
          <colgroup><col style={{ width: 48 }} />{Array.from({ length: COLS }, (_, c) => <col key={c} style={{ width: width(c) }} />)}</colgroup>
          <thead>
            <tr>
              <th className="sticky left-0 top-0 z-[3] h-[26px] border-b border-r border-fg/[0.07] bg-ink-850" />
              {Array.from({ length: COLS }, (_, c) => (
                <th key={c} scope="col" onClick={() => setSel({ r: 0, c, r2: rows - 1, c2: c })}
                  className={`sticky top-0 z-[2] h-[26px] border-b border-r border-fg/[0.07] text-[11px] font-normal ${c >= area.c1 && c <= area.c2 ? 'bg-ink-700 text-fg' : 'bg-ink-850 text-slate-500'}`}>
                  {colName(c)}
                  <span onPointerDown={(e) => resize(c, e)} onClick={(e) => e.stopPropagation()} className="absolute inset-y-0 right-0 w-1.5 cursor-col-resize hover:bg-brand-500" />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: rows }, (_, r) => {
              const inside = r >= area.r1 && r <= area.r2;
              return <Row key={r} r={r} data={rowData[r]?.data} c1={inside ? area.c1 : -1} c2={inside ? area.c2 : -1} active={r === sel.r ? sel.c : -1} edit={r === sel.r && !bar ? edit : null} peers={peersByRow[r]} onEdit={setEdit} />;
            })}
          </tbody>
        </table>
        {rows < MAX_ROWS && <button onClick={() => metaMap.set('rows', Math.min(MAX_ROWS, rows + 100))} className="sticky left-0 m-3 rounded-lg border border-fg/10 px-3 py-1.5 text-[13px] text-slate-300 hover:bg-fg/5">Add 100 rows</button>}
      </div>
      <div className="flex h-7 shrink-0 items-center justify-end gap-4 border-t border-fg/[0.06] bg-ink-900/80 px-4 text-[12px] text-slate-400">
        {picked.length > 0 && <><span>Sum {display(total)}</span><span>Average {display(total / picked.length)}</span><span>Count {picked.length}</span></>}
      </div>
    </>
  );
}
