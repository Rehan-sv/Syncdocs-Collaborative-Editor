import { useEffect, useState } from 'react';
import { ArrowLeft, Download, PanelLeft, PanelRight, Save, Share2 } from 'lucide-react';
import type { AssetType, Collaborator } from '../../types';
import type { ConnStatus } from '../../hooks/useCollaboration';
import { typeMeta } from '../../lib/uml';
import { Avatar } from '../Avatar';
import { Logo } from '../Logo';

interface Props {
  name: string;
  type: AssetType;
  roomId: string;
  status: ConnStatus;
  users: Collaborator[];
  selfId: string | null;
  onRename: (name: string) => void;
  onRenameSelf: (name: string) => void;
  onBack: () => void;
  onSave: () => void;
  onShare: () => void;
  onExport: () => void;
  /** Shown as the download button's tooltip. */
  exportLabel?: string;
  toggleLeft?: () => void;
  toggleRight?: () => void;
}

const STATUS: Record<ConnStatus, { text: string; dot: string }> = {
  connected: { text: 'Live', dot: 'bg-emerald-400' },
  connecting: { text: 'Connecting…', dot: 'bg-amber-400 animate-pulse' },
  disconnected: { text: 'Offline – reconnecting', dot: 'bg-rose-500 animate-pulse' },
  error: { text: 'Error', dot: 'bg-rose-500' },
};

export function TopBar(p: Props) {
  const [name, setName] = useState(p.name);
  useEffect(() => setName(p.name), [p.name]);
  const me = p.users.find((u) => u.id === p.selfId);
  const others = p.users.filter((u) => u.id !== p.selfId);
  const meta = typeMeta(p.type);
  const st = STATUS[p.status];

  const commit = () => { const n = name.trim(); if (n && n !== p.name) p.onRename(n); else setName(p.name); };

  return (
    <header className="relative z-20 flex h-14 shrink-0 items-center gap-2 border-b border-white/[0.06] bg-ink-900/90 px-3 backdrop-blur">
      <button onClick={p.onBack} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-slate-400 transition hover:bg-white/5 hover:text-white" title="Back to dashboard">
        <ArrowLeft size={16} /> <Logo size={22} />
      </button>
      {p.toggleLeft && <button onClick={p.toggleLeft} className="hidden rounded-lg p-2 text-slate-400 hover:bg-white/5 hover:text-white sm:block" title="Toggle tools"><PanelLeft size={16} /></button>}
      <div className="mx-1 h-6 w-px bg-white/10" />
      <div className="flex min-w-0 items-center gap-2.5">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') { setName(p.name); (e.target as HTMLInputElement).blur(); } }}
          className="w-[min(36vw,320px)] min-w-0 truncate rounded-md bg-transparent px-2 py-1 text-[15px] font-semibold text-white outline-none transition hover:bg-white/5 focus:bg-white/5 focus:ring-1 focus:ring-violet-500/50"
          title="Rename"
        />
        <span className="hidden shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium md:inline" style={{ background: meta.color + '22', color: meta.color }}>{meta.label}</span>
        <span className="hidden shrink-0 items-center gap-1.5 text-[11px] text-slate-400 lg:flex"><span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />{st.text}</span>
      </div>

      <div className="ml-auto flex items-center gap-2">
        <div className="hidden items-center gap-1 rounded-lg border border-white/10 px-2 py-1 font-mono text-[11px] text-slate-400 md:flex" title="Room ID – share it so others can join">
          room <span className="text-slate-200">{p.roomId}</span>
        </div>
        <div className="flex items-center -space-x-2 pl-1">
          {others.slice(0, 5).map((u) => (
            <div key={u.id} className="animate-pop-in"><Avatar name={u.name} color={u.color} title={`${u.name} (editing)`} /></div>
          ))}
          {others.length > 5 && <div className="flex h-[30px] w-[30px] items-center justify-center rounded-full bg-ink-700 text-[11px] ring-2 ring-ink-900">+{others.length - 5}</div>}
          {me && (
            <button
              className="relative ml-1"
              onClick={() => { const n = prompt('Your display name', me.name); if (n?.trim()) p.onRenameSelf(n.trim()); }}
              title={`${me.name} (you) – click to rename`}
            >
              <Avatar name={me.name} color={me.color} ring />
            </button>
          )}
        </div>
        <div className="mx-1 h-6 w-px bg-white/10" />
        <button onClick={p.onExport} className="hidden rounded-lg p-2 text-slate-400 transition hover:bg-white/5 hover:text-white sm:block" title={p.exportLabel ?? 'Export JSON'}><Download size={16} /></button>
        <button onClick={p.onSave} className="flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-sm text-slate-200 transition hover:bg-white/5"><Save size={15} /> <span className="hidden sm:inline">Save</span></button>
        <button onClick={p.onShare} className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-fuchsia-600 px-3 py-1.5 text-sm font-medium text-white shadow-lg shadow-violet-900/40 transition hover:brightness-110"><Share2 size={15} /> <span className="hidden sm:inline">Share</span></button>
        {p.toggleRight && <button onClick={p.toggleRight} className="hidden rounded-lg p-2 text-slate-400 hover:bg-white/5 hover:text-white sm:block" title="Toggle properties"><PanelRight size={16} /></button>}
      </div>
    </header>
  );
}
