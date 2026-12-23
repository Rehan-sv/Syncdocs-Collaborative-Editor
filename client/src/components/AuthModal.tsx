import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { auth } from '../lib/auth';
import { getIdentity } from '../lib/identity';
import { fieldClass, labelClass, Modal, primaryClass } from './Modal';

export type AuthMode = 'signin' | 'signup';

export function AuthModal({ mode: first, onClose }: { mode: AuthMode; onClose: () => void }) {
  const [mode, setMode] = useState(first);
  const [name, setName] = useState(() => getIdentity().name);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const signup = mode === 'signup';

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (signup) await auth.signUp(name, email, password); else await auth.signIn(email, password);
      onClose();
    } catch (err) {
      setError((err as Error).message || 'Something went wrong. Please try again.');
      setBusy(false);
    }
  };

  return (
    <Modal title={signup ? 'Create your account' : 'Welcome back'} subtitle={signup ? 'Keep your files together and reach them from any device.' : 'Sign in to see all your files.'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        {signup && <label className="block"><span className={labelClass}>Name</span><input autoFocus required maxLength={32} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className={fieldClass} /></label>}
        <label className="block"><span className={labelClass}>Email</span><input autoFocus={!signup} required type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={fieldClass} /></label>
        <label className="block"><span className={labelClass}>Password</span><input required type="password" minLength={signup ? 8 : undefined} autoComplete={signup ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} className={fieldClass} />
          {signup && <span className="mt-1.5 block text-[12px] text-slate-500">At least 8 characters. There is no password reset yet, so keep it somewhere safe.</span>}</label>
        {error && <p role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">{error}</p>}
        <button disabled={busy} className={`${primaryClass} w-full`}>{busy && <Loader2 size={14} className="animate-spin" />}{signup ? 'Create account' : 'Sign in'}</button>
      </form>
      <p className="mt-5 text-center text-sm text-slate-400">
        {signup ? 'Already have an account?' : 'New to SyncDocs?'}{' '}
        <button type="button" onClick={() => { setMode(signup ? 'signin' : 'signup'); setError(''); }} className="font-medium text-violet-300 hover:text-violet-200">{signup ? 'Sign in' : 'Create an account'}</button>
      </p>
    </Modal>
  );
}
