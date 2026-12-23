/** Spreadsheet formulas: parsing, evaluation and reference shifting. No DOM or Yjs here. */
export type Value = number | string | boolean;
export interface CellRef { r: number; c: number }

class FormulaError extends Error {}
const fail = (code: string): never => { throw new FormulaError(code); };

export const colName = (c: number): string => (c >= 26 ? colName(Math.floor(c / 26) - 1) : '') + String.fromCharCode(65 + (c % 26));
export const addr = (r: number, c: number) => colName(c) + (r + 1);
export function parseAddr(a: string): CellRef | null {
  const m = /^\$?([A-Z]{1,2})\$?([1-9]\d{0,4})$/i.exec(a);
  if (!m) return null;
  const c = [...m[1]!.toUpperCase()].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
  return { r: Number(m[2]) - 1, c };
}

type Tok = { t: 'num' | 'str' | 'ref' | 'name' | 'op'; v: string };
const TOKEN = /\s+|(\d+\.?\d*(?:e[+-]?\d+)?|\.\d+(?:e[+-]?\d+)?)|"((?:[^"]|"")*)"|(\$?[A-Za-z]{1,2}\$?[1-9]\d{0,4})(?![\w(])|([A-Za-z_]\w*)|(<=|>=|<>|[-+*/^&=<>(),:;%])/giy;

function tokenize(src: string): Tok[] {
  const out: Tok[] = [];
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < src.length) {
    const m = TOKEN.exec(src);
    if (!m) return fail('#ERROR!');
    if (m[1] !== undefined) out.push({ t: 'num', v: m[1] });
    else if (m[2] !== undefined) out.push({ t: 'str', v: m[2].replace(/""/g, '"') });
    else if (m[3] !== undefined) out.push({ t: 'ref', v: m[3] });
    else if (m[4] !== undefined) out.push({ t: 'name', v: m[4].toUpperCase() });
    else if (m[5] !== undefined) out.push({ t: 'op', v: m[5] });
  }
  return out;
}

/** What a cell holds when it is not a formula. */
export function literal(raw: string): Value {
  const s = raw.trim();
  if (/^[-+]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(s)) return Number(s);
  if (/^[-+]?(\d+\.?\d*|\.\d+)%$/.test(s)) return Number(s.slice(0, -1)) / 100;
  if (/^(true|false)$/i.test(s)) return s.toLowerCase() === 'true';
  return raw;
}

const num = (v: Value): number => {
  if (typeof v === 'number') return v;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (v === '') return 0;
  const n = literal(v);
  return typeof n === 'number' ? n : fail('#VALUE!');
};
const truthy = (v: Value) => (typeof v === 'string' ? (v === '' ? false : fail('#VALUE!')) : Boolean(v));
const finite = (n: number) => (Number.isFinite(n) ? n : fail('#NUM!'));

/** A function argument: a single value, or a range. Ranges ignore text in numeric functions. */
type Arg = { v: Value } | { range: Value[] };
type Thunk = () => Arg;

const one = (a?: Thunk): Value => {
  if (!a) return fail('#N/A');
  const x = a();
  return 'v' in x ? x.v : fail('#VALUE!');
};
const all = (args: Thunk[]): Value[] => args.flatMap((a) => { const x = a(); return 'v' in x ? [x.v] : x.range; });
const nums = (args: Thunk[]): number[] => args.flatMap((a) => { const x = a(); return 'v' in x ? [num(x.v)] : x.range.filter((v) => typeof v === 'number'); });
const sum = (ns: number[]) => ns.reduce((a, b) => a + b, 0);
const extreme = (pick: (x: number, y: number) => number) => (a: Thunk[]) => { const n = nums(a); return n.length ? n.reduce(pick) : 0; };
const roundWith = (f: (n: number) => number) => (a: Thunk[]) => {
  const n = num(one(a[0])), p = 10 ** (a[1] ? Math.trunc(num(one(a[1]))) : 0);
  // Trimming to 15 digits keeps 1.005 rounding to 1.01 despite binary fractions
  return (Math.sign(n) * f(Number((Math.abs(n) * p).toPrecision(15)))) / p;
};
/** Criteria such as ">=10", "<>x" or a plain value. */
const matcher = (crit: Value) => {
  const m = /^(<=|>=|<>|=|<|>)?(.*)$/s.exec(String(crit))!;
  const want = literal(m[2]!);
  return (v: Value) => {
    const same = typeof v === typeof want ? (typeof v === 'string' ? v.toLowerCase() === String(want).toLowerCase() : v === want) : false;
    if (!m[1] || m[1] === '=') return same;
    if (m[1] === '<>') return !same;
    if (typeof v !== 'number' || typeof want !== 'number') return false;
    return m[1] === '<' ? v < want : m[1] === '>' ? v > want : m[1] === '<=' ? v <= want : v >= want;
  };
};
const rangeOf = (a?: Thunk): Value[] => { if (!a) return fail('#N/A'); const x = a(); return 'v' in x ? [x.v] : x.range; };

const FN: Record<string, (a: Thunk[]) => Value> = {
  SUM: (a) => sum(nums(a)),
  AVERAGE: (a) => { const n = nums(a); return n.length ? sum(n) / n.length : fail('#DIV/0!'); },
  MIN: extreme((x, y) => (y < x ? y : x)), MAX: extreme((x, y) => (y > x ? y : x)),
  MEDIAN: (a) => { const n = nums(a).sort((x, y) => x - y); if (!n.length) return fail('#NUM!'); const h = n.length >> 1; return n.length % 2 ? n[h]! : (n[h - 1]! + n[h]!) / 2; },
  PRODUCT: (a) => nums(a).reduce((x, y) => x * y, 1),
  COUNT: (a) => all(a).filter((v) => typeof v === 'number').length,
  COUNTA: (a) => all(a).filter((v) => v !== '').length,
  COUNTIF: (a) => rangeOf(a[0]).filter(matcher(one(a[1]))).length,
  SUMIF: (a) => { const keys = rangeOf(a[0]), ok = matcher(one(a[1])), vals = a[2] ? rangeOf(a[2]) : keys; return sum(keys.map((k, i) => { const v = vals[i]; return ok(k) && typeof v === 'number' ? v : 0; })); },
  ROUND: roundWith(Math.round), ROUNDUP: roundWith(Math.ceil), ROUNDDOWN: roundWith(Math.floor),
  INT: (a) => Math.floor(num(one(a[0]))),
  ABS: (a) => Math.abs(num(one(a[0]))),
  SQRT: (a) => Math.sqrt(num(one(a[0]))),
  POWER: (a) => num(one(a[0])) ** num(one(a[1])),
  MOD: (a) => { const n = num(one(a[0])), d = num(one(a[1])); return d === 0 ? fail('#DIV/0!') : n - d * Math.floor(n / d); },
  PI: () => Math.PI,
  IF: (a) => (truthy(one(a[0])) ? one(a[1]) : a[2] ? one(a[2]) : false),
  IFERROR: (a) => { try { return one(a[0]); } catch (e) { if (e instanceof FormulaError) return one(a[1]); throw e; } },
  AND: (a) => all(a).every(truthy), OR: (a) => all(a).some(truthy), NOT: (a) => !truthy(one(a[0])),
  CONCAT: (a) => all(a).map(show).join(''), CONCATENATE: (a) => all(a).map(show).join(''),
  LEN: (a) => show(one(a[0])).length,
  UPPER: (a) => show(one(a[0])).toUpperCase(), LOWER: (a) => show(one(a[0])).toLowerCase(), TRIM: (a) => show(one(a[0])).trim().replace(/ +/g, ' '),
  LEFT: (a) => show(one(a[0])).slice(0, a[1] ? num(one(a[1])) : 1),
  RIGHT: (a) => { const s = show(one(a[0])), n = a[1] ? num(one(a[1])) : 1; return s.slice(Math.max(0, s.length - n)); },
  TODAY: () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; },
};
export const FUNCTIONS = Object.keys(FN).sort();

function show(v: Value): string {
  if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
  return typeof v === 'number' ? String(Number(v.toPrecision(12))) : v;
}

const MAX_RANGE = 50_000;

function evaluate(src: string, get: (r: number, c: number) => Value): Value {
  const toks = tokenize(src);
  let i = 0;
  const peek = (v: string) => toks[i]?.t === 'op' && toks[i]!.v === v;
  const eat = (v: string) => (peek(v) ? (i++, true) : false);
  const need = (v: string) => { if (!eat(v)) fail('#ERROR!'); };
  // Parsing builds thunks, so IF and IFERROR only evaluate the branch they use.
  type Ex = Thunk;
  const val = (f: () => Value): Ex => () => ({ v: f() });

  const binary = (ops: string[], next: () => Ex, apply: (op: string, a: Value, b: Value) => Value) => (): Ex => {
    let left = next();
    while (toks[i]?.t === 'op' && ops.includes(toks[i]!.v)) {
      const op = toks[i++]!.v, l = left, r = next();
      left = val(() => apply(op, one(l), one(r)));
    }
    return left;
  };

  const atom = (): Ex => {
    const k = toks[i++];
    if (!k) return fail('#ERROR!');
    if (k.t === 'num') return val(() => Number(k.v));
    if (k.t === 'str') return val(() => k.v);
    if (k.t === 'ref') {
      const a = parseAddr(k.v)!;
      if (!eat(':')) return val(() => get(a.r, a.c));
      const e = toks[i++];
      const b = e?.t === 'ref' ? parseAddr(e.v)! : fail('#REF!');
      return () => {
        const [r1, r2] = [Math.min(a.r, b.r), Math.max(a.r, b.r)], [c1, c2] = [Math.min(a.c, b.c), Math.max(a.c, b.c)];
        if ((r2 - r1 + 1) * (c2 - c1 + 1) > MAX_RANGE) return fail('#REF!');
        const range: Value[] = [];
        for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) range.push(get(r, c));
        return { range };
      };
    }
    if (k.t === 'name') {
      if (k.v === 'TRUE' || k.v === 'FALSE') return val(() => k.v === 'TRUE');
      need('(');
      const args: Ex[] = [];
      if (!eat(')')) {
        do args.push(compare()); while (eat(',') || eat(';'));
        need(')');
      }
      const f = Object.hasOwn(FN, k.v) ? FN[k.v]! : fail('#NAME?');
      return val(() => { const v = f(args); return typeof v === 'number' ? finite(v) : v; });
    }
    if (k.v === '(') { const e = compare(); need(')'); return e; }
    return fail('#ERROR!');
  };
  const postfix = (): Ex => { let e = atom(); while (eat('%')) { const x = e; e = val(() => num(one(x)) / 100); } return e; };
  const unary = (): Ex => {
    if (eat('-')) { const e = unary(); return val(() => -num(one(e))); }
    if (eat('+')) return unary();
    return postfix();
  };
  const power = binary(['^'], unary, (_, a, b) => finite(num(a) ** num(b)));
  const term = binary(['*', '/'], power, (op, a, b) => (op === '*' ? num(a) * num(b) : num(b) === 0 ? fail('#DIV/0!') : num(a) / num(b)));
  const add = binary(['+', '-'], term, (op, a, b) => (op === '+' ? num(a) + num(b) : num(a) - num(b)));
  const concat = binary(['&'], add, (_, a, b) => show(a) + show(b));
  const compare: () => Ex = binary(['=', '<>', '<', '>', '<=', '>='], concat, (op, a, b) => {
    // An empty cell equals 0 and ""
    const x = a === '' && typeof b === 'number' ? 0 : typeof a === 'string' ? a.toLowerCase() : a;
    const y = b === '' && typeof a === 'number' ? 0 : typeof b === 'string' ? b.toLowerCase() : b;
    const same = typeof x === typeof y;
    if (op === '=') return same && x === y;
    if (op === '<>') return !(same && x === y);
    if (!same) return fail('#VALUE!');
    return op === '<' ? x < y : op === '>' ? x > y : op === '<=' ? x <= y : x >= y;
  });

  const root = compare();
  if (i < toks.length) return fail('#ERROR!');
  return one(root);
}

export interface Computed { value: Value; error?: boolean }

/** Work out every cell. Errors come back as text such as "#DIV/0!". */
export function computeSheet(raw: Record<string, string>): Record<string, Computed> {
  const out: Record<string, Computed> = {};
  const busy = new Set<string>();
  const compute = (key: string): Computed => {
    if (Object.hasOwn(out, key)) return out[key]!;
    const src = Object.hasOwn(raw, key) ? raw[key]! : '';
    if (!src.startsWith('=') || src.length === 1) return (out[key] = { value: literal(src) });
    if (busy.has(key)) return fail('#CIRC!');
    busy.add(key);
    try {
      const value = evaluate(src.slice(1), (r, c) => {
        const x = compute(addr(r, c));
        return x.error ? fail(String(x.value)) : x.value;
      });
      return (out[key] = { value });
    } catch (e) {
      return (out[key] = { value: e instanceof FormulaError ? e.message : '#ERROR!', error: true });
    } finally {
      busy.delete(key);
    }
  };
  // Top to bottom, so long running totals don't recurse deeply
  const keys = Object.keys(raw).map((k) => ({ k, p: parseAddr(k) })).filter((x) => x.p).sort((a, b) => a.p!.r - b.p!.r || a.p!.c - b.p!.c);
  for (const { k } of keys) compute(k);
  return out;
}

export type NumFormat = 'num' | 'cur' | 'pct';
export function display(v: Value, f?: NumFormat): string {
  if (typeof v !== 'number') return show(v);
  if (f === 'pct') return `${Number((v * 100).toFixed(2))}%`;
  if (f === 'num') return v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (f === 'cur') return v.toLocaleString(undefined, { style: 'currency', currency: 'USD' });
  return show(v);
}

/** Move a formula's relative references, as when it is copied to another cell. `$` pins a row or column. */
export function shiftFormula(raw: string, dr: number, dc: number): string {
  if (!raw.startsWith('=')) return raw;
  return raw.replace(/"(?:[^"]|"")*"|(?<![\w$])(\$?)([A-Za-z]{1,2})(\$?)([1-9]\d{0,4})(?![\w(])/g, (m, pinC: string, col: string | undefined, pinR: string, row: string) => {
    if (!col) return m; // a quoted string
    const p = parseAddr(col + row)!;
    const r = pinR ? p.r : p.r + dr, c = pinC ? p.c : p.c + dc;
    return r < 0 || c < 0 ? '#REF!' : `${pinC}${colName(c)}${pinR}${r + 1}`;
  });
}

/** Parse CSV or, with a tab, clipboard text. Handles quoted fields. */
export function parseDelimited(text: string, sep: ',' | '\t'): string[][] {
  const rows: string[][] = [[]];
  let field = '', quoted = false;
  const src = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').replace(/\n$/, '');
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]!;
    if (quoted) {
      if (ch !== '"') field += ch;
      else if (src[i + 1] === '"') { field += '"'; i++; } else quoted = false;
    } else if (ch === '"' && field === '') quoted = true;
    else if (ch === sep) { rows.at(-1)!.push(field); field = ''; }
    else if (ch === '\n') { rows.at(-1)!.push(field); field = ''; rows.push([]); }
    else field += ch;
  }
  rows.at(-1)!.push(field);
  return rows;
}
export const toDelimited = (rows: string[][], sep: ',' | '\t') =>
  rows.map((r) => r.map((f) => (f.includes(sep) || /["\n\r]/.test(f) ? `"${f.replace(/"/g, '""')}"` : f)).join(sep)).join('\n');
