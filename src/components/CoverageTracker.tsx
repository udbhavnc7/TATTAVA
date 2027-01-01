import React, { useState, useEffect, useRef } from 'react';
import {
  Upload, BookOpen, AlertCircle, CheckCircle2, CircleDashed,
  Brain, RefreshCw, Cloud, Plus, ChevronDown, FileText, ArrowRight,
  GraduationCap, Layers,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Subject, CoverageSummary, Document } from '../types';
import type { TabId } from './ui/CommandPalette';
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
  onNavigate?: (tab: TabId) => void;
}

export default function CoverageTracker({
  subjects,
  selectedSubject,
  onSelectSubject,
  onRefreshSubjects,
  accessToken,
  onNavigate,
}: CoverageTrackerProps) {
  const [coverage, setCoverage] = useState<CoverageSummary | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [newSubName, setNewSubName] = useState('');
  const [newSubCode, setNewSubCode] = useState('');
  const [showAddSubject, setShowAddSubject] = useState(false);
  const [expandedModuleId, setExpandedModuleId] = useState<string | null>(null);
  const [showLibrary, setShowLibrary] = useState(false);
  const uploadRef = useRef<HTMLDivElement>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [, setUploading] = useState(false);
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
      setUploadProgress('Opening Google Drive Picker…');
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
            setUploadProgress(`Parsing "${file.name}" via Google Drive…`);
            const res = await fetch('/api/drive/ingest', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                fileId: file.id,
                filename: file.name,
                mimeType: file.mimeType,
                subject_id: selectedSubject.id,
                accessToken,
              }),
            });
            if (!res.ok) throw new Error(await res.text());
            const ingestData = await res.json();
            setIngestionResult(ingestData);
            setPipelineStep('classifying');
            setUploadProgress('Classifying headings against your syllabus taxonomy…');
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
                  note: `Imported "${file.name}". Classification could not be completed.`,
                });
              }
            } catch {
              setClassificationResult({
                subject: selectedSubject.name,
                module_number: 1,
                topic: 'Imported from Google Drive',
                is_new_topic: false,
                confidence: 'partial',
                note: `Imported "${file.name}". Classification could not be completed.`,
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
    if (files.length > 0 && files[0].type === 'application/pdf') uploadFile(files[0]);
  };
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) uploadFile(files[0]);
  };

  const uploadFile = async (file: File) => {
    if (!selectedSubject) return;
    setUploading(true);
    setPipelineStep('ingesting');
    setUploadProgress('Extracting text and calculating page indexes…');
    const formData = new FormData();
    formData.append('file', file);
    formData.append('subject_id', selectedSubject.id);

    try {
      const res = await fetch('/api/ingest', { method: 'POST', body: formData });
      if (!res.ok) throw new Error(await res.text());
      const data = await res.json();
      setIngestionResult(data);
      setPipelineStep('classifying');
      setUploadProgress('Classifying headings against course taxonomy…');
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

  return (
    <div id="coverage-tracker" className="space-y-8">
      {/* ─── 1. HERO DASHBOARD BAND ─────────────────────────────────────── */}
      <BlurFade delay={0.02}>
        <section className="folio-card rounded-3xl p-6 sm:p-9 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full px-3 py-1 font-mono text-[11px] uppercase tracking-[0.14em] text-accent border border-accent-border bg-accent-soft">
              <Layers className="h-3 w-3" />
              Study Dashboard
            </div>

            <div className="space-y-2">
              <h1 className="font-serif text-4xl sm:text-5xl font-medium tracking-tight text-ink leading-[1.08]">
                {selectedSubject ? selectedSubject.name : 'Choose a course to begin'}
              </h1>
              <p className="text-sm sm:text-[15px] text-ink-muted max-w-xl leading-relaxed">
                Upload your lecture PDFs once, then move calmly from verified notes to spaced recall and exact-mark mock exams.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <select
                aria-label="Select course syllabus"
                value={selectedSubject?.id || ''}
                onChange={(e) => {
                  const sub = subjects.find((s) => s.id === e.target.value);
                  if (sub) onSelectSubject(sub);
                }}
                className="folio-input tattava-select rounded-xl py-2.5 pl-3.5 text-sm font-medium cursor-pointer"
              >
                <option value="" disabled>
                  Select course…
                </option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} — {s.name}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setShowAddSubject(!showAddSubject)}
                className="folio-btn-ghost flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-medium cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                {showAddSubject ? 'Close' : 'New Course'}
              </button>

              {selectedSubject && (
                <button
                  type="button"
                  onClick={fetchCoverage}
                  className="folio-btn-ghost rounded-xl p-2.5 cursor-pointer"
                  aria-label="Refresh coverage"
                >
                  <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin text-accent' : ''}`} />
                </button>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col items-center gap-5 lg:border-l lg:border-[var(--border)] lg:pl-8">
            <CircularGauge value={coverage?.overall_percentage || 0} size={172} strokeWidth={5.5} label="Ready" />

            <div className="grid grid-cols-4 gap-2 w-full">
              {[
                { label: 'Grounded', value: coverage?.grounded_count || 0, color: 'var(--ok)' },
                { label: 'Partial', value: coverage?.partial_count || 0, color: 'var(--info)' },
                { label: 'Review', value: coverage?.needs_review_count || 0, color: 'var(--warn)' },
                { label: 'Missing', value: coverage?.missing_count || 0, color: 'var(--ink-subtle)' },
              ].map((s) => (
                <div key={s.label} className="folio-inset rounded-xl py-2.5 px-1.5 text-center">
                  <span className="block font-serif text-2xl leading-none" style={{ color: s.color }}>
                    <NumberTicker value={s.value} />
                  </span>
                  <span className="mt-1 block font-mono text-[9px] uppercase tracking-wider text-ink-muted">
                    {s.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </BlurFade>

      {/* Expandable Add Course Form */}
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
            <div className="folio-card rounded-2xl p-6 flex flex-col sm:flex-row sm:items-end gap-4">
              <div className="sm:w-36">
                <label className="block text-xs font-medium text-ink-muted mb-1.5">Code</label>
                <input
                  type="text"
                  placeholder="CS302"
                  value={newSubCode}
                  onChange={(e) => setNewSubCode(e.target.value)}
                  className="folio-input w-full rounded-xl px-3.5 py-2.5 text-sm font-mono"
                  required
                />
              </div>
              <div className="flex-1">
                <label className="block text-xs font-medium text-ink-muted mb-1.5">Course Title</label>
                <input
                  type="text"
                  placeholder="Compiler Design"
                  value={newSubName}
                  onChange={(e) => setNewSubName(e.target.value)}
                  className="folio-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                  required
                />
              </div>
              <button
                type="submit"
                className="folio-btn-accent rounded-xl px-6 py-2.5 text-sm font-semibold cursor-pointer shrink-0"
              >
                Add Course
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* ─── 2. GUIDED 4-STEP STUDY JOURNEY STRIP ──────────────────────── */}
      <BlurFade delay={0.07}>
        <section className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="font-mono text-[11px] uppercase tracking-[0.18em] text-ink-muted">
              Recommended Flow
            </h2>
            <span className="text-xs text-ink-subtle">Click any step to turn to that chapter</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {[
              {
                step: '01',
                title: 'Add Syllabus PDF',
                desc: 'Drop slides or notes to index citations',
                icon: Upload,
                action: () => uploadRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
              },
              {
                step: '02',
                title: 'Read Study Notes',
                desc: '2, 6, or 10-mark grounded answers',
                icon: BookOpen,
                action: () => onNavigate?.('notes'),
              },
              {
                step: '03',
                title: 'Practice Flashcards',
                desc: 'Active recall cards with SM-2 spacing',
                icon: Brain,
                action: () => onNavigate?.('flashcards'),
              },
              {
                step: '04',
                title: 'Build Mock Paper',
                desc: 'Assemble exact-mark exam sheets',
                icon: GraduationCap,
                action: () => onNavigate?.('pyqs'),
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <button
                  key={card.step}
                  type="button"
                  onClick={card.action}
                  className="folio-card folio-card-interactive group rounded-2xl p-5 text-left flex flex-col justify-between gap-4 cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-soft text-accent border border-accent-border">
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="font-mono text-[11px] text-ink-subtle">{card.step}</span>
                  </div>
                  <div className="space-y-1">
                    <p className="font-serif text-xl font-medium text-ink flex items-center justify-between gap-2">
                      {card.title}
                      <ArrowRight className="h-4 w-4 text-ink-subtle transition-transform group-hover:translate-x-1 group-hover:text-accent shrink-0" />
                    </p>
                    <p className="text-xs text-ink-muted leading-relaxed">{card.desc}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </BlurFade>

      {selectedSubject && (
        <>
          {/* ─── 3. CALM HORIZONTAL UPLOAD STRIP ─────────────────────────── */}
          <BlurFade delay={0.1}>
            <div ref={uploadRef}>
              {pipelineStep !== 'idle' ? (
                <div className="folio-card relative overflow-hidden rounded-2xl p-6 space-y-5">
                  <BorderBeam size={180} duration={4.5} />
                  <div className="flex items-center justify-between gap-4 flex-wrap">
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-accent border border-accent-border">
                        <Brain className="h-5 w-5" />
                      </span>
                      <div>
                        <h3 className="font-serif text-xl font-medium text-ink">Indexing Document</h3>
                        <p className="text-xs text-ink-muted">{uploadProgress}</p>
                      </div>
                    </div>
                    <span className="rounded-full px-3 py-1 font-mono text-[10px] uppercase tracking-wider bg-accent-soft text-accent border border-accent-border">
                      Active
                    </span>
                  </div>

                  {pipelineStep === 'review' && classificationResult && (
                    <div className="folio-inset rounded-xl p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-[11px] uppercase tracking-wider text-accent">
                          Detected Topic · Module {classificationResult.module_number}
                        </span>
                        <span
                          className="rounded-full px-2.5 py-0.5 font-mono text-[10px] uppercase"
                          style={{
                            backgroundColor: classificationResult.confidence === 'high' ? 'var(--ok-soft)' : 'var(--warn-soft)',
                            color: classificationResult.confidence === 'high' ? 'var(--ok)' : 'var(--warn)',
                          }}
                        >
                          {classificationResult.confidence} confidence
                        </span>
                      </div>
                      <p className="font-serif text-2xl text-ink">{classificationResult.topic}</p>
                      <p className="text-sm text-ink-muted italic">“{classificationResult.note}”</p>
                      <div className="flex flex-wrap gap-2.5 pt-2">
                        <button
                          type="button"
                          onClick={commitToKnowledgeStore}
                          className="folio-btn-accent rounded-xl px-5 py-2.5 text-sm font-semibold cursor-pointer"
                        >
                          Save {ingestionResult?.chunks_created} Indexed Chunks
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPipelineStep('idle');
                            setIngestionResult(null);
                            setClassificationResult(null);
                          }}
                          className="folio-btn-ghost rounded-xl px-4 py-2.5 text-sm cursor-pointer"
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
                  className="folio-card rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all"
                  style={{
                    borderStyle: 'dashed',
                    borderColor: isDragging ? 'var(--accent)' : 'var(--border-strong)',
                    backgroundColor: isDragging ? 'var(--accent-soft)' : 'var(--surface)',
                  }}
                >
                  <div className="flex items-center gap-4">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-surface-inset border border-border text-accent">
                      <Upload className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="font-serif text-xl font-medium text-ink">
                        Drop a syllabus or lecture PDF here
                      </p>
                      <p className="text-xs text-ink-muted mt-0.5">
                        Indexed with exact page citations for notes, flashcards, formulas, and doubts.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <label className="folio-btn-primary rounded-xl px-5 py-2.5 text-sm font-medium cursor-pointer">
                      Upload PDF
                      <input type="file" accept="application/pdf" onChange={handleFileChange} className="hidden" />
                    </label>
                    {accessToken && (
                      <button
                        type="button"
                        onClick={handleOpenPicker}
                        className="folio-btn-ghost flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm cursor-pointer"
                      >
                        <Cloud className="h-4 w-4 text-accent" />
                        Drive
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </BlurFade>

          {/* ─── 4. MODULE CARDS BENTO GRID (2-COLUMN!) ─────────────────── */}
          <BlurFade delay={0.13}>
            <section className="space-y-4">
              <div className="flex items-center justify-between px-1">
                <div>
                  <h2 className="font-serif text-2xl font-medium text-ink">Syllabus Modules</h2>
                  <p className="text-xs text-ink-muted">Click a module to inspect its grounded topics</p>
                </div>
                <span className="font-mono text-xs text-ink-muted tabular-nums">
                  {coverage?.total_topics || 0} topics total
                </span>
              </div>

              {loading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="h-24 rounded-2xl skeleton" />
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                  {coverage?.modules.map((mod) => {
                    const total = mod.topics.length;
                    const ready = mod.topics.filter((t) => t.status === 'grounded' || t.status === 'partial').length;
                    const pct = total > 0 ? Math.round((ready / total) * 100) : 0;
                    const isOpen = expandedModuleId === mod.module_id;

                    return (
                      <div key={mod.module_id} className="folio-card rounded-2xl overflow-hidden">
                        <button
                          type="button"
                          onClick={() => setExpandedModuleId(isOpen ? null : mod.module_id)}
                          className="flex w-full items-center justify-between gap-4 p-5 text-left hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
                        >
                          <div className="min-w-0 space-y-1.5 flex-1">
                            <p className="font-serif text-xl font-medium text-ink truncate">{mod.title}</p>
                            <div className="flex items-center gap-3">
                              <div className="h-1.5 flex-1 max-w-[160px] rounded-full bg-border overflow-hidden">
                                <div
                                  className="h-full rounded-full transition-all duration-700"
                                  style={{ width: `${pct}%`, backgroundColor: 'var(--accent)' }}
                                />
                              </div>
                              <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                                {ready}/{total} ready
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            <span className="font-mono text-sm font-medium text-accent tabular-nums">
                              {pct}%
                            </span>
                            <ChevronDown
                              className={`h-4 w-4 text-ink-subtle transition-transform duration-200 ${
                                isOpen ? 'rotate-180' : ''
                              }`}
                            />
                          </div>
                        </button>

                        <AnimatePresence initial={false}>
                          {isOpen && (
                            <motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: 'auto', opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                              className="overflow-hidden"
                            >
                              <div
                                className="divide-y divide-[var(--border)] px-5 pb-2"
                                style={{ borderTop: '1px solid var(--border)' }}
                              >
                                {mod.topics.length === 0 ? (
                                  <p className="py-4 text-xs italic text-ink-muted">
                                    No topics yet. Upload syllabus slides to populate.
                                  </p>
                                ) : (
                                  mod.topics.map((topic) => (
                                    <div key={topic.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                                      <span className="text-ink-secondary truncate">{topic.name}</span>
                                      <span
                                        className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10px] capitalize shrink-0"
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
                                          border: topic.status === 'missing' ? '1px solid var(--border)' : '1px solid transparent',
                                        }}
                                      >
                                        {(topic.status === 'grounded' || topic.status === 'partial') && <CheckCircle2 className="h-3 w-3" />}
                                        {topic.status === 'review' && <AlertCircle className="h-3 w-3" />}
                                        {topic.status === 'missing' && <CircleDashed className="h-3 w-3" />}
                                        {topic.status === 'review' ? 'Review' : topic.status}
                                      </span>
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
            </section>
          </BlurFade>

          {/* ─── 5. COLLAPSIBLE SOURCE LIBRARY SHELF ────────────────────── */}
          <BlurFade delay={0.16}>
            <div className="folio-card rounded-2xl overflow-hidden">
              <button
                type="button"
                onClick={() => setShowLibrary((prev) => !prev)}
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <FileText className="h-4 w-4 text-accent" />
                  <span className="text-sm font-semibold text-ink">Indexed Source Files</span>
                  <span className="rounded-full px-2 py-0.5 font-mono text-[10px] bg-surface-inset border border-border text-ink-muted tabular-nums">
                    {documents.length}
                  </span>
                </div>
                <ChevronDown className={`h-4 w-4 text-ink-subtle transition-transform ${showLibrary ? 'rotate-180' : ''}`} />
              </button>

              <AnimatePresence initial={false}>
                {showLibrary && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.22 }}
                    className="overflow-hidden"
                  >
                    <div className="p-5 pt-2" style={{ borderTop: '1px solid var(--border)' }}>
                      {documents.length === 0 ? (
                        <p className="text-xs italic text-ink-muted py-3">No lecture PDFs indexed yet.</p>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
                          {documents.map((doc) => (
                            <div key={doc.id} className="folio-inset rounded-xl p-3.5 flex items-start gap-2.5">
                              <FileText className="h-4 w-4 text-accent shrink-0 mt-0.5" />
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-medium text-ink truncate" title={doc.filename}>
                                  {doc.filename}
                                </p>
                                <p className="font-mono text-[10px] text-ink-subtle mt-0.5">
                                  {new Date(doc.uploaded_at).toLocaleDateString()} · {doc.source_type}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </BlurFade>
        </>
      )}
    </div>
  );
}
