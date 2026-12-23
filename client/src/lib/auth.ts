import { useSyncExternalStore } from 'react';
import { api, ApiError, type User } from './api';
import { newGuest, saveIdentity } from './identity';
import { created, forget } from './recent';

/** The signed-in account, shared by every component in this tab. */
let state: { user: User | null; ready: boolean } = { user: null, ready: false };
const listeners = new Set<() => void>();
const set = (user: User | null) => {
  state = { user, ready: true };
  if (user) saveIdentity({ name: user.name, color: user.color }); // what collaborators see
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

export const useAuth = () => useSyncExternalStore(subscribe, () => state);
export const signedIn = () => state.user !== null;

/** Files made here before signing in join the account. */
async function claimLocal() {
  const ids = created.ids();
  if (ids.length === 0) return;
  try { await api.claim(ids); created.clear(); ids.forEach(forget); } catch { /* still listed in this browser; tried again at the next sign-in */ }
}

export const auth = {
  async load() {
    try { set((await api.me()).user); } catch (err) {
      if (err instanceof ApiError && err.status === 503) set(null); // no database, so no accounts
      else { if (!state.ready) set(null); setTimeout(auth.load, 3000); }
    }
  },
  async signUp(name: string, email: string, password: string) { const { user } = await api.signUp(name, email, password); await claimLocal(); set(user); },
  async signIn(email: string, password: string) { const { user } = await api.signIn(email, password); await claimLocal(); set(user); },
  async signOut() { await api.signOut(); newGuest(); set(null); },
  async update(patch: { name?: string; color?: string }) { set((await api.updateMe(patch)).user); },
};

// After every module has loaded, because this file and the ones it uses import each other
queueMicrotask(() => auth.load());
