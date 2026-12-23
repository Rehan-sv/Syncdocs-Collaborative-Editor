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

export const api = {
  /** Diagrams opened in this browser, then the public samples. */
  list: () => req<ProjectSummary[]>('/api/projects/lookup', { method: 'POST', body: JSON.stringify({ ids: recentIds() }) }),
  get: (id: string) => req<Project>(`/api/projects/${encodeURIComponent(id)}`),
  create: (name: string, type: AssetType) => req<Project>('/api/projects', { method: 'POST', body: JSON.stringify({ name, type }) }),
  remove: (id: string) => req<void>(`/api/projects/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};
