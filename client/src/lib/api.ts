import { recentIds } from './recent';
import type { DiagramType, Project, ProjectSummary } from '../types';

async function req<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...init });
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? res.statusText);
  return res.status === 204 ? (undefined as T) : res.json();
}

export const api = {
  /** Diagrams opened in this browser, then the public samples. */
  list: () => req<ProjectSummary[]>('/api/projects/lookup', { method: 'POST', body: JSON.stringify({ ids: recentIds() }) }),
  get: (id: string) => req<Project>(`/api/projects/${encodeURIComponent(id)}`),
  create: (name: string, type: DiagramType) => req<Project>('/api/projects', { method: 'POST', body: JSON.stringify({ name, type }) }),
  remove: (id: string) => req<void>(`/api/projects/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};
