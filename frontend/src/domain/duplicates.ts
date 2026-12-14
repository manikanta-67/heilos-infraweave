import type { CivicReport } from '../types';
const normalize = (s: string) => s.toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(x => x.length > 2);
export function textSimilarity(a: string, b: string): number {
  const A = new Set(normalize(a)), B = new Set(normalize(b));
  if (!A.size || !B.size) return 0;
  let intersection = 0; A.forEach(token => { if (B.has(token)) intersection += 1; });
  return intersection / (A.size + B.size - intersection);
}
export function haversineKm(a: Pick<CivicReport, 'lat' | 'lng'>, b: Pick<CivicReport, 'lat' | 'lng'>): number | null {
  if (a.lat === null || a.lng === null || b.lat === null || b.lng === null) return null;
  const rad = (degree: number) => degree * Math.PI / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
}
export function duplicateCandidates(candidate: CivicReport, reports: CivicReport[]) {
  return reports.filter(report => report.id !== candidate.id).map(report => {
    const sameCategory = report.category === candidate.category;
    const sameArea = Boolean((candidate.ward && report.ward && candidate.ward.toLowerCase() === report.ward.toLowerCase()) || (candidate.neighborhood && report.neighborhood && candidate.neighborhood.toLowerCase() === report.neighborhood.toLowerCase()));
    const distanceKm = haversineKm(candidate, report);
    const similarity = textSimilarity(candidate.description, report.description);
    const nearby = distanceKm !== null ? distanceKm <= 0.5 : sameArea;
    const probability = (sameCategory ? 0.4 : 0) + (nearby ? 0.35 : 0) + similarity * 0.25;
    return { report, distanceKm, similarity, probability, sameCategory, sameArea };
  }).filter(item => item.probability >= 0.45 && (item.distanceKm === null ? item.sameArea || item.similarity >= 0.35 : item.distanceKm <= 2 || item.similarity >= 0.4)).sort((a, b) => b.probability - a.probability);
}
