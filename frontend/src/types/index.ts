export type ReportStatus = 'Reported' | 'Under Review' | 'Assigned' | 'In Progress' | 'Awaiting Verification' | 'Resolved';
export type Impact = { safety: number; health: number; accessibility: number; environment: number };
export type Evidence = { id: string; name: string; mime: string; data: string; width: number; height: number; size: number };
export type CivicReport = {
  id: string; title: string; description: string; category: string; severity: number; impact: Impact;
  affectedPopulation: number; ward: string; neighborhood: string; location: string; lat: number | null; lng: number | null;
  assetId: string; departmentId: string; status: ReportStatus; createdAt: string; resolvedAt?: string;
  recurrenceCount: number; evidence: Evidence[]; maintenanceHistory: Array<{ at: string; note: string }>;
};
export type Workspace = { schemaVersion: 1; app: 'HEILOS InfraWeave'; updatedAt: string; reports: CivicReport[] };
