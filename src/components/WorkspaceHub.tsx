import React, { useState, useEffect, useMemo } from 'react';
import {
  Cloud, BookOpen, GraduationCap, RefreshCw, FileText, ArrowRight,
  AlertCircle, ExternalLink, UserCheck, ShieldAlert, Link2, FolderPlus,
  FolderSymlink, Trash2, FolderOpen,
} from 'lucide-react';
import { Subject } from '../types';
import { ClassroomIntegrationService } from '../services/ClassroomIntegrationService';
import TiltCard from './TiltCard';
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

interface ClassroomCourse {
  id: string;
  name: string;
  section?: string;
  descriptionHeading?: string;
}

interface ClassroomMaterial {
  id: string;
  title: string;
  type: 'material' | 'coursework';
  mimeType?: string;
  alternateLink?: string;
  source: string;
  description?: string;
}

interface ClassroomMapping {
  id: string;
  course_id: string;
  course_name: string;
  subject_id: string;
  folder_id?: string;
  folder_name?: string;
}

interface ClassroomFolder {
  id: string;
  name: string;
  mimeType: string;
}

const formatSyncTime = (date: Date | null) => {
  if (!date) return 'Never synced';
  return (
    date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) +
    ' · ' +
    date.toLocaleDateString([], { month: 'short', day: 'numeric' })
  );
};

export default function WorkspaceHub({
  subjects,
  selectedSubject,
  user,
  accessToken,
  onLogin,
  onLogout,
  onRefreshSubjects,
}: WorkspaceHubProps) {
  const [importSubjectId, setImportSubjectId] = useState<string>('');
  const [lastSyncTime, setLastSyncTime] = useState<Date | null>(null);
  const [syncState, setSyncState] = useState<'idle' | 'syncing' | 'success' | 'failed'>('idle');

  const [courses, setCourses] = useState<ClassroomCourse[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string>('');
  const [courseMaterials, setCourseMaterials] = useState<ClassroomMaterial[]>([]);
  const [loadingCourses, setLoadingCourses] = useState<boolean>(false);
  const [loadingMaterials, setLoadingMaterials] = useState<boolean>(false);

  const [ingestionStatus, setIngestionStatus] = useState<string>('');
  const [ingestingId, setIngestingId] = useState<string | null>(null);
  const [importLogs, setImportLogs] = useState<
    Array<{ name: string; type: string; time: string; status: 'success' | 'failed' }>
  >([]);

  const [mappings, setMappings] = useState<ClassroomMapping[]>([]);
  const [loadingMappings, setLoadingMappings] = useState<boolean>(false);
  const [subfolders, setSubfolders] = useState<ClassroomFolder[]>([]);
  const [loadingFolders, setLoadingFolders] = useState<boolean>(false);

  const [selectedMappingCourseId, setSelectedMappingCourseId] = useState<string>('');
  const [selectedMappingSubjectId, setSelectedMappingSubjectId] = useState<string>('');
  const [selectedMappingFolderId, setSelectedMappingFolderId] = useState<string>('');
  const [savingMapping, setSavingMapping] = useState<boolean>(false);

  const [expandedMappingId, setExpandedMappingId] = useState<string | null>(null);
  const [expandedMappingFiles, setExpandedMappingFiles] = useState<any[]>([]);
  const [loadingExpandedFiles, setLoadingExpandedFiles] = useState<boolean>(false);

  const classroomService = useMemo(() => new ClassroomIntegrationService(accessToken), [accessToken]);

  const fetchMappings = async () => {
    setLoadingMappings(true);
    try {
      const data = await ClassroomIntegrationService.fetchMappings();
      setMappings(data);
    } catch (e) {
      console.error('Failed to fetch mappings:', e);
      throw e;
    } finally {
      setLoadingMappings(false);
    }
  };

  useEffect(() => {
    if (!user) setMappings([]);
  }, [user]);

  const fetchCourseFolders = async (courseId: string) => {
    if (!accessToken) return;
    setLoadingFolders(true);
    try {
      setSubfolders(await classroomService.fetchCourseFolders(courseId));
    } catch (e) {
      console.error('Failed to fetch course folders:', e);
      setSubfolders([]);
    } finally {
      setLoadingFolders(false);
    }
  };

  useEffect(() => {
    if (selectedMappingCourseId && accessToken) {
      fetchCourseFolders(selectedMappingCourseId);
      setSelectedMappingFolderId('');
    } else {
      setSubfolders([]);
    }
  }, [selectedMappingCourseId]);

  useEffect(() => {
    if (courses.length > 0 && !selectedMappingCourseId) {
      setSelectedMappingCourseId(courses[0].id);
    }
  }, [courses]);

  useEffect(() => {
    if (subjects.length > 0 && !selectedMappingSubjectId) {
      setSelectedMappingSubjectId(subjects[0].id);
    }
  }, [subjects]);

  const handleSaveMapping = async () => {
    if (!selectedMappingCourseId || !selectedMappingSubjectId) {
      alert('Please select a Classroom course and a Tattva Subject.');
      return;
    }
    setSavingMapping(true);
    try {
      const course = courses.find((c) => c.id === selectedMappingCourseId);
      const folder = subfolders.find((f) => f.id === selectedMappingFolderId);

      await ClassroomIntegrationService.createMapping({
        course_id: selectedMappingCourseId,
        course_name: course ? course.name : 'Unknown Course',
        subject_id: selectedMappingSubjectId,
        folder_id: selectedMappingFolderId || undefined,
        folder_name: folder ? folder.name : selectedMappingFolderId ? 'Mapped Subfolder' : undefined,
      });

      await fetchMappings();
      setIngestionStatus(`Mapped "${course?.name || 'Classroom Course'}" to target subject.`);
    } catch (e: any) {
      alert('Failed to save mapping: ' + e.message);
    } finally {
      setSavingMapping(false);
    }
  };

  const handleDeleteMapping = async (id: string) => {
    try {
      await ClassroomIntegrationService.deleteMapping(id);
      setMappings((prev) => prev.filter((m) => m.id !== id));
      if (expandedMappingId === id) {
        setExpandedMappingId(null);
        setExpandedMappingFiles([]);
      }
      setIngestionStatus('Mapping removed.');
    } catch (e: any) {
      alert('Failed to delete mapping: ' + e.message);
    }
  };

  const fetchExpandedMappingFiles = async (mappingId: string) => {
    if (!accessToken) return;
    setLoadingExpandedFiles(true);
    try {
      setExpandedMappingFiles(await classroomService.fetchMappedFiles(mappingId));
    } catch (e) {
      console.error('Failed to fetch files in mapped folder:', e);
      setExpandedMappingFiles([]);
    } finally {
      setLoadingExpandedFiles(false);
    }
  };

  useEffect(() => {
    if (expandedMappingId && accessToken) {
      fetchExpandedMappingFiles(expandedMappingId);
    } else {
      setExpandedMappingFiles([]);
    }
  }, [expandedMappingId]);

  const handleSyncMappedFile = async (
    mapping: ClassroomMapping,
    fileId: string,
    filename: string,
    mimeType: string
  ) => {
    setIngestionStatus(`Importing "${filename}"…`);
    setIngestingId(fileId);
    try {
      const res = await fetch('/api/drive/ingest', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ fileId, filename, mimeType, subject_id: mapping.subject_id }),
      });
      if (!res.ok) {
        const raw = await res.text();
        let message = `Sync failed (HTTP ${res.status})`;
        try {
          const errBody = JSON.parse(raw);
          if (errBody?.error) message = errBody.error;
        } catch {
          /* non-JSON */
        }
        throw new Error(message);
      }
      const data = await res.json();
      setImportLogs((prev) => [
        { name: filename, type: 'Folder Sync', time: new Date().toLocaleTimeString(), status: 'success' },
        ...prev,
      ]);
      setIngestionStatus(`Synced "${filename}" (${data?.chunks_created ?? 0} chunks).`);
      onRefreshSubjects();
    } catch (err: any) {
      setImportLogs((prev) => [
        { name: filename, type: 'Folder Sync', time: new Date().toLocaleTimeString(), status: 'failed' },
        ...prev,
      ]);
      setIngestionStatus(`Sync failed: ${err.message}`);
    } finally {
      setIngestingId(null);
    }
  };

  useEffect(() => {
    if (selectedSubject && !importSubjectId) setImportSubjectId(selectedSubject.id);
  }, [selectedSubject]);

  useEffect(() => {
    if (accessToken) {
      setSyncState('syncing');
      Promise.all([fetchCourses(), fetchMappings()])
        .then(() => {
          setLastSyncTime(new Date());
          setSyncState('success');
        })
        .catch(() => setSyncState('failed'));
    } else {
      setCourses([]);
      setSelectedCourseId('');
      setCourseMaterials([]);
    }
  }, [accessToken]);

  useEffect(() => {
    if (selectedCourseId && accessToken) {
      fetchCourseMaterials(selectedCourseId).catch(() => setCourseMaterials([]));
    } else {
      setCourseMaterials([]);
    }
  }, [selectedCourseId]);

  const fetchCourses = async () => {
    setLoadingCourses(true);
    try {
      const data = await classroomService.fetchCourses();
      setCourses(data);
      setSelectedCourseId((prev) =>
        prev && data.some((c) => c.id === prev) ? prev : data.length > 0 ? data[0].id : ''
      );
    } finally {
      setLoadingCourses(false);
    }
  };

  const fetchCourseMaterials = async (courseId: string) => {
    setLoadingMaterials(true);
    try {
      setCourseMaterials(await classroomService.fetchCourseMaterials(courseId));
    } finally {
      setLoadingMaterials(false);
    }
  };

  const loadPickerLibrary = (): Promise<void> => {
    return new Promise((resolve, reject) => {
      const anyWin = window as any;
      if (anyWin.gapi && anyWin.gapi.load) {
        anyWin.gapi.load('picker', { callback: resolve, onerror: reject });
      } else {
        const checkGapi = setInterval(() => {
          if (anyWin.gapi && anyWin.gapi.load) {
            clearInterval(checkGapi);
            anyWin.gapi.load('picker', { callback: resolve, onerror: reject });
          }
        }, 100);
        setTimeout(() => {
          clearInterval(checkGapi);
          reject(new Error('Google Client API (gapi) script could not be loaded.'));
        }, 6000);
      }
    });
  };

  const handleOpenPicker = async () => {
    if (!accessToken) {
      alert('Please sign in to Google Workspace first.');
      return;
    }
    if (!importSubjectId) {
      alert('Please select a target subject to import files into.');
      return;
    }
    try {
      setIngestionStatus('Opening Google Picker…');
      await loadPickerLibrary();
      const anyWin = window as any;
      const pickerOrigin =
        window.location.ancestorOrigins && window.location.ancestorOrigins.length > 0
          ? window.location.ancestorOrigins[window.location.ancestorOrigins.length - 1]
          : window.location.origin;

      const picker = new anyWin.google.picker.PickerBuilder()
        .addView(anyWin.google.picker.ViewId.DOCS)
        .setOAuthToken(accessToken)
        .setOrigin(pickerOrigin)
        .setCallback(async (data: any) => {
          if (data.action === anyWin.google.picker.Action.PICKED) {
            const file = data.docs[0];
            await handleImportDriveFile(file.id, file.name, file.mimeType);
          } else if (data.action === anyWin.google.picker.Action.CANCEL) {
            setIngestionStatus('');
          }
        })
        .build();
      picker.setVisible(true);
    } catch (err: any) {
      alert('Could not initialize Google Picker: ' + err.message);
      setIngestionStatus('');
    }
  };

  const handleImportDriveFile = async (fileId: string, filename: string, mimeType: string) => {
    setIngestionStatus(`Downloading and chunking "${filename}"…`);
    setIngestingId(fileId);
    try {
      const res = await fetch('/api/drive/ingest', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ fileId, filename, mimeType, subject_id: importSubjectId }),
      });
      if (!res.ok) {
        const raw = await res.text();
        let message = `Import failed (HTTP ${res.status})`;
        try {
          const errBody = JSON.parse(raw);
          if (errBody?.error) message = errBody.error;
        } catch {
          /* non-JSON */
        }
        throw new Error(message);
      }
      const data = await res.json();
      setImportLogs((prev) => [
        { name: filename, type: 'Drive File', time: new Date().toLocaleTimeString(), status: 'success' },
        ...prev,
      ]);
      setIngestionStatus(`Ingested ${data?.pages_processed ?? 0} pages (${data?.chunks_created ?? 0} vectors).`);
      onRefreshSubjects();
    } catch (err: any) {
      setImportLogs((prev) => [
        { name: filename, type: 'Drive File', time: new Date().toLocaleTimeString(), status: 'failed' },
        ...prev,
      ]);
      setIngestionStatus(`Import failed: ${err.message}`);
    } finally {
      setIngestingId(null);
    }
  };

  const handleImportCoursework = async (material: ClassroomMaterial) => {
    if (!importSubjectId) {
      alert('Please select a target subject to import questions into.');
      return;
    }
    const targetSubject = subjects.find((s) => s.id === importSubjectId);
    if (!targetSubject) return;

    setIngestionStatus(`Mapping assignment to ${targetSubject.code}…`);
    setIngestingId(material.id);

    try {
      const questionText = `${material.title}\n\nDescription:\n${material.description || 'No supplementary details provided.'}\n\n*Source: Google Classroom / Coursework Assignment*`;
      const res = await fetch('/api/pyqs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject_id: importSubjectId,
          year: new Date().getFullYear(),
          question_text: questionText,
          marks: 10,
        }),
      });
      if (!res.ok) {
        const raw = await res.text();
        let message = `Mapping failed (HTTP ${res.status})`;
        try {
          const errBody = JSON.parse(raw);
          if (errBody?.error) message = errBody.error;
        } catch {
          /* non-JSON */
        }
        throw new Error(message);
      }
      setImportLogs((prev) => [
        { name: material.title, type: 'Assignment', time: new Date().toLocaleTimeString(), status: 'success' },
        ...prev,
      ]);
      setIngestionStatus(`Added "${material.title}" to ${targetSubject.code} PYQ archive.`);
    } catch (err: any) {
      setImportLogs((prev) => [
        { name: material.title, type: 'Assignment', time: new Date().toLocaleTimeString(), status: 'failed' },
        ...prev,
      ]);
      setIngestionStatus(`Mapping failed: ${err.message}`);
    } finally {
      setIngestingId(null);
    }
  };

  const handleManualSync = async () => {
    if (syncState === 'syncing') return;
    setSyncState('syncing');
    setIngestionStatus('Synchronizing academic workspace…');
    try {
      if (accessToken) {
        await fetchCourses();
        if (selectedCourseId) await fetchCourseMaterials(selectedCourseId);
      }
      await fetchMappings();
      if (expandedMappingId && accessToken) await fetchExpandedMappingFiles(expandedMappingId);
      onRefreshSubjects();
      setLastSyncTime(new Date());
      setSyncState('success');
      setIngestionStatus('Workspace synchronized.');
      setImportLogs((prev) => [
        { name: 'Full Workspace Sync', type: 'Manual', time: new Date().toLocaleTimeString(), status: 'success' },
        ...prev,
      ]);
    } catch (err: any) {
      setSyncState('failed');
      setIngestionStatus(`Sync failed: ${err.message}`);
      setImportLogs((prev) => [
        { name: 'Full Workspace Sync', type: 'Manual', time: new Date().toLocaleTimeString(), status: 'failed' },
        ...prev,
      ]);
    }
  };

  const syncDotColor =
    syncState === 'syncing'
      ? 'var(--info)'
      : syncState === 'success'
      ? 'var(--ok)'
      : syncState === 'failed'
      ? 'var(--danger)'
      : 'var(--ink-subtle)';

  return (
    <div id="workspace-hub" className="space-y-6">
      {/* Target Course Header */}
      <BlurFade delay={0.02}>
        <div className="folio-card rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <span className="block font-mono text-[10px] uppercase tracking-[0.18em] text-ink-subtle">
              Target Course for Imports
            </span>
            <select
              aria-label="Target academic course"
              value={importSubjectId}
              onChange={(e) => setImportSubjectId(e.target.value)}
              className="folio-input tattava-select rounded-xl py-2 pl-3.5 font-serif text-xl font-medium cursor-pointer"
            >
              <option value="" disabled>
                Select subject…
              </option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} — {s.name}
                </option>
              ))}
            </select>
          </div>

          {user && (
            <div className="folio-inset flex items-center gap-3 rounded-xl px-4 py-2.5">
              <div className="text-right min-w-0">
                <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-ok">Connected</p>
                <p className="text-xs font-medium text-ink truncate max-w-[180px]">{user.email}</p>
              </div>
              <button
                type="button"
                onClick={onLogout}
                className="folio-btn-ghost rounded-lg px-3 py-1.5 font-mono text-[10px] cursor-pointer"
              >
                Disconnect
              </button>
            </div>
          )}
        </div>
      </BlurFade>

      {!user ? (
        <BlurFade delay={0.07}>
          <TiltCard className="folio-card rounded-2xl p-10 md:p-14 text-center max-w-2xl mx-auto" intensity={3}>
            <div className="space-y-6 mx-auto max-w-md">
              <div
                className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  border: '1px solid var(--accent-border)',
                  color: 'var(--accent)',
                }}
              >
                <Cloud className="h-6 w-6" />
              </div>

              <div className="space-y-2">
                <h2 className="font-serif text-3xl font-medium text-ink">
                  Connect Google Workspace
                </h2>
                <p className="text-xs text-ink-muted leading-relaxed">
                  Optional sync to import lecture slides from Google Drive and map Classroom assignments directly into your exam archive.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2.5 py-1">
                {[
                  { icon: Cloud, label: 'Drive' },
                  { icon: FileText, label: 'Picker' },
                  { icon: GraduationCap, label: 'Classroom' },
                ].map(({ icon: Icon, label }) => (
                  <div key={label} className="folio-inset rounded-xl p-3 space-y-1.5">
                    <Icon className="h-4 w-4 text-accent mx-auto" />
                    <p className="font-mono text-[10px] uppercase tracking-wider text-ink-secondary">
                      {label}
                    </p>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={onLogin}
                className="folio-btn-primary inline-flex items-center justify-center gap-2.5 rounded-xl px-6 py-3 font-mono text-xs font-medium cursor-pointer"
              >
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" className="h-4 w-4">
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                </svg>
                Sign in with Google
              </button>
            </div>
          </TiltCard>
        </BlurFade>
      ) : (
        <div className="space-y-6">
          {/* Sync Status Strip */}
          <div className="folio-card relative overflow-hidden rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {syncState === 'syncing' && <BorderBeam size={140} duration={3.5} />}
            <div className="flex items-center gap-3">
              <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: syncDotColor }} />
              <div className="text-xs">
                <p className="font-medium text-ink">
                  {syncState === 'syncing'
                    ? 'Syncing Classroom & Drive…'
                    : syncState === 'success'
                    ? 'Synchronized'
                    : syncState === 'failed'
                    ? 'Sync Error'
                    : 'Idle'}
                </p>
                <p className="font-mono text-[10px] text-ink-muted">{formatSyncTime(lastSyncTime)}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleManualSync}
              disabled={syncState === 'syncing'}
              className="folio-btn-ghost rounded-xl px-3.5 py-2 font-mono text-[11px] flex items-center gap-2 disabled:opacity-45 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-accent ${syncState === 'syncing' ? 'animate-spin' : ''}`} />
              Manual Sync
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8 space-y-6">
              {ingestionStatus && (
                <div
                  className="rounded-xl px-4 py-3 flex items-center justify-between gap-3"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    border: '1px solid var(--accent-border)',
                  }}
                >
                  <span className="font-mono text-[11px] text-ink flex items-center gap-2">
                    <RefreshCw className="h-3.5 w-3.5 text-accent animate-spin shrink-0" />
                    {ingestionStatus}
                  </span>
                  <button
                    type="button"
                    onClick={() => setIngestionStatus('')}
                    className="font-mono text-[10px] text-ink-muted hover:text-ink cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              {/* Drive Picker */}
              <div className="folio-card rounded-2xl p-6 space-y-4">
                <div className="flex items-center justify-between gap-4 flex-wrap">
                  <div className="flex items-center gap-3">
                    <Cloud className="h-5 w-5 text-accent" />
                    <div>
                      <h3 className="font-serif text-xl font-medium text-ink">Google Drive Importer</h3>
                      <p className="text-xs text-ink-muted">Import PDFs or Google Docs directly into your vector store.</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleOpenPicker}
                    className="folio-btn-accent rounded-xl px-4 py-2 font-mono text-[11px] font-medium flex items-center gap-2 cursor-pointer"
                  >
                    <Cloud className="h-3.5 w-3.5" />
                    Open Picker
                  </button>
                </div>
              </div>

              {/* Classroom Feed */}
              <div className="folio-card rounded-2xl p-6 space-y-5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <GraduationCap className="h-5 w-5 text-accent" />
                    <div>
                      <h3 className="font-serif text-xl font-medium text-ink">Classroom Syllabi Feed</h3>
                      <p className="text-xs text-ink-muted">Pull reference handouts or map assignments as PYQs.</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={fetchCourses}
                    disabled={loadingCourses}
                    className="folio-btn-ghost rounded-lg p-2 cursor-pointer"
                    aria-label="Reload Classroom courses"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${loadingCourses ? 'animate-spin text-accent' : ''}`} />
                  </button>
                </div>

                {loadingCourses ? (
                  <div className="py-10 text-center font-mono text-xs text-ink-muted">Loading courses…</div>
                ) : courses.length === 0 ? (
                  <div className="folio-inset rounded-xl p-6 text-center space-y-1.5">
                    <ShieldAlert className="h-5 w-5 text-ink-subtle mx-auto" />
                    <p className="text-xs text-ink-secondary">No active Classroom courses detected.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <select
                      aria-label="Classroom course"
                      value={selectedCourseId}
                      onChange={(e) => setSelectedCourseId(e.target.value)}
                      className="folio-input tattava-select w-full rounded-xl py-2.5 pl-3 text-xs cursor-pointer"
                    >
                      {courses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} {c.section ? `(${c.section})` : ''}
                        </option>
                      ))}
                    </select>

                    {loadingMaterials ? (
                      <div className="py-10 text-center font-mono text-xs text-ink-muted">Fetching resources…</div>
                    ) : courseMaterials.length === 0 ? (
                      <div className="folio-inset rounded-xl p-6 text-center text-xs italic text-ink-muted">
                        No materials or assignments found in this course yet.
                      </div>
                    ) : (
                      <div className="folio-inset rounded-xl divide-y divide-[var(--border)] max-h-80 overflow-y-auto">
                        {courseMaterials.map((item) => (
                          <div
                            key={item.id}
                            className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="min-w-0 space-y-1">
                              <div className="flex items-center gap-2 font-mono text-[9px] uppercase tracking-wider">
                                <span className={item.type === 'material' ? 'text-info' : 'text-accent'}>
                                  {item.type === 'material' ? 'Material' : 'Assignment'}
                                </span>
                                <span className="text-ink-subtle">· {item.source}</span>
                              </div>
                              <p className="text-xs font-medium text-ink truncate">{item.title}</p>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              {item.alternateLink && (
                                <a
                                  href={item.alternateLink}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="folio-btn-ghost rounded-lg p-2"
                                  title="Open in Classroom"
                                >
                                  <ExternalLink className="h-3.5 w-3.5" />
                                </a>
                              )}
                              {item.type === 'material' ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleImportDriveFile(item.id, item.title, item.mimeType || 'application/pdf')
                                  }
                                  disabled={ingestingId === item.id}
                                  className="folio-btn-primary rounded-lg px-3 py-1.5 font-mono text-[10px] font-medium cursor-pointer"
                                >
                                  {ingestingId === item.id ? 'Syncing…' : 'Import'}
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleImportCoursework(item)}
                                  disabled={ingestingId === item.id}
                                  className="folio-btn-accent rounded-lg px-3 py-1.5 font-mono text-[10px] font-medium cursor-pointer"
                                >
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
              </div>

              {/* Folder Mapper */}
              <div className="folio-card rounded-2xl p-6 space-y-5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <FolderSymlink className="h-5 w-5 text-accent" />
                    <div>
                      <h3 className="font-serif text-xl font-medium text-ink">Folder &amp; Subject Mapper</h3>
                      <p className="text-xs text-ink-muted">Link Classroom folders directly to Tattva courses.</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={fetchMappings}
                    disabled={loadingMappings}
                    className="folio-btn-ghost rounded-lg p-2 cursor-pointer"
                    aria-label="Reload mappings"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${loadingMappings ? 'animate-spin text-accent' : ''}`} />
                  </button>
                </div>

                <div className="folio-inset rounded-xl p-4 space-y-4">
                  <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-accent flex items-center gap-1.5">
                    <FolderPlus className="h-3.5 w-3.5" />
                    New Mapping
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <select
                      value={selectedMappingCourseId}
                      onChange={(e) => setSelectedMappingCourseId(e.target.value)}
                      className="folio-input tattava-select rounded-xl py-2 pl-3 text-xs cursor-pointer"
                    >
                      <option value="" disabled>
                        Select course…
                      </option>
                      {courses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={selectedMappingSubjectId}
                      onChange={(e) => setSelectedMappingSubjectId(e.target.value)}
                      className="folio-input tattava-select rounded-xl py-2 pl-3 text-xs cursor-pointer"
                    >
                      <option value="" disabled>
                        Select subject…
                      </option>
                      {subjects.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.code} — {s.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {loadingFolders ? (
                    <p className="font-mono text-[11px] text-ink-muted">Loading folders…</p>
                  ) : subfolders.length === 0 ? (
                    <p className="text-[11px] italic text-ink-subtle">Maps to course root folder by default.</p>
                  ) : (
                    <select
                      value={selectedMappingFolderId}
                      onChange={(e) => setSelectedMappingFolderId(e.target.value)}
                      className="folio-input tattava-select w-full rounded-xl py-2 pl-3 text-xs cursor-pointer"
                    >
                      <option value="">Course Root Folder</option>
                      {subfolders.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleSaveMapping}
                      disabled={savingMapping}
                      className="folio-btn-primary rounded-xl px-4 py-2 font-mono text-[11px] font-medium flex items-center gap-1.5 cursor-pointer"
                    >
                      <Link2 className="h-3.5 w-3.5" />
                      {savingMapping ? 'Linking…' : 'Link Folder'}
                    </button>
                  </div>
                </div>

                {/* Active Mappings */}
                <div className="space-y-3">
                  {mappings.length === 0 ? (
                    <p className="text-xs italic text-ink-muted text-center py-4">No folder mappings yet.</p>
                  ) : (
                    mappings.map((map) => {
                      const subject = subjects.find((s) => s.id === map.subject_id);
                      const isExpanded = expandedMappingId === map.id;
                      return (
                        <div key={map.id} className="folio-inset rounded-xl overflow-hidden">
                          <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="space-y-1 min-w-0">
                              <div className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-wider">
                                <span className="text-accent">Classroom</span>
                                <ArrowRight className="h-3 w-3 text-ink-subtle" />
                                <span className="text-ink-secondary">{subject?.code || 'Unknown'}</span>
                              </div>
                              <p className="text-xs font-medium text-ink truncate">{map.course_name}</p>
                              <p className="font-mono text-[10px] text-ink-subtle">
                                {map.folder_name || 'Course Root Folder'}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => setExpandedMappingId(isExpanded ? null : map.id)}
                                className="folio-btn-ghost rounded-lg px-3 py-1.5 font-mono text-[10px] flex items-center gap-1.5 cursor-pointer"
                              >
                                <FolderOpen className="h-3.5 w-3.5" />
                                {isExpanded ? 'Close' : 'Browse'}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteMapping(map.id)}
                                className="folio-btn-ghost rounded-lg p-1.5 cursor-pointer"
                                style={{ color: 'var(--danger)' }}
                                aria-label="Remove mapping"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          {isExpanded && (
                            <div
                              className="p-4 space-y-2"
                              style={{ borderTop: '1px solid var(--border)' }}
                            >
                              {loadingExpandedFiles ? (
                                <p className="font-mono text-xs text-ink-muted text-center py-3">Scanning folder…</p>
                              ) : expandedMappingFiles.length === 0 ? (
                                <p className="text-xs italic text-ink-muted text-center py-3">
                                  No PDFs or Google Docs in this folder.
                                </p>
                              ) : (
                                expandedMappingFiles.map((file) => (
                                  <div
                                    key={file.id}
                                    className="flex items-center justify-between gap-3 py-2 text-xs"
                                  >
                                    <span className="flex items-center gap-2 min-w-0">
                                      <FileText className="h-3.5 w-3.5 text-accent shrink-0" />
                                      <span className="truncate text-ink">{file.name}</span>
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => handleSyncMappedFile(map, file.id, file.name, file.mimeType)}
                                      disabled={ingestingId === file.id}
                                      className="folio-btn-accent rounded-lg px-2.5 py-1 font-mono text-[10px] font-medium shrink-0 cursor-pointer"
                                    >
                                      {ingestingId === file.id ? 'Syncing…' : 'Sync'}
                                    </button>
                                  </div>
                                ))
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>

            {/* Right Status & Logs */}
            <div className="lg:col-span-4 space-y-6">
              <div className="folio-card rounded-2xl p-5 space-y-3">
                <span className="block font-mono text-[10px] uppercase tracking-[0.18em] text-ink-subtle">
                  Selected Target
                </span>
                {subjects.find((s) => s.id === importSubjectId) ? (
                  <div className="folio-inset rounded-xl p-3.5 flex items-start gap-2.5">
                    <UserCheck className="h-4 w-4 text-ok shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-medium text-ink">
                        {subjects.find((s) => s.id === importSubjectId)?.code}
                      </p>
                      <p className="text-[11px] text-ink-muted">
                        {subjects.find((s) => s.id === importSubjectId)?.name}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="folio-inset rounded-xl p-3.5 flex items-center gap-2 text-xs text-warn">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    Select a subject above.
                  </div>
                )}
              </div>

              <div className="folio-card rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-subtle">
                    Import Ledger
                  </span>
                  <span className="font-mono text-[10px] text-ink-muted tabular-nums">{importLogs.length}</span>
                </div>
                <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                  {importLogs.length === 0 ? (
                    <p className="py-6 text-center text-xs italic text-ink-muted">No recent imports.</p>
                  ) : (
                    importLogs.map((log, i) => (
                      <div key={i} className="folio-inset rounded-xl p-3 space-y-1">
                        <div className="flex items-center justify-between font-mono text-[9px] uppercase">
                          <span className="text-ink-subtle">
                            {log.time} · {log.type}
                          </span>
                          <span style={{ color: log.status === 'success' ? 'var(--ok)' : 'var(--danger)' }}>
                            {log.status}
                          </span>
                        </div>
                        <p className="text-xs font-medium text-ink truncate">{log.name}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
