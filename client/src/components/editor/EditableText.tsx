import { useEffect, useRef, useState } from 'react';

interface Props {
  value: string;
  onChange: (v: string) => void;
  className?: string;
  placeholder?: string;
  multiline?: boolean;
}

/** Text that turns into an input on double-click. Enter/blur commits, Escape cancels. */
export function EditableText({ value, onChange, className = '', placeholder = '…', multiline }: Props) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const ref = useRef<HTMLInputElement & HTMLTextAreaElement>(null);

  useEffect(() => { if (!editing) setDraft(value); }, [value, editing]);
  useEffect(() => { if (editing) { ref.current?.focus(); ref.current?.select(); } }, [editing]);

  const commit = () => { setEditing(false); if (draft !== value) onChange(draft); };

  if (editing) {
    const common = {
      ref,
      value: draft,
      onChange: (e: React.ChangeEvent<HTMLInputElement & HTMLTextAreaElement>) => setDraft(e.target.value),
      onBlur: commit,
      onKeyDown: (e: React.KeyboardEvent) => {
        e.stopPropagation();
        if (e.key === 'Enter' && !(multiline && e.shiftKey)) { e.preventDefault(); commit(); }
        if (e.key === 'Escape') { setDraft(value); setEditing(false); }
      },
      className: `nodrag nopan w-full rounded bg-black/40 px-1 outline-none ring-1 ring-violet-400 ${className}`,
    };
    return multiline ? <textarea {...common} rows={3} className={`${common.className} resize-none`} /> : <input {...common} />;
  }
  return (
    <div
      onDoubleClick={(e) => { e.stopPropagation(); setEditing(true); }}
      className={`cursor-text ${multiline ? 'whitespace-pre-wrap break-words' : 'truncate'} ${!value ? 'text-slate-500 italic' : ''} ${className}`}
      title="Double-click to edit"
    >
      {value || placeholder}
    </div>
  );
}
