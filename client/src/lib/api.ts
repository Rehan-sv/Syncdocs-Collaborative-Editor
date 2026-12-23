import { recentIds } from './recent';
import type { AssetType, Project, ProjectSummary } from '../types';

export class ApiError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

async function req<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...init });
  if (!res.ok) throw new ApiError((await res.json().catch(() => null))?.error ?? res.statusText, res.status);
  return res.status === 204 ? (undefined as T) : res.json();
}

export interface User { id: string; email: string; name: string; color: string }
const json = (method: string, body?: unknown): RequestInit => ({ method, ...(body !== undefined && { body: JSON.stringify(body) }) });
const file = (id: string) => `/api/me/files/${encodeURIComponent(id)}`;

export const api = {
  me: () => req<{ user: User | null }>('/api/auth/me'),
  signUp: (name: string, email: string, password: string) => req<{ user: User }>('/api/auth/signup', json('POST', { name, email, password })),
  signIn: (email: string, password: string) => req<{ user: User }>('/api/auth/signin', json('POST', { email, password })),
  signOut: () => req<void>('/api/auth/signout', json('POST')),
  updateMe: (patch: { name?: string; color?: string }) => req<{ user: User }>('/api/auth/me', json('PATCH', patch)),
  changePassword: (current: string, next: string) => req<void>('/api/auth/password', json('POST', { current, next })),
  /** The signed-in account's files: made by it, or opened by it. */
  myFiles: () => req<ProjectSummary[]>('/api/me/files'),
  opened: (id: string) => req<void>(file(id), json('POST')),
  unlist: (id: string) => req<void>(file(id), json('DELETE')),
  claim: (ids: string[]) => req<void>('/api/me/claim', json('POST', { ids })),
  /** Files opened in this browser, plus the signed-in account's. */
  list: () => req<ProjectSummary[]>('/api/projects/lookup', { method: 'POST', body: JSON.stringify({ ids: recentIds() }) }),
  get: (id: string) => req<Project>(`/api/projects/${encodeURIComponent(id)}`),
  create: (name: string, type: AssetType) => req<Project>('/api/projects', { method: 'POST', body: JSON.stringify({ name, type }) }),
  remove: (id: string) => req<void>(`/api/projects/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};
