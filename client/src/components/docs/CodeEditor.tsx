import { useEffect, useMemo, useRef, useState } from 'react';
import { basicSetup } from 'codemirror';
import { Compartment, EditorState } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';
import { indentWithTab } from '@codemirror/commands';
import { indentUnit, type LanguageSupport } from '@codemirror/language';
import { useTheme } from '../../lib/theme';
import { oneDark } from '@codemirror/theme-one-dark';
import { javascript } from '@codemirror/lang-javascript';
import { python } from '@codemirror/lang-python';
import { html } from '@codemirror/lang-html';
import { css } from '@codemirror/lang-css';
import { java } from '@codemirror/lang-java';
import { cpp } from '@codemirror/lang-cpp';
import { sql } from '@codemirror/lang-sql';
import { json } from '@codemirror/lang-json';
import { markdown } from '@codemirror/lang-markdown';
import { yCollab, yUndoManagerKeymap } from 'y-codemirror.next';
import * as Y from 'yjs';
import { useYMap } from '../../hooks/useYMap';
import { RunButton, RunPanel, useRunner } from './RunPanel';
import { download, selectClass, Toolbar, type DocEditorProps } from './shared';

const LANGS: Record<string, { label: string; ext: string; load: () => LanguageSupport | [] }> = {
  javascript: { label: 'JavaScript', ext: 'js', load: () => javascript({ jsx: true }) },
  typescript: { label: 'TypeScript', ext: 'ts', load: () => javascript({ jsx: true, typescript: true }) },
  python: { label: 'Python', ext: 'py', load: python },
  java: { label: 'Java', ext: 'java', load: java },
  cpp: { label: 'C / C++', ext: 'cpp', load: cpp },
  html: { label: 'HTML', ext: 'html', load: html },
  css: { label: 'CSS', ext: 'css', load: css },
  sql: { label: 'SQL', ext: 'sql', load: sql },
  json: { label: 'JSON', ext: 'json', load: json },
  markdown: { label: 'Markdown', ext: 'md', load: markdown },
  text: { label: 'Plain text', ext: 'txt', load: () => [] },
};

export default function CodeEditor({ doc, awareness, name, identity, exportRef }: DocEditorProps) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const language = useMemo(() => new Compartment(), []);
  const look = useMemo(() => new Compartment(), []);
  const theme = useTheme();
  const text = useMemo(() => doc.getText('code'), [doc]);
  const metaMap = useMemo(() => doc.getMap<string>('meta'), [doc]);
  const chosen = useYMap(metaMap).language ?? 'javascript';
  const lang = Object.hasOwn(LANGS, chosen) ? chosen : 'text';
  const [pos, setPos] = useState({ line: 1, col: 1, lines: 1 });
  const runner = useRunner(lang, () => text.toString());
  const run = useRef(runner.run);
  run.current = runner.run;

  useEffect(() => {
    const undoManager = new Y.UndoManager(text);
    const v = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: text.toString(),
        extensions: [
          keymap.of([{ key: 'Mod-Enter', run: () => { run.current(); return true; } }, ...yUndoManagerKeymap, indentWithTab]),
          basicSetup, look.of([]), indentUnit.of('  '), language.of([]),
          yCollab(text, awareness, { undoManager }),
          EditorView.contentAttributes.of({ 'aria-label': 'Code' }),
          EditorView.updateListener.of((u) => {
            if (!u.docChanged && !u.selectionSet) return;
            const head = u.state.selection.main.head;
            const line = u.state.doc.lineAt(head);
            setPos({ line: line.number, col: head - line.from + 1, lines: u.state.doc.lines });
          }),
        ],
      }),
    });
    view.current = v;
    v.focus();
    return () => { v.destroy(); undoManager.destroy(); view.current = null; };
  }, [text, awareness, language]);

  useEffect(() => { view.current?.dispatch({ effects: look.reconfigure(theme === 'dark' ? oneDark : []) }); }, [theme, look, text, awareness]);
  useEffect(() => { view.current?.dispatch({ effects: language.reconfigure(LANGS[lang]!.load()) }); }, [lang, language, text, awareness]);
  // y-codemirror also reads a translucent colour for selections
  useEffect(() => { awareness.setLocalStateField('user', { name: identity.name, color: identity.color, colorLight: identity.color + '40' }); }, [awareness, identity.name, identity.color]);
  useEffect(() => {
    exportRef.current = () => download(name, LANGS[lang]!.ext, text.toString(), 'text/plain');
    return () => { exportRef.current = null; };
  }, [exportRef, name, lang, text]);

  return (
    <>
      <Toolbar>
        <select aria-label="Language" className={selectClass} value={lang} onChange={(e) => metaMap.set('language', e.target.value)}>
          {Object.entries(LANGS).map(([k, l]) => <option key={k} value={k}>{l.label}</option>)}
        </select>
        <div className="ml-1"><RunButton r={runner} /></div>
        <span className="ml-auto font-mono text-[12px] text-slate-500">Ln {pos.line}, Col {pos.col} · {pos.lines} {pos.lines === 1 ? 'line' : 'lines'}</span>
      </Toolbar>
      <div ref={host} className="code-host min-h-0 flex-1 overflow-hidden" />
      <RunPanel r={runner} />
    </>
  );
}
