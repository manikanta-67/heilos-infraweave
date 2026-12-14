import type { CivicReport, Workspace } from '../types';
export const STORAGE_KEY = 'civicgrid.workspace.v1';
export function emptyWorkspace(): Workspace { return { schemaVersion: 1, app: 'HEILOS InfraWeave', updatedAt: new Date().toISOString(), reports: [] }; }
export function loadWorkspace(): Workspace {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return emptyWorkspace();
  const value: unknown = JSON.parse(raw);
  if (!value || typeof value !== 'object') throw new Error('Invalid workspace data');
  const candidate = value as Partial<Workspace>;
  if (candidate.app !== 'HEILOS InfraWeave' || candidate.schemaVersion !== 1 || !Array.isArray(candidate.reports)) throw new Error('Unsupported HEILOS InfraWeave workspace format');
  return candidate as Workspace;
}
export function saveWorkspace(workspace: Workspace): void {
  workspace.updatedAt = new Date().toISOString();
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace)); }
  catch (error) { throw new Error(`Local storage could not save this workspace: ${error instanceof Error ? error.message : 'unknown quota error'}`); }
}
export function isValidReport(value: unknown): value is CivicReport {
  if (!value || typeof value !== 'object') return false;
  const r = value as Partial<CivicReport>;
  return typeof r.id === 'string' && typeof r.title === 'string' && typeof r.description === 'string' && typeof r.category === 'string' && typeof r.createdAt === 'string' && typeof r.status === 'string' && typeof r.severity === 'number' && !!r.impact && Array.isArray(r.evidence);
}
