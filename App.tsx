import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { calculatePriority } from './domain/scoring';
import { classifyDescription } from './domain/classification';
import { duplicateCandidates } from './domain/duplicates';
import { emptyWorkspace, loadWorkspace, saveWorkspace } from './services/storage';
import type { CivicReport, ReportStatus, Workspace } from './types';
import './app.css';

const CATEGORIES = ['Road damage','Potholes','Garbage accumulation','Drainage problems','Water leakage','Flooding','Broken streetlights','Damaged footpaths','Accessibility obstacles','Fallen trees','Damaged public property','Traffic signal failures','Public toilet maintenance','General infrastructure'];
const NAV = ['Overview','Civic reporting','Report management','Issue intelligence','Geographical map','Public assets','Departments','Maintenance work orders','Resolution verification','Neighborhood analytics','Priority analysis','Historical trends','Data import / export','Privacy & settings'];
const newId = () => `CGR-${Date.now().toString(36).toUpperCase()}`;
const HTML_ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const safe = (text: string) => text.replace(/[&<>"']/g, char => HTML_ENTITIES[char] ?? char);

function initialWorkspace(): Workspace {
  try { return loadWorkspace() as Workspace; } catch { return emptyWorkspace() as Workspace; }
}

export default function App() {
  const [workspace, setWorkspace] = useState<Workspace>(initialWorkspace);
  const [page, setPage] = useState('Overview');
  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState('');
  const [draft, setDraft] = useState({ title: '', description: '', category: '', severity: 3, ward: '' });
  const reports = workspace.reports;
  const openCount = reports.filter(report => report.status !== 'Resolved').length;
  const priorities = useMemo(() => reports.map(report => ({ report, result: calculatePriority(report, new Date(), report.recurrenceCount) })).sort((a,b) => b.result.score - a.result.score), [reports]);
  const filtered = reports.filter(report => [report.title, report.id, report.description, report.ward].join(' ').toLowerCase().includes(query.toLowerCase()));
  const persist = (next: Workspace) => { try { saveWorkspace(next); setWorkspace({ ...next }); setNotice('Saved in this browser.'); } catch (error) { setNotice(error instanceof Error ? error.message : 'Could not save local data.'); } };
  const createReport = (event: FormEvent) => {
    event.preventDefault();
    if (!draft.title.trim() || !draft.description.trim() || !draft.category) { setNotice('Title, description, and category are required.'); return; }
    const classification = classifyDescription(draft.description);
    const report: CivicReport = { id: newId(), title: draft.title.trim(), description: draft.description.trim(), category: draft.category, severity: draft.severity, impact: { safety: 0, health: 0, accessibility: 0, environment: 0 }, affectedPopulation: 0, ward: draft.ward.trim(), neighborhood: '', location: '', lat: null, lng: null, assetId: '', departmentId: '', status: 'Reported', createdAt: new Date().toISOString(), recurrenceCount: 0, evidence: [], maintenanceHistory: [] };
    const matches = duplicateCandidates(report, reports);
    if (matches.length && !window.confirm(`${matches.length} possible duplicate report(s) found. Save as a separate observation anyway?`)) return;
    const next = { ...workspace, reports: [report, ...reports] }; persist(next); setDraft({ title: '', description: '', category: '', severity: 3, ward: '' }); setNotice(`Report saved. Rule-based classifier detected ${classification.language.toUpperCase()} text with ${classification.candidates.length} matching category candidate(s).`); setPage('Report management');
  };
  const updateStatus = (report: CivicReport, status: ReportStatus) => {
    const next = { ...workspace, reports: reports.map(item => item.id === report.id ? { ...item, status, resolvedAt: status === 'Resolved' ? new Date().toISOString() : undefined } : item) }; persist(next);
  };
  const exportBackup = () => { const blob = new Blob([JSON.stringify(workspace, null, 2)], { type: 'application/json' }); const url = URL.createObjectURL(blob); const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'HEILOS InfraWeave-backup.json'; anchor.click(); URL.revokeObjectURL(url); };

  return <div className="react-shell">
    <aside className="react-sidebar"><div className="react-brand"><span>◇</span><div><strong>HEILOS InfraWeave</strong><small>HEILOS.TECH INFRASTRUCTURE</small></div></div><p className="react-label">WORKSPACE</p>{NAV.map(item => <button key={item} className={page === item ? 'selected' : ''} onClick={() => setPage(item)}>{item}</button>)}<div className="react-offline">● Local-only workspace</div></aside>
    <main className="react-main"><header><span>Workspace / <b>{page}</b></span><button onClick={exportBackup}>Export backup</button></header><div className="react-content">
      <div className="react-heading"><div><small>COMMUNITY OPERATIONS</small><h1>{page === 'Overview' ? 'Infrastructure overview' : page}</h1><p>Local-first civic observations, coordination, and explainable intelligence.</p></div>{page !== 'Civic reporting' && <button className="primary" onClick={() => setPage('Civic reporting')}>＋ New report</button>}</div>
      {notice && <div className="react-notice" role="status">{notice}<button onClick={() => setNotice('')}>×</button></div>}
      {page === 'Overview' && <><div className="react-stats"><article><small>Total reports</small><strong>{reports.length}</strong></article><article><small>Open issues</small><strong>{openCount}</strong></article><article><small>Verified resolved</small><strong>{reports.length-openCount}</strong></article><article><small>Critical priority</small><strong>{priorities.filter(x => x.result.classification === 'Critical' && x.report.status !== 'Resolved').length}</strong></article></div><section className="react-panel"><h2>Highest priority open issues</h2><ReportRows items={priorities.filter(x => x.report.status !== 'Resolved').slice(0,5)} updateStatus={updateStatus}/></section></>}
      {page === 'Civic reporting' && <section className="react-panel"><h2>Create a civic report</h2><form className="react-form" onSubmit={createReport}><label>Title<input value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value })} required maxLength={100}/></label><label>Category<select value={draft.category} onChange={e => setDraft({ ...draft, category: e.target.value })} required><option value="">Select category</option>{CATEGORIES.map(category => <option key={category}>{category}</option>)}</select></label><label>Severity<select value={draft.severity} onChange={e => setDraft({ ...draft, severity: Number(e.target.value) })}>{[1,2,3,4,5].map(x => <option value={x} key={x}>{x} / 5</option>)}</select></label><label>Ward<input value={draft.ward} onChange={e => setDraft({ ...draft, ward: e.target.value })} maxLength={80}/></label><label className="span-2">Description<textarea value={draft.description} onChange={e => setDraft({ ...draft, description: e.target.value })} required rows={4}/></label><p className="span-2 muted">Descriptions are checked locally for English, Hindi, and Telugu rule matches. No trained AI model is used.</p><button className="primary" type="submit">Save report</button></form></section>}
      {page === 'Report management' && <section className="react-panel"><div className="react-toolbar"><input placeholder="Search reports..." value={query} onChange={e => setQuery(e.target.value)}/><span>{filtered.length} records</span></div><ReportRows items={filtered.map(report => ({ report, result: calculatePriority(report, new Date(), report.recurrenceCount) }))} updateStatus={updateStatus}/></section>}
      {page === 'Issue intelligence' && <section className="react-panel"><h2>Issue intelligence</h2><p>Priority is calculated by a deterministic 0–100 model. Possible duplicates are suggested, never merged automatically.</p><ReportRows items={priorities} updateStatus={updateStatus}/>{reports.length === 0 && <p className="react-empty">Create reports to calculate similarity and priority.</p>}</section>}
      {page === 'Priority analysis' && <section className="react-panel"><h2>Explainable priority factors</h2>{priorities.map(({ report, result }) => <article className="react-priority" key={report.id}><div><strong>{safe(report.title)}</strong><small>{result.score}/100 · {result.classification}</small></div><progress max="100" value={result.score}/><details><summary>Inspect contributing factors</summary><ul>{result.factors.map(f => <li key={f.name}>{f.name}: {f.points.toFixed(1)} / {f.maximum}</li>)}</ul></details></article>)}</section>}
      {page === 'Data import / export' && <section className="react-panel"><h2>Workspace data</h2><p>{reports.length} report(s) currently stored locally.</p><button className="primary" onClick={exportBackup}>Download JSON backup</button><label className="react-file">Restore JSON backup<input type="file" accept="application/json,.json" onChange={async e => { const file=e.target.files?.[0]; if(!file)return; try { const parsed=JSON.parse(await file.text()) as Workspace; if(parsed.app!=='HEILOS InfraWeave'||parsed.schemaVersion!==1||!Array.isArray(parsed.reports))throw new Error('Unsupported backup'); if(window.confirm('Replace current workspace with this backup?'))persist(parsed); } catch(err) { setNotice(err instanceof Error?err.message:'Invalid backup'); } e.currentTarget.value=''; }}/></label></section>}
      {page !== 'Overview' && page !== 'Civic reporting' && page !== 'Report management' && page !== 'Issue intelligence' && page !== 'Priority analysis' && page !== 'Data import / export' && <section className="react-panel"><h2>{page}</h2><p>This React companion screen shares the HEILOS InfraWeave local report model. Use the dependency-free browser workspace at <code>/</code> for the complete set of maintenance, asset, map, verification, and offline workflows.</p><p className="muted">The static browser workspace is the full functional interface; this React route is an additional typed demonstration shell.</p></section>}
      <footer className="react-footer">HEILOS InfraWeave · Offline-first · No backend · Your data stays in this browser profile</footer>
    </div></main>
  </div>;
}

function ReportRows({ items, updateStatus }: { items: Array<{ report: CivicReport; result: ReturnType<typeof calculatePriority> }>; updateStatus: (report: CivicReport, status: ReportStatus) => void }) {
  if (!items.length) return <div className="react-empty">No reports recorded yet. Add a civic report to begin.</div>;
  return <div className="react-table-wrap"><table className="react-table"><thead><tr><th>Report</th><th>Category</th><th>Priority</th><th>Status</th><th>Workflow</th></tr></thead><tbody>{items.map(({ report, result }) => <tr key={report.id}><td><strong>{safe(report.title)}</strong><small>{safe(report.id)}</small></td><td>{safe(report.category)}</td><td><b>{result.score}</b> <small>{result.classification}</small></td><td>{report.status}</td><td>{report.status === 'Resolved' ? <span>Resolved · verified</span> : <select aria-label={`Change status for ${report.title}`} value={report.status} onChange={e => updateStatus(report, e.target.value as ReportStatus)}>{['Reported','Under Review','Assigned','In Progress','Awaiting Verification'].map(status => <option key={status}>{status}</option>)}</select>}</td></tr>)}</tbody></table></div>;
}
