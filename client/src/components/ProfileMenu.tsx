import { useEffect, useRef, useState } from 'react';
import { ChevronDown, FolderOpen, Loader2, LogIn, LogOut, Settings, UserPlus } from 'lucide-react';
import { api } from '../lib/api';
import { auth, useAuth } from '../lib/auth';
import { COLORS, getIdentity, saveIdentity } from '../lib/identity';
import { navigate } from '../lib/router';
import { Avatar } from './Avatar';
import { AuthModal, type AuthMode } from './AuthModal';
import { fieldClass, labelClass, Modal, primaryClass } from './Modal';
import type { Toast } from './Toasts';

type Push = (text: string, kind?: Toast['kind']) => void;

function SettingsModal({ onClose, push }: { onClose: () => void; push: Push }) {
  const { user } = useAuth();
  const [name, setName] = useState(user?.name ?? '');
  const [color, setColor] = useState(user?.color ?? COLORS[0]!);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (next) await api.changePassword(current, next);
      await auth.update({ name, color });
      push(next ? 'Account and password updated' : 'Account updated');
      onClose();
    } catch (err) { setError((err as Error).message); setBusy(false); }
  };
  return (
    <Modal title="Account settings" subtitle={user?.email} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <label className="block"><span className={labelClass}>Name</span><input required maxLength={32} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className={fieldClass} /></label>
        <div role="group" aria-label="Your colour"><span className={labelClass}>Your colour</span>
          <div className="flex gap-2">{COLORS.map((c) => <button key={c} type="button" aria-label={c} aria-pressed={color === c} onClick={() => setColor(c)} className={`h-8 w-8 rounded-full border-2 ${color === c ? 'border-white' : 'border-transparent'}`} style={{ background: c }} />)}</div>
        </div>
        <div className="border-t border-white/[0.07] pt-4">
          <span className={labelClass}>Change password (optional)</span>
          <input type="password" aria-label="Current password" placeholder="Current password" autoComplete="current-password" required={next !== ''} value={current} onChange={(e) => setCurrent(e.target.value)} className={fieldClass} />
          <input type="password" aria-label="New password" placeholder="New password, at least 8 characters" autoComplete="new-password" minLength={8} value={next} onChange={(e) => setNext(e.target.value)} className={`${fieldClass} mt-2`} />
          <p className="mt-1.5 text-[12px] text-slate-500">Changing it signs you out on your other devices.</p>
        </div>
        {error && <p role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">{error}</p>}
        <button disabled={busy} className={`${primaryClass} w-full`}>{busy && <Loader2 size={14} className="animate-spin" />}Save changes</button>
      </form>
    </Modal>
  );
}

const itemClass = 'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-slate-200 hover:bg-white/5';

/** The button at the top right: sign in, sign up, and everything about the account. */
export function ProfileMenu({ push }: { push: Push }) {
  const { user } = useAuth();
  const [guest, setGuest] = useState(getIdentity);
  const [open, setOpen] = useState(false);
  const [modal, setModal] = useState<AuthMode | 'settings' | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const me = user ?? guest;
  useEffect(() => { if (!user) setGuest(getIdentity()); }, [user]);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('pointerdown', away);
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('pointerdown', away); window.removeEventListener('keydown', key); };
  }, [open]);

  const show = (m: typeof modal) => { setOpen(false); setModal(m); };
  const signOut = async () => {
    setOpen(false);
    try { await auth.signOut(); push('Signed out', 'info'); navigate('/'); } catch { push('Could not sign out. Please try again.', 'warn'); }
  };

  return (
    <div ref={root} className="relative flex items-center gap-2">
      {!user && <button onClick={() => show('signin')} className="hidden rounded-lg px-3 py-1.5 text-sm text-slate-300 hover:bg-white/5 hover:text-white sm:block">Sign in</button>}
      <button onClick={() => setOpen((v) => !v)} aria-haspopup="true" aria-expanded={open} title="Your profile"
        className="flex items-center gap-2 rounded-full border border-white/10 py-1 pl-1 pr-2.5 transition hover:border-violet-500/40 hover:bg-white/5">
        <Avatar name={me.name} color={me.color} size={26} />
        <span className="max-w-32 truncate text-sm text-slate-200">{me.name}</span>
        <ChevronDown size={14} className="text-slate-500" />
      </button>
      {open && (
        <div className="absolute right-0 top-full z-30 mt-2 w-72 animate-pop-in rounded-2xl border border-white/10 bg-ink-850 p-2 shadow-2xl">
          <div className="flex items-center gap-3 px-2 py-2">
            <Avatar name={me.name} color={me.color} size={38} />
            <div className="min-w-0 flex-1">
              {user ? (<><div className="truncate font-medium text-white">{user.name}</div><div className="truncate text-[12px] text-slate-400">{user.email}</div></>) : (
                <><input aria-label="Your display name" maxLength={32} value={guest.name} onChange={(e) => { const g = { ...guest, name: e.target.value }; setGuest(g); saveIdentity(g); }}
                  className="w-full rounded-md bg-white/5 px-2 py-1 text-sm font-medium text-white outline-none focus:ring-1 focus:ring-violet-500/50" />
                <div className="mt-1 text-[12px] text-slate-400">Guest · not signed in</div></>
              )}
            </div>
          </div>
          <div className="my-1 h-px bg-white/[0.07]" />
          {user ? (
            <>
              <button className={itemClass} onClick={() => { setOpen(false); navigate('/works'); }}><FolderOpen size={16} className="text-violet-300" /> Your works</button>
              <button className={itemClass} onClick={() => show('settings')}><Settings size={16} className="text-slate-400" /> Account settings</button>
              <button className={itemClass} onClick={signOut}><LogOut size={16} className="text-slate-400" /> Sign out</button>
            </>
          ) : (
            <>
              <button className={itemClass} onClick={() => show('signin')}><LogIn size={16} className="text-violet-300" /> Sign in</button>
              <button className={itemClass} onClick={() => show('signup')}><UserPlus size={16} className="text-violet-300" /> Create an account</button>
              <p className="px-3 pb-2 pt-1 text-[12px] leading-relaxed text-slate-500">Files you made in this browser will join your account when you sign in.</p>
            </>
          )}
        </div>
      )}
      {(modal === 'signin' || modal === 'signup') && <AuthModal mode={modal} onClose={() => setModal(null)} />}
      {modal === 'settings' && <SettingsModal onClose={() => setModal(null)} push={push} />}
    </div>
  );
}
