import type { CivicReport } from '../types';

export type ScoreFactor = { name: string; points: number; maximum: number; detail: string };
export type PriorityResult = { score: number; classification: 'Critical' | 'High' | 'Medium' | 'Low'; factors: ScoreFactor[] };

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function calculatePriority(report: CivicReport, referenceTime: Date, recurrence = report.recurrenceCount): PriorityResult {
  if (Number.isNaN(referenceTime.getTime())) throw new Error('referenceTime must be a valid date');
  const created = Date.parse(report.createdAt);
  const ageDays = Number.isFinite(created) ? Math.max(0, (referenceTime.getTime() - created) / 86_400_000) : 0;
  const severity = clamp(Number(report.severity) || 1, 1, 5);
  const population = Math.max(0, Number(report.affectedPopulation) || 0);
  const stagePoints: Record<string, number> = { Reported: 5, 'Under Review': 4, Assigned: 3, 'In Progress': 2, 'Awaiting Verification': 1, Resolved: 0 };
  const factors: ScoreFactor[] = [
    { name: 'Severity', points: severity * 3, maximum: 15, detail: `Severity ${severity}/5 × 3` },
    { name: 'Public safety', points: clamp(Number(report.impact?.safety) || 0, 0, 20), maximum: 20, detail: 'Recorded safety impact.' },
    { name: 'Health', points: clamp(Number(report.impact?.health) || 0, 0, 15), maximum: 15, detail: 'Recorded health impact.' },
    { name: 'Accessibility', points: clamp(Number(report.impact?.accessibility) || 0, 0, 10), maximum: 10, detail: 'Recorded accessibility impact.' },
    { name: 'Environment', points: clamp(Number(report.impact?.environment) || 0, 0, 10), maximum: 10, detail: 'Recorded environmental impact.' },
    { name: 'Affected population', points: Math.min(10, population / 1000 * 10), maximum: 10, detail: `${population} people recorded; capped at 1,000.` },
    { name: 'Recurring incidents', points: Math.min(10, Math.max(0, recurrence) * 2), maximum: 10, detail: `${Math.max(0, recurrence)} related prior incident(s).` },
    { name: 'Issue age', points: Math.min(5, ageDays / 30), maximum: 5, detail: `${Math.floor(ageDays)} days since reporting; capped at 150 days.` },
    { name: 'Workflow state', points: stagePoints[report.status] ?? 5, maximum: 5, detail: `Workflow state: ${report.status}.` }
  ];
  const score = clamp(Math.round(factors.reduce((sum, factor) => sum + factor.points, 0)), 0, 100);
  const classification = score >= 80 ? 'Critical' : score >= 65 ? 'High' : score >= 40 ? 'Medium' : 'Low';
  return { score, classification, factors };
}
