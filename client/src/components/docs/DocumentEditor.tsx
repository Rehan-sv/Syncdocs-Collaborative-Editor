import { useEffect } from 'react';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Collaboration from '@tiptap/extension-collaboration';
import CollaborationCaret from '@tiptap/extension-collaboration-caret';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import { TableKit } from '@tiptap/extension-table';
import Highlight from '@tiptap/extension-highlight';
import TextAlign from '@tiptap/extension-text-align';
import { Placeholder } from '@tiptap/extensions';
import {
  AlignCenter, AlignLeft, AlignRight, Bold, Code, Highlighter, Italic, Link2, List, ListChecks, ListOrdered, Minus, Quote, Redo2,
  SquareCode, Strikethrough, Table, Trash2, Underline, Undo2,
} from 'lucide-react';
import { download, selectClass, Sep, Toolbar, ToolButton, type DocEditorProps } from './shared';

const escapeHtml = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

const IDLE = {
  block: '0', bold: false, italic: false, underline: false, strike: false, code: false, highlight: false, link: false, bullet: false, ordered: false,
  task: false, quote: false, codeBlock: false, table: false, center: false, right: false, canUndo: false, canRedo: false, words: 0,
};

export default function DocumentEditor({ doc, awareness, name, identity, exportRef }: DocEditorProps) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ undoRedo: false, link: { openOnClick: false } }), // Yjs provides undo
      Collaboration.configure({ document: doc, field: 'body' }),
      CollaborationCaret.configure({ provider: { awareness }, user: { name: identity.name, color: identity.color } }),
      TaskList, TaskItem.configure({ nested: true }),
      TableKit.configure({ table: { resizable: true } }),
      Highlight, TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Placeholder.configure({ placeholder: 'Start writing…' }),
    ],
    editorProps: { attributes: { class: 'doc-body', 'aria-label': 'Document text' } },
  });

  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => (!e.schema ? IDLE : { // no schema: TipTap has just replaced this instance
      block: e.isActive('heading', { level: 1 }) ? '1' : e.isActive('heading', { level: 2 }) ? '2' : e.isActive('heading', { level: 3 }) ? '3' : '0',
      bold: e.isActive('bold'), italic: e.isActive('italic'), underline: e.isActive('underline'), strike: e.isActive('strike'),
      code: e.isActive('code'), highlight: e.isActive('highlight'), link: e.isActive('link'),
      bullet: e.isActive('bulletList'), ordered: e.isActive('orderedList'), task: e.isActive('taskList'),
      quote: e.isActive('blockquote'), codeBlock: e.isActive('codeBlock'), table: e.isActive('table'),
      center: e.isActive({ textAlign: 'center' }), right: e.isActive({ textAlign: 'right' }),
      canUndo: e.can().undo(), canRedo: e.can().redo(),
      words: e.getText({ blockSeparator: ' ' }).split(/\s+/).filter(Boolean).length,
    }),
  });

  useEffect(() => { if (!editor.isDestroyed) editor.commands.updateUser({ name: identity.name, color: identity.color }); }, [editor, identity.name, identity.color]);
  useEffect(() => {
    exportRef.current = () => download(name, 'html',
      `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(name)}</title><style>body{font:16px/1.65 system-ui,sans-serif;max-width:46rem;margin:3rem auto;padding:0 1rem}table{border-collapse:collapse}td,th{border:1px solid #bbb;padding:.35rem .6rem}blockquote{border-left:3px solid #bbb;margin-left:0;padding-left:1rem}</style></head><body>${editor.getHTML()}</body></html>`,
      'text/html');
    return () => { exportRef.current = null; };
  }, [editor, name, exportRef]);

  const chain = () => editor.chain().focus();
  const setLink = () => {
    const url = prompt('Link address (leave empty to remove)', editor.getAttributes('link').href ?? 'https://');
    if (url === null) return;
    if (!url.trim() || url === 'https://') chain().extendMarkRange('link').unsetLink().run();
    else chain().extendMarkRange('link').setLink({ href: url.trim() }).run();
  };

  return (
    <>
      <Toolbar>
        <ToolButton title="Undo (Ctrl+Z)" disabled={!s.canUndo} onClick={() => chain().undo().run()}><Undo2 size={16} /></ToolButton>
        <ToolButton title="Redo (Ctrl+Y)" disabled={!s.canRedo} onClick={() => chain().redo().run()}><Redo2 size={16} /></ToolButton>
        <Sep />
        <select aria-label="Text style" className={selectClass} value={s.block} onChange={(e) => {
          const level = Number(e.target.value);
          if (level) chain().setHeading({ level: level as 1 | 2 | 3 }).run(); else chain().setParagraph().run();
        }}>
          <option value="0">Normal text</option><option value="1">Heading 1</option><option value="2">Heading 2</option><option value="3">Heading 3</option>
        </select>
        <Sep />
        <ToolButton title="Bold (Ctrl+B)" active={s.bold} onClick={() => chain().toggleBold().run()}><Bold size={16} /></ToolButton>
        <ToolButton title="Italic (Ctrl+I)" active={s.italic} onClick={() => chain().toggleItalic().run()}><Italic size={16} /></ToolButton>
        <ToolButton title="Underline (Ctrl+U)" active={s.underline} onClick={() => chain().toggleUnderline().run()}><Underline size={16} /></ToolButton>
        <ToolButton title="Strikethrough" active={s.strike} onClick={() => chain().toggleStrike().run()}><Strikethrough size={16} /></ToolButton>
        <ToolButton title="Highlight" active={s.highlight} onClick={() => chain().toggleHighlight().run()}><Highlighter size={16} /></ToolButton>
        <ToolButton title="Inline code" active={s.code} onClick={() => chain().toggleCode().run()}><Code size={16} /></ToolButton>
        <ToolButton title="Link" active={s.link} onClick={setLink}><Link2 size={16} /></ToolButton>
        <Sep />
        <ToolButton title="Bullet list" active={s.bullet} onClick={() => chain().toggleBulletList().run()}><List size={16} /></ToolButton>
        <ToolButton title="Numbered list" active={s.ordered} onClick={() => chain().toggleOrderedList().run()}><ListOrdered size={16} /></ToolButton>
        <ToolButton title="Checklist" active={s.task} onClick={() => chain().toggleTaskList().run()}><ListChecks size={16} /></ToolButton>
        <Sep />
        <ToolButton title="Align left" active={!s.center && !s.right} onClick={() => chain().setTextAlign('left').run()}><AlignLeft size={16} /></ToolButton>
        <ToolButton title="Align centre" active={s.center} onClick={() => chain().setTextAlign('center').run()}><AlignCenter size={16} /></ToolButton>
        <ToolButton title="Align right" active={s.right} onClick={() => chain().setTextAlign('right').run()}><AlignRight size={16} /></ToolButton>
        <Sep />
        <ToolButton title="Quote" active={s.quote} onClick={() => chain().toggleBlockquote().run()}><Quote size={16} /></ToolButton>
        <ToolButton title="Code block" active={s.codeBlock} onClick={() => chain().toggleCodeBlock().run()}><SquareCode size={16} /></ToolButton>
        <ToolButton title="Divider" onClick={() => chain().setHorizontalRule().run()}><Minus size={16} /></ToolButton>
        {s.table ? (
          <>
            <ToolButton title="Add row" onClick={() => chain().addRowAfter().run()}>+ Row</ToolButton>
            <ToolButton title="Add column" onClick={() => chain().addColumnAfter().run()}>+ Col</ToolButton>
            <ToolButton title="Delete row" onClick={() => chain().deleteRow().run()}>− Row</ToolButton>
            <ToolButton title="Delete column" onClick={() => chain().deleteColumn().run()}>− Col</ToolButton>
            <ToolButton title="Delete table" onClick={() => chain().deleteTable().run()}><Trash2 size={15} /></ToolButton>
          </>
        ) : <ToolButton title="Insert table" onClick={() => chain().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}><Table size={16} /></ToolButton>}
        <span className="ml-auto text-[12px] text-slate-500">{s.words} {s.words === 1 ? 'word' : 'words'}</span>
      </Toolbar>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-8" onClick={(e) => { if (e.target === e.currentTarget) editor.commands.focus('end'); }}>
        <EditorContent editor={editor} className="mx-auto max-w-3xl rounded-2xl border border-white/[0.07] bg-ink-850/80" />
      </div>
    </>
  );
}
