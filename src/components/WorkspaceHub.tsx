import { useState, useEffect, useMemo } from 'react';
import {
  Cloud, GraduationCap, RefreshCw, FileText, ArrowRight,
  ExternalLink, ShieldAlert, Link2, FolderPlus, FolderSymlink, Trash2, FolderOpen,
} from 'lucide-react';
import { Subject } from '../types';
import { ClassroomIntegrationService } from '../services/ClassroomIntegrationService';
import BlurFade from './ui/BlurFade';
import BorderBeam from './ui/BorderBeam';

interface WorkspaceHubProps {
  subjects: Subject[];
  selectedSubject: Subject | null;
  user: any;
  accessToken: string | null;
  onLogin: () => void;
  onLogout: () => void;
  onRefreshSubjects: () => void;
}

interface ClassroomCourse { id: string; name: string; section?: string; }
interface ClassroomMaterial { id: string; title: string; type: 'material' | 'coursework'; mimeType?: string; alternateLink?: string; source: string; description?: string; }
interface ClassroomMapping { id: string; course_id: string; course_name: string; subject_id: string; folder_id?: string; folder_name?: string; }
interface ClassroomFolder { id: string; name: string; mimeType: string; }

const formatSyncTime = (d: Date | null) =>
  d ? `${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · ${d.toLocaleDateString([], { month: 'short', day: 'numeric' })}` : 'Not synced yet';

export default function WorkspaceHub({
  subjects, selectedSubject, user, accessToken, onLogin, onLogout, onRefreshSubjects,
}: WorkspaceHubProps) {
  const [importSubjectId, setImportSubjectId] = useState('');
  const [lastSyncTime, setLastSyncTime] = useState<Date | null>(null);
  const [syncState, setSyncState] = useState<'idle' | 'syncing' | 'success' | 'failed'>('idle');

  const [courses, setCourses] = useState<ClassroomCourse[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [courseMaterials, setCourseMaterials] = useState<ClassroomMaterial[]>([]);
  const [loadingCourses, setLoadingCourses] = useState(false);
  const [loadingMaterials, setLoadingMaterials] = useState(false);

  const [ingestionStatus, setIngestionStatus] = useState('');
  const [ingestingId, setIngestingId] = useState<string | null>(null);
  const [importLogs, setImportLogs] = useState<Array<{ name: string; type: string; time: string; status: 'success' | 'failed' }>>([]);

  const [mappings, setMappings] = useState<ClassroomMapping[]>([]);
  const [loadingMappings, setLoadingMappings] = useState(false);
  const [subfolders, setSubfolders] = useState<ClassroomFolder[]>([]);
  const [loadingFolders, setLoadingFolders] = useState(false);
  const [selectedMappingCourseId, setSelectedMappingCourseId] = useState('');
  const [selectedMappingSubjectId, setSelectedMappingSubjectId] = useState('');
  const [selectedMappingFolderId, setSelectedMappingFolderId] = useState('');
  const [savingMapping, setSavingMapping] = useState(false);
  const [expandedMappingId, setExpandedMappingId] = useState<string | null>(null);
  const [expandedMappingFiles, setExpandedMappingFiles] = useState<any[]>([]);
  const [loadingExpandedFiles, setLoadingExpandedFiles] = useState(false);

  const classroomService = useMemo(() => new ClassroomIntegrationService(accessToken), [accessToken]);

  const fetchMappings = async () => {
    setLoadingMappings(true);
    try { setMappings(await ClassroomIntegrationService.fetchMappings()); }
    finally { setLoadingMappings(false); }
  };

  useEffect(() => { if (!user) setMappings([]); }, [user]);
  useEffect(() => { if (selectedSubject && !importSubjectId) setImportSubjectId(selectedSubject.id); }, [selectedSubject]);
  useEffect(() => { if (courses.length > 0 && !selectedMappingCourseId) setSelectedMappingCourseId(courses[0].id); }, [courses]);
  useEffect(() => { if (subjects.length > 0 && !selectedMappingSubjectId) setSelectedMappingSubjectId(subjects[0].id); }, [subjects]);

  useEffect(() => {
    if (selectedMappingCourseId && accessToken) {
      setLoadingFolders(true);
      classroomService.fetchCourseFolders(selectedMappingCourseId)
        .then(setSubfolders)
        .catch(() => setSubfolders([]))
        .finally(() => setLoadingFolders(false));
      setSelectedMappingFolderId('');
    } else setSubfolders([]);
  }, [selectedMappingCourseId]);

  useEffect(() => {
    if (accessToken) {
      setSyncState('syncing');
      Promise.all([fetchCourses(), fetchMappings()])
        .then(() => { setLastSyncTime(new Date()); setSyncState('success'); })
        .catch(() => setSyncState('failed'));
    } else { setCourses([]); setSelectedCourseId(''); setCourseMaterials([]); }
  }, [accessToken]);

  useEffect(() => {
    if (selectedCourseId && accessToken) {
      setLoadingMaterials(true);
      classroomService.fetchCourseMaterials(selectedCourseId)
        .then(setCourseMaterials)
        .catch(() => setCourseMaterials([]))
        .finally(() => setLoadingMaterials(false));
    } else setCourseMaterials([]);
  }, [selectedCourseId]);

  useEffect(() => {
    if (expandedMappingId && accessToken) {
      setLoadingExpandedFiles(true);
      classroomService.fetchMappedFiles(expandedMappingId)
        .then(setExpandedMappingFiles)
        .catch(() => setExpandedMappingFiles([]))
        .finally(() => setLoadingExpandedFiles(false));
    } else setExpandedMappingFiles([]);
  }, [expandedMappingId]);

  const fetchCourses = async () => {
    setLoadingCourses(true);
    try {
      const data = await classroomService.fetchCourses();
      setCourses(data);
      setSelectedCourseId((prev) => (prev && data.some((c) => c.id === prev) ? prev : data[0]?.id || ''));
    } finally { setLoadingCourses(false); }
  };

  const loadPickerLibrary = (): Promise<void> =>
    new Promise((resolve, reject) => {
      const anyWin = window as any;
      if (anyWin.gapi?.load) { anyWin.gapi.load('picker', { callback: resolve, onerror: reject }); return; }
      const id = setInterval(() => {
        if (anyWin.gapi?.load) { clearInterval(id); anyWin.gapi.load('picker', { callback: resolve, onerror: reject }); }
      }, 100);
      setTimeout(() => { clearInterval(id); reject(new Error('Google Picker script unavailable.')); }, 6000);
    });

  const handleOpenPicker = async () => {
    if (!accessToken || !importSubjectId) return;
    try {
      setIngestionStatus('Opening Google Picker…');
      await loadPickerLibrary();
      const anyWin = window as any;
      const origin = window.location.ancestorOrigins?.length
        ? window.location.ancestorOrigins[window.location.ancestorOrigins.length - 1]
        : window.location.origin;
      new anyWin.google.picker.PickerBuilder()
        .addView(anyWin.google.picker.ViewId.DOCS)
        .setOAuthToken(accessToken)
        .setOrigin(origin)
        .setCallback(async (data: any) => {
          if (data.action === anyWin.google.picker.Action.PICKED) {
            const f = data.docs[0];
            await handleImportDriveFile(f.id, f.name, f.mimeType);
          } else if (data.action === anyWin.google.picker.Action.CANCEL) setIngestionStatus('');
        })
        .build()
        .setVisible(true);
    } catch (e: any) { alert(e.message); setIngestionStatus(''); }
  };

  const handleImportDriveFile = async (fileId: string, filename: string, mimeType: string, targetId = importSubjectId) => {
    setIngestionStatus(`Importing "${filename}"…`);
    setIngestingId(fileId);
    try {
      const res = await fetch('/api/drive/ingest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ fileId, filename, mimeType, subject_id: targetId }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setImportLogs((p) => [{ name: filename, type: 'Drive', time: new Date().toLocaleTimeString(), status: 'success' }, ...p]);
      setIngestionStatus(`Imported "${filename}" (${data?.chunks_created ?? 0} chunks).`);
      onRefreshSubjects();
    } catch (e: any) {
      setImportLogs((p) => [{ name: filename, type: 'Drive', time: new Date().toLocaleTimeString(), status: 'failed' }, ...p]);
      setIngestionStatus(`Import failed: ${e.message}`);
    } finally { setIngestingId(null); }
  };

  const handleImportCoursework = async (m: ClassroomMaterial) => {
    if (!importSubjectId) return;
    setIngestingId(m.id);
    setIngestionStatus(`Mapping "${m.title}" to PYQs…`);
    try {
      const res = await fetch('/api/pyqs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject_id: importSubjectId,
          year: new Date().getFullYear(),
          question_text: `${m.title}\n\n${m.description || ''}\n\n*Source: Google Classroom*`,
          marks: 10,
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setImportLogs((p) => [{ name: m.title, type: 'Assignment', time: new Date().toLocaleTimeString(), status: 'success' }, ...p]);
      setIngestionStatus(`Added "${m.title}" to PYQ archive.`);
    } catch (e: any) {
      setImportLogs((p) => [{ name: m.title, type: 'Assignment', time: new Date().toLocaleTimeString(), status: 'failed' }, ...p]);
      setIngestionStatus(`Failed: ${e.message}`);
    } finally { setIngestingId(null); }
  };

  const handleSaveMapping = async () => {
    if (!selectedMappingCourseId || !selectedMappingSubjectId) return;
    setSavingMapping(true);
    try {
      const course = courses.find((c) => c.id === selectedMappingCourseId);
      const folder = subfolders.find((f) => f.id === selectedMappingFolderId);
      await ClassroomIntegrationService.createMapping({
        course_id: selectedMappingCourseId,
        course_name: course?.name || 'Course',
        subject_id: selectedMappingSubjectId,
        folder_id: selectedMappingFolderId || undefined,
        folder_name: folder?.name,
      });
      await fetchMappings();
      setIngestionStatus(`Linked "${course?.name || 'Course'}".`);
    } catch (e: any) { alert(e.message); } finally { setSavingMapping(false); }
  };

  const handleDeleteMapping = async (id: string) => {
    await ClassroomIntegrationService.deleteMapping(id);
    setMappings((prev) => prev.filter((m) => m.id !== id));
    if (expandedMappingId === id) { setExpandedMappingId(null); setExpandedMappingFiles([]); }
  };

  const handleManualSync = async () => {
    if (syncState === 'syncing') return;
    setSyncState('syncing');
    try {
      if (accessToken) {
        await fetchCourses();
        if (selectedCourseId) setCourseMaterials(await classroomService.fetchCourseMaterials(selectedCourseId));
      }
      await fetchMappings();
      onRefreshSubjects();
      setLastSyncTime(new Date());
      setSyncState('success');
      setIngestionStatus('Workspace synchronized.');
    } catch { setSyncState('failed'); }
  };

  return (
    <div id="workspace-hub" className="mx-auto max-w-[900px] space-y-6">
      {/* Header */}
      <BlurFade delay={0.02}>
        <header className="folio-card rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-accent">
              Optional Integration
            </span>
            <h1 className="font-serif text-3xl sm:text-4xl font-medium text-ink mt-0.5">
              Google Workspace
            </h1>
            <p className="text-sm text-ink-muted mt-1">
              Pull lecture PDFs from Drive and map Classroom assignments automatically.
            </p>
          </div>
          {user ? (
            <div className="flex items-center gap-3">
              <div className="text-right">
                <p className="text-xs font-medium text-ink">{user.email}</p>
                <p className="font-mono text-[10px] text-ok">{formatSyncTime(lastSyncTime)}</p>
              </div>
              <button type="button" onClick={onLogout} className="folio-btn-ghost rounded-xl px-3.5 py-2 text-xs cursor-pointer">
                Sign Out
              </button>
            </div>
          ) : null}
        </header>
      </BlurFade>

      {!user ? (
        <BlurFade delay={0.06}>
          <section className="folio-card rounded-3xl py-16 px-8 text-center space-y-6">
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-accent-soft text-accent border border-accent-border">
              <Cloud className="h-7 w-7" />
            </span>
            <div className="space-y-2 max-w-md mx-auto">
              <h2 className="font-serif text-3xl font-medium text-ink">Sync your coursework</h2>
              <p className="text-sm text-ink-muted leading-relaxed">
                Tattva works completely locally without an account. Link Google only if you want one-click Drive and Classroom imports.
              </p>
            </div>
            <button
              type="button"
              onClick={onLogin}
              className="folio-btn-primary inline-flex items-center gap-3 rounded-xl px-6 py-3 text-sm font-medium cursor-pointer"
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" className="h-4 w-4">
                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
              </svg>
              Sign in with Google
            </button>
          </section>
        </BlurFade>
      ) : (
        <div className="space-y-6">
          <div className="folio-card relative overflow-hidden rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            {syncState === 'syncing' && <BorderBeam size={140} duration={3.5} />}
            <div className="flex items-center gap-3 flex-wrap">
              <label className="text-xs text-ink-muted">Import into:</label>
              <select value={importSubjectId} onChange={(e) => setImportSubjectId(e.target.value)} className="folio-input tattava-select rounded-xl py-1.5 pl-3 text-xs font-medium cursor-pointer">
                {subjects.map((s) => <option key={s.id} value={s.id}>{s.code} — {s.name}</option>)}
              </select>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={handleOpenPicker} className="folio-btn-accent rounded-xl px-4 py-2 text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
                <Cloud className="h-3.5 w-3.5" /> Open Drive Picker
              </button>
              <button type="button" onClick={handleManualSync} disabled={syncState === 'syncing'} className="folio-btn-ghost rounded-xl px-3.5 py-2 text-xs flex items-center gap-1.5 cursor-pointer">
                <RefreshCw className={`h-3.5 w-3.5 ${syncState === 'syncing' ? 'animate-spin text-accent' : ''}`} /> Sync
              </button>
            </div>
          </div>

          {ingestionStatus && (
            <div className="rounded-xl px-4 py-3 text-xs flex items-center justify-between" style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--ink)' }}>
              <span>{ingestionStatus}</span>
              <button type="button" onClick={() => setIngestionStatus('')} className="text-ink-muted hover:text-ink cursor-pointer">Dismiss</button>
            </div>
          )}

          {/* Classroom Feed */}
          <section className="folio-card rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-2xl font-medium text-ink flex items-center gap-2.5">
                <GraduationCap className="h-5 w-5 text-accent" /> Classroom Courses
              </h2>
              <button type="button" onClick={fetchCourses} className="folio-btn-ghost rounded-lg p-2 cursor-pointer" aria-label="Reload courses">
                <RefreshCw className={`h-3.5 w-3.5 ${loadingCourses ? 'animate-spin text-accent' : ''}`} />
              </button>
            </div>

            {courses.length === 0 ? (
              <div className="folio-inset rounded-xl p-6 text-center text-sm text-ink-muted flex flex-col items-center gap-2">
                <ShieldAlert className="h-5 w-5 text-ink-subtle" /> No Classroom courses found.
              </div>
            ) : (
              <div className="space-y-4">
                <select value={selectedCourseId} onChange={(e) => setSelectedCourseId(e.target.value)} className="folio-input tattava-select w-full rounded-xl py-2.5 pl-3 text-sm cursor-pointer">
                  {courses.map((c) => <option key={c.id} value={c.id}>{c.name} {c.section ? `(${c.section})` : ''}</option>)}
                </select>
                {loadingMaterials ? (
                  <p className="text-xs text-ink-muted text-center py-6">Loading resources…</p>
                ) : courseMaterials.length === 0 ? (
                  <p className="text-xs italic text-ink-muted text-center py-6">No materials or assignments yet.</p>
                ) : (
                  <div className="folio-inset rounded-xl divide-y divide-[var(--border)] max-h-80 overflow-y-auto">
                    {courseMaterials.map((item) => (
                      <div key={item.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0">
                          <span className="font-mono text-[10px] uppercase text-accent">{item.type}</span>
                          <p className="text-sm font-medium text-ink truncate">{item.title}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          {item.alternateLink && (
                            <a href={item.alternateLink} target="_blank" rel="noopener noreferrer" className="folio-btn-ghost rounded-lg p-2">
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          )}
                          {item.type === 'material' ? (
                            <button type="button" onClick={() => handleImportDriveFile(item.id, item.title, item.mimeType || 'application/pdf')} disabled={ingestingId === item.id} className="folio-btn-primary rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer">
                              {ingestingId === item.id ? 'Syncing…' : 'Import'}
                            </button>
                          ) : (
                            <button type="button" onClick={() => handleImportCoursework(item)} disabled={ingestingId === item.id} className="folio-btn-accent rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer">
                              {ingestingId === item.id ? 'Mapping…' : 'Map PYQ'}
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Folder Mapping & Recent Imports */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="folio-card rounded-2xl p-6 space-y-4">
              <h2 className="font-serif text-2xl font-medium text-ink flex items-center gap-2">
                <FolderSymlink className="h-5 w-5 text-accent" /> Folder Mapper
              </h2>
              <div className="space-y-2.5">
                <select value={selectedMappingCourseId} onChange={(e) => setSelectedMappingCourseId(e.target.value)} className="folio-input tattava-select w-full rounded-xl py-2 pl-3 text-xs cursor-pointer">
                  <option value="" disabled>Select course…</option>
                  {courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <select value={selectedMappingSubjectId} onChange={(e) => setSelectedMappingSubjectId(e.target.value)} className="folio-input tattava-select w-full rounded-xl py-2 pl-3 text-xs cursor-pointer">
                  <option value="" disabled>Select subject…</option>
                  {subjects.map((s) => <option key={s.id} value={s.id}>{s.code} — {s.name}</option>)}
                </select>
                {loadingFolders ? (
                  <p className="text-xs text-ink-muted">Loading subfolders…</p>
                ) : subfolders.length > 0 ? (
                  <select value={selectedMappingFolderId} onChange={(e) => setSelectedMappingFolderId(e.target.value)} className="folio-input tattava-select w-full rounded-xl py-2 pl-3 text-xs cursor-pointer">
                    <option value="">Course Root Folder</option>
                    {subfolders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                  </select>
                ) : null}
                <button type="button" onClick={handleSaveMapping} disabled={savingMapping} className="folio-btn-primary w-full rounded-xl py-2 text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer">
                  <Link2 className="h-3.5 w-3.5" /> {savingMapping ? 'Linking…' : 'Link Folder'}
                </button>
              </div>

              <div className="space-y-2 pt-2">
                {loadingMappings ? (
                  <p className="text-xs text-ink-muted">Loading…</p>
                ) : mappings.map((m) => (
                  <div key={m.id} className="folio-inset rounded-xl p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-ink truncate flex items-center gap-1">
                          {m.course_name} <ArrowRight className="h-3 w-3 text-ink-subtle" /> {subjects.find((s) => s.id === m.subject_id)?.code}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button type="button" onClick={() => setExpandedMappingId(expandedMappingId === m.id ? null : m.id)} className="folio-btn-ghost rounded-lg p-1.5 cursor-pointer" aria-label="Browse folder">
                          <FolderOpen className="h-3.5 w-3.5" />
                        </button>
                        <button type="button" onClick={() => handleDeleteMapping(m.id)} className="folio-btn-ghost rounded-lg p-1.5 cursor-pointer" style={{ color: 'var(--danger)' }} aria-label="Remove mapping">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    {expandedMappingId === m.id && (
                      <div className="pt-2 space-y-1.5" style={{ borderTop: '1px solid var(--border)' }}>
                        {loadingExpandedFiles ? <p className="text-xs text-ink-muted">Scanning…</p> : expandedMappingFiles.map((f) => (
                          <div key={f.id} className="flex items-center justify-between gap-2 text-xs">
                            <span className="truncate flex items-center gap-1.5 text-ink-secondary"><FileText className="h-3 w-3 text-accent shrink-0" />{f.name}</span>
                            <button type="button" onClick={() => handleImportDriveFile(f.id, f.name, f.mimeType, m.subject_id)} className="text-accent font-mono text-[10px] hover:underline cursor-pointer">Sync</button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>

            <section className="folio-card rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-2xl font-medium text-ink flex items-center gap-2">
                  <FolderPlus className="h-5 w-5 text-accent" /> Import Activity
                </h2>
                <span className="font-mono text-xs text-ink-muted">{importLogs.length}</span>
              </div>
              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {importLogs.length === 0 ? (
                  <p className="text-sm italic text-ink-muted py-6 text-center">No imports yet.</p>
                ) : importLogs.map((l, i) => (
                  <div key={i} className="folio-inset rounded-xl p-3 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-ink truncate">{l.name}</p>
                      <p className="font-mono text-[10px] text-ink-subtle">{l.time} · {l.type}</p>
                    </div>
                    <span className="font-mono text-[10px] uppercase" style={{ color: l.status === 'success' ? 'var(--ok)' : 'var(--danger)' }}>
                      {l.status}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
