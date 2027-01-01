import React, { useState, useEffect } from 'react';
import {
  Upload, BookOpen, AlertCircle, CheckCircle2, CircleDashed,
  Brain, RefreshCw, Cloud, Plus, ChevronDown, FileText,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Subject, CoverageSummary, Document } from '../types';
import TiltCard from './TiltCard';
import CircularGauge from './ui/CircularGauge';
import NumberTicker from './ui/NumberTicker';
import BorderBeam from './ui/BorderBeam';
import BlurFade from './ui/BlurFade';

interface CoverageTrackerProps {
  subjects: Subject[];
  selectedSubject: Subject | null;
  onSelectSubject: (sub: Subject) => void;
  onRefreshSubjects: () => void;
  accessToken?: string | null;
}

export default function CoverageTracker({
  subjects,
  selectedSubject,
  onSelectSubject,
  onRefreshSubjects,
  accessToken,
}: CoverageTrackerProps) {
  const [coverage, setCoverage] = useState<CoverageSummary | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [newSubName, setNewSubName] = useState('');
  const [newSubCode, setNewSubCode] = useState('');
  const [showAddSubject, setShowAddSubject] = useState(false);
  const [collapsedModules, setCollapsedModules] = useState<Record<string, boolean>>({});

  // Upload & Pipeline States
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState('');
  const [pipelineStep, setPipelineStep] = useState<'idle' | 'ingesting' | 'classifying' | 'review'>('idle');
  const [ingestionResult, setIngestionResult] = useState<{
    document_id: string;
    filename: string;
    pages_processed: number;
    chunks_created: number;
    sample_headings: string;
  } | null>(null);

  const [classificationResult, setClassificationResult] = useState<{
    subject: string;
    module_number: number;
    topic: string;
    is_new_topic: boolean;
    confidence: 'high' | 'medium' | 'low' | 'partial';
    note: string;
  } | null>(null);

  useEffect(() => {
    if (selectedSubject) {
      fetchCoverage();
      fetchDocuments();
    }
  }, [selectedSubject]);

  const fetchCoverage = async () => {
    if (!selectedSubject) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/coverage?subjectId=${selectedSubject.id}`);
      const data = await res.json();
      setCoverage(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const fetchDocuments = async () => {
    if (!selectedSubject) return;
    try {
      const res = await fetch(`/api/documents?subjectId=${selectedSubject.id}`);
      const data = await res.json();
      setDocuments(data);
    } catch (e) {
      console.error(e);
    }
  };

  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubName || !newSubCode) return;
    try {
      const res = await fetch('/api/subjects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newSubName, code: newSubCode }),
      });
      if (res.ok) {
        setNewSubName('');
        setNewSubCode('');
        setShowAddSubject(false);
        onRefreshSubjects();
      }
    } catch (err) {
      console.error(err);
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
          reject(new Error('Google Picker library load failed'));
        }, 6000);
      }
    });
  };

  const handleOpenPicker = async () => {
    if (!accessToken || !selectedSubject) return;
    try {
      setUploading(true);
      setPipelineStep('ingesting');
      setUploadProgress('Opening Google Drive Picker...');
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
            const fileId = file.id;
            const filename = file.name;
            const mimeType = file.mimeType;

            setUploadProgress(`Downloading and parsing "${filename}" via Google Drive API...`);

            const res = await fetch('/api/drive/ingest', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                fileId,
                filename,
                mimeType,
                subject_id: selectedSubject.id,
                accessToken,
              }),
            });

            if (!res.ok) throw new Error(await res.text());
            const ingestData = await res.json();

            setIngestionResult(ingestData);
            setPipelineStep('classifying');
            setUploadProgress('Running C1 classification prompt against taxonomy schema...');

            try {
              const classifyRes = await fetch('/api/classify', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  document_id: ingestData.document_id,
                  headings: ingestData.sample_headings || 'Engineering course syllabus outline',
                }),
              });
              if (classifyRes.ok) {
                const cData = await classifyRes.json();
                setClassificationResult(cData.classification);
              } else {
                setClassificationResult({
                  subject: selectedSubject.name,
                  module_number: 1,
                  topic: 'Imported from Google Drive',
                  is_new_topic: false,
                  confidence: 'partial',
                  note: `Document "${filename}" imported from Google Drive. Classification could not be completed.`,
                });
              }
            } catch (classifyErr) {
              console.error('Drive import classification failed:', classifyErr);
              setClassificationResult({
                subject: selectedSubject.name,
                module_number: 1,
                topic: 'Imported from Google Drive',
                is_new_topic: false,
                confidence: 'partial',
                note: `Document "${filename}" imported from Google Drive. Classification could not be completed.`,
              });
            }
            setPipelineStep('review');
          } else if (data.action === anyWin.google.picker.Action.CANCEL) {
            setPipelineStep('idle');
            setUploading(false);
          }
        })
        .build();
      picker.setVisible(true);
    } catch (err: any) {
      console.error(err);
      alert('Failed to import file via Google Picker: ' + err.message);
      setPipelineStep('idle');
      setUploading(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => setIsDragging(false);

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const files = e.dataTransfer.files;
    if (files.length > 0 && files[0].type === 'application/pdf') {
      uploadFile(files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      uploadFile(files[0]);
    }
  };

  const uploadFile = async (file: File) => {
    if (!selectedSubject) return;
    setUploading(true);
    setPipelineStep('ingesting');
    setUploadProgress('Extracting text and calculating page indexes...');

    const formData = new FormData();
    formData.append('file', file);
    formData.append('subject_id', selectedSubject.id);

    try {
      const res = await fetch('/api/ingest', { method: 'POST', body: formData });
      if (!res.ok) throw new Error(await res.text());
      const data = await res.json();
      setIngestionResult(data);

      setPipelineStep('classifying');
      setUploadProgress('Classifying headings against course taxonomy schema...');

      const classifyRes = await fetch('/api/classify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          document_id: data.document_id,
          headings: data.sample_headings || 'Engineering course syllabus outline',
        }),
      });
      if (!classifyRes.ok) throw new Error(await classifyRes.text());
      const cData = await classifyRes.json();
      setClassificationResult(cData.classification);
      setPipelineStep('review');
    } catch (err: any) {
      console.error(err);
      setPipelineStep('idle');
      alert(`Pipeline error: ${err.message}`);
    } finally {
      setUploading(false);
    }
  };

  const commitToKnowledgeStore = async () => {
    setPipelineStep('idle');
    setIngestionResult(null);
    setClassificationResult(null);
    fetchCoverage();
    fetchDocuments();
  };

  const toggleModule = (moduleId: string) => {
    setCollapsedModules((prev) => ({ ...prev, [moduleId]: !prev[moduleId] }));
  };

  return (
    <div id="coverage-tracker" className="space-y-6">
      {/* Course Control Ribbon */}
      <BlurFade delay={0.02}>
        <div className="folio-card rounded-2xl p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <span className="block font-mono text-[10px] uppercase tracking-[0.18em] text-ink-subtle">
              Active Course Syllabus
            </span>
            <div className="flex items-center gap-2.5 flex-wrap">
              <select
                aria-label="Select course syllabus"
                value={selectedSubject?.id || ''}
                onChange={(e) => {
                  const sub = subjects.find((s) => s.id === e.target.value);
                  if (sub) onSelectSubject(sub);
                }}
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
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowAddSubject(!showAddSubject)}
              className="folio-btn-ghost flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-mono text-[11px] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              {showAddSubject ? 'Cancel' : 'Add Subject'}
            </button>
            {selectedSubject && (
              <button
                type="button"
                onClick={fetchCoverage}
                className="folio-btn-ghost rounded-xl p-2 cursor-pointer"
                title="Refresh syllabus coverage"
                aria-label="Refresh syllabus coverage"
              >
                <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin text-accent' : ''}`} />
              </button>
            )}
          </div>
        </div>
      </BlurFade>

      {/* Expandable Add Subject Form */}
      <AnimatePresence initial={false}>
        {showAddSubject && (
          <motion.form
            onSubmit={handleAddSubject}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="folio-card rounded-2xl p-5 max-w-xl space-y-4">
              <h3 className="font-serif text-lg font-medium text-ink">Register Course</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted mb-1.5">
                    Code
                  </label>
                  <input
                    type="text"
                    placeholder="CS302"
                    value={newSubCode}
                    onChange={(e) => setNewSubCode(e.target.value)}
                    className="folio-input w-full rounded-xl px-3 py-2 text-xs font-mono"
                    required
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted mb-1.5">
                    Subject Name
                  </label>
                  <input
                    type="text"
                    placeholder="Compiler Design"
                    value={newSubName}
                    onChange={(e) => setNewSubName(e.target.value)}
                    className="folio-input w-full rounded-xl px-3 py-2 text-xs"
                    required
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="folio-btn-accent rounded-xl px-4 py-2 font-mono text-xs font-medium cursor-pointer"
                >
                  Save Subject
                </button>
              </div>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {selectedSubject && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Summary Column */}
          <div className="lg:col-span-4 space-y-6">
            <BlurFade delay={0.06}>
              <TiltCard className="folio-card rounded-2xl p-6">
                <div className="flex items-center justify-between mb-5">
                  <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-subtle">
                    Completeness
                  </span>
                  <span className="font-mono text-[10px] text-ink-muted tabular-nums">
                    {coverage?.total_topics || 0} topics
                  </span>
                </div>

                <div className="flex justify-center py-2">
                  <CircularGauge value={coverage?.overall_percentage || 0} />
                </div>

                <div className="grid grid-cols-2 gap-2.5 mt-6 pt-5" style={{ borderTop: '1px solid var(--border)' }}>
                  {[
                    { label: 'Grounded', value: coverage?.grounded_count || 0, color: 'var(--ok)' },
                    { label: 'Partial', value: coverage?.partial_count || 0, color: 'var(--info)' },
                    { label: 'Needs Review', value: coverage?.needs_review_count || 0, color: 'var(--warn)' },
                    { label: 'Unmapped', value: coverage?.missing_count || 0, color: 'var(--ink-subtle)' },
                  ].map((stat) => (
                    <div key={stat.label} className="folio-inset rounded-xl p-3">
                      <div className="flex items-center gap-1.5 mb-1">
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: stat.color }}
                        />
                        <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink-muted">
                          {stat.label}
                        </span>
                      </div>
                      <span className="font-display text-2xl text-ink leading-none">
                        <NumberTicker value={stat.value} />
                      </span>
                    </div>
                  ))}
                </div>
              </TiltCard>
            </BlurFade>

            {/* Knowledge Store Documents */}
            <BlurFade delay={0.1}>
              <div className="folio-card rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-subtle">
                    Source Library
                  </span>
                  <span className="font-mono text-[10px] text-ink-muted tabular-nums">
                    {documents.length} files
                  </span>
                </div>

                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {documents.length === 0 ? (
                    <div className="folio-inset rounded-xl p-4 text-center">
                      <p className="text-xs text-ink-muted">No lecture PDFs indexed yet.</p>
                    </div>
                  ) : (
                    documents.map((doc) => (
                      <div
                        key={doc.id}
                        className="folio-inset flex items-start gap-2.5 rounded-xl p-3 transition-colors hover:border-border-strong"
                      >
                        <FileText className="h-4 w-4 text-accent shrink-0 mt-0.5" />
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <p className="text-xs font-medium text-ink truncate" title={doc.filename}>
                            {doc.filename}
                          </p>
                          <p className="font-mono text-[10px] text-ink-subtle">
                            {new Date(doc.uploaded_at).toLocaleDateString()} · {doc.content_hash.slice(0, 8)}
                          </p>
                        </div>
                        <span className="rounded px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-ink-muted border border-border shrink-0">
                          {doc.source_type}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </BlurFade>
          </div>

          {/* Right Ingestion & Syllabus Outline */}
          <div className="lg:col-span-8 space-y-6">
            <BlurFade delay={0.08}>
              {pipelineStep !== 'idle' ? (
                <div className="folio-card relative overflow-hidden rounded-2xl p-6 space-y-5">
                  <BorderBeam size={180} duration={5} />

                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3.5">
                      <div
                        className="flex h-10 w-10 items-center justify-center rounded-xl shrink-0"
                        style={{
                          backgroundColor: 'var(--accent-soft)',
                          border: '1px solid var(--accent-border)',
                          color: 'var(--accent)',
                        }}
                      >
                        <Brain className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="font-serif text-xl font-medium text-ink">
                          Ingestion & Classification
                        </h3>
                        <p className="text-xs text-ink-muted mt-0.5">{uploadProgress}</p>
                      </div>
                    </div>
                    <span className="rounded-full px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.14em] text-accent border border-accent-border bg-accent-soft shrink-0">
                      Pipeline Active
                    </span>
                  </div>

                  {/* Step strip */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { id: 'ingesting', label: '01 · Parse PDF' },
                      { id: 'classifying', label: '02 · Classify' },
                      { id: 'review', label: '03 · Review' },
                      { id: 'commit', label: '04 · Ready' },
                    ].map((step) => {
                      const active = pipelineStep === step.id;
                      return (
                        <div
                          key={step.id}
                          className="rounded-xl px-3 py-2 text-center font-mono text-[10px] tracking-wide transition-colors"
                          style={{
                            backgroundColor: active ? 'var(--accent-soft)' : 'var(--surface-inset)',
                            border: `1px solid ${active ? 'var(--accent-border)' : 'var(--border)'}`,
                            color: active ? 'var(--ink)' : 'var(--ink-subtle)',
                          }}
                        >
                          {step.label}
                        </div>
                      );
                    })}
                  </div>

                  {pipelineStep === 'review' && classificationResult && (
                    <div className="space-y-4 pt-4" style={{ borderTop: '1px solid var(--border)' }}>
                      <div className="folio-inset rounded-xl p-4 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-accent">
                            Classification Output
                          </span>
                          <span
                            className="rounded-full px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider"
                            style={{
                              backgroundColor:
                                classificationResult.confidence === 'high' ? 'var(--ok-soft)' : 'var(--warn-soft)',
                              color:
                                classificationResult.confidence === 'high' ? 'var(--ok)' : 'var(--warn)',
                            }}
                          >
                            {classificationResult.confidence} confidence
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                          <div>
                            <p className="font-mono text-[10px] uppercase text-ink-subtle mb-0.5">Subject</p>
                            <p className="font-medium text-ink">{classificationResult.subject}</p>
                          </div>
                          <div>
                            <p className="font-mono text-[10px] uppercase text-ink-subtle mb-0.5">Module</p>
                            <p className="font-medium text-ink">Module {classificationResult.module_number}</p>
                          </div>
                          <div className="sm:col-span-2">
                            <p className="font-mono text-[10px] uppercase text-ink-subtle mb-0.5">Identified Topic</p>
                            <p className="font-serif text-lg text-ink">{classificationResult.topic}</p>
                          </div>
                          <div className="sm:col-span-2 pt-2" style={{ borderTop: '1px solid var(--border)' }}>
                            <p className="text-xs italic text-ink-muted leading-relaxed">
                              “{classificationResult.note}”
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          onClick={commitToKnowledgeStore}
                          className="folio-btn-accent flex-1 rounded-xl px-5 py-2.5 font-mono text-xs font-medium cursor-pointer"
                        >
                          Commit {ingestionResult?.chunks_created} Page Chunks
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPipelineStep('idle');
                            setIngestionResult(null);
                            setClassificationResult(null);
                          }}
                          className="folio-btn-ghost rounded-xl px-4 py-2.5 font-mono text-xs cursor-pointer"
                        >
                          Discard
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  className="folio-card rounded-2xl p-8 text-center transition-all"
                  style={{
                    borderStyle: 'dashed',
                    borderColor: isDragging ? 'var(--accent)' : 'var(--border-strong)',
                    backgroundColor: isDragging ? 'var(--accent-soft)' : 'var(--surface)',
                  }}
                >
                  <div
                    className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-xl"
                    style={{
                      backgroundColor: 'var(--surface-inset)',
                      border: '1px solid var(--border)',
                      color: 'var(--accent)',
                    }}
                  >
                    <Upload className="h-5 w-5" />
                  </div>
                  <p className="font-serif text-xl text-ink">Deposit lecture PDFs or syllabi</p>
                  <p className="mt-1 text-xs text-ink-muted max-w-md mx-auto">
                    Drag a document here to index page citations and map topics automatically into your course outline.
                  </p>
                  <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                    <label className="folio-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2 font-mono text-[11px] font-medium cursor-pointer">
                      Browse Local PDF
                      <input type="file" accept="application/pdf" onChange={handleFileChange} className="hidden" />
                    </label>
                    {accessToken && (
                      <button
                        type="button"
                        onClick={handleOpenPicker}
                        className="folio-btn-ghost inline-flex items-center gap-2 rounded-xl px-4 py-2 font-mono text-[11px] cursor-pointer"
                      >
                        <Cloud className="h-3.5 w-3.5 text-accent" />
                        Google Drive
                      </button>
                    )}
                  </div>
                </div>
              )}
            </BlurFade>

            {/* Module Breakdown */}
            <BlurFade delay={0.12}>
              <div className="folio-card rounded-2xl p-6 space-y-5">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-subtle">
                      Curriculum Index
                    </span>
                    <h2 className="font-serif text-xl font-medium text-ink mt-0.5">
                      Course Syllabus Outline
                    </h2>
                  </div>
                  <span className="font-mono text-[10px] text-ink-muted">Citations ready</span>
                </div>

                {loading ? (
                  <div className="space-y-3 py-4">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="h-16 rounded-xl skeleton" />
                    ))}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {coverage?.modules.map((mod) => {
                      const total = mod.topics.length;
                      const ready = mod.topics.filter((t) => t.status === 'grounded' || t.status === 'partial').length;
                      const pct = total > 0 ? Math.round((ready / total) * 100) : 0;
                      const isCollapsed = collapsedModules[mod.module_id];

                      return (
                        <div key={mod.module_id} className="folio-inset rounded-xl overflow-hidden">
                          <button
                            type="button"
                            onClick={() => toggleModule(mod.module_id)}
                            className="flex w-full items-center justify-between gap-4 p-4 text-left transition-colors hover:bg-[var(--surface-hover)] cursor-pointer"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <BookOpen className="h-4 w-4 text-accent shrink-0" />
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-ink truncate">{mod.title}</p>
                                <p className="font-mono text-[10px] text-ink-muted">
                                  {ready} of {total} topics grounded
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-3 shrink-0">
                              <div className="hidden sm:flex items-center gap-2.5 w-32">
                                <div className="h-1 flex-1 rounded-full bg-border overflow-hidden">
                                  <div
                                    className="h-full rounded-full transition-all duration-700"
                                    style={{ width: `${pct}%`, backgroundColor: 'var(--accent)' }}
                                  />
                                </div>
                                <span className="font-mono text-[11px] tabular-nums text-ink-secondary w-9 text-right">
                                  {pct}%
                                </span>
                              </div>
                              <ChevronDown
                                className={`h-4 w-4 text-ink-subtle transition-transform duration-200 ${
                                  isCollapsed ? '-rotate-90' : ''
                                }`}
                              />
                            </div>
                          </button>

                          <AnimatePresence initial={false}>
                            {!isCollapsed && (
                              <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: 'auto', opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                                className="overflow-hidden"
                              >
                                <div
                                  className="divide-y divide-[var(--border)] px-4"
                                  style={{ borderTop: '1px solid var(--border)' }}
                                >
                                  {mod.topics.length === 0 ? (
                                    <p className="py-4 text-xs italic text-ink-muted">
                                      No topics mapped yet. Upload syllabus slides to populate.
                                    </p>
                                  ) : (
                                    mod.topics.map((topic) => (
                                      <div
                                        key={topic.id}
                                        className="flex items-center justify-between gap-3 py-3 text-xs"
                                      >
                                        <span className="text-ink-secondary truncate">{topic.name}</span>
                                        <div className="flex items-center gap-2 shrink-0">
                                          {topic.notes_count > 0 && (
                                            <span className="font-mono text-[10px] text-ink-subtle tabular-nums">
                                              {topic.notes_count}n
                                            </span>
                                          )}
                                          <span
                                            className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10px] capitalize"
                                            style={{
                                              backgroundColor:
                                                topic.status === 'grounded'
                                                  ? 'var(--ok-soft)'
                                                  : topic.status === 'partial'
                                                  ? 'var(--info-soft)'
                                                  : topic.status === 'review'
                                                  ? 'var(--warn-soft)'
                                                  : 'transparent',
                                              color:
                                                topic.status === 'grounded'
                                                  ? 'var(--ok)'
                                                  : topic.status === 'partial'
                                                  ? 'var(--info)'
                                                  : topic.status === 'review'
                                                  ? 'var(--warn)'
                                                  : 'var(--ink-subtle)',
                                              border:
                                                topic.status === 'missing' ? '1px solid var(--border)' : '1px solid transparent',
                                            }}
                                          >
                                            {topic.status === 'grounded' && <CheckCircle2 className="h-3 w-3" />}
                                            {topic.status === 'partial' && <CheckCircle2 className="h-3 w-3" />}
                                            {topic.status === 'review' && <AlertCircle className="h-3 w-3" />}
                                            {topic.status === 'missing' && <CircleDashed className="h-3 w-3" />}
                                            {topic.status === 'review' ? 'Needs Review' : topic.status}
                                          </span>
                                        </div>
                                      </div>
                                    ))
                                  )}
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </BlurFade>
          </div>
        </div>
      )}
    </div>
  );
}
