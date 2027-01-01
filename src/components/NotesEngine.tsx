import React, { useState, useEffect, useRef } from 'react';
import {
  BookOpen, Brain, Download, Copy, Check, Sparkles, FileText,
  CheckCircle2, AlertTriangle, Play, GitFork, RefreshCw, ChevronDown,
  FileSpreadsheet, Database, WifiOff, PenSquare, Save, X, Trash2,
  Bookmark,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import mermaid from 'mermaid';
import { motion, AnimatePresence } from 'motion/react';
import { Subject, Module, Topic, Note } from '../types';
import { generateMermaidDiagram } from '../utils/diagramGenerator';
import { exportNoteToMarkdown, exportFlashcardsToAnkiCSV, exportNoteToPDF } from '../utils/exportManager';
import { saveNotesToCache, saveNoteToCache, getNoteFromCache, getCachedTopicIdsMap } from '../utils/indexedDB';
import BlurFade from './ui/BlurFade';
import BorderBeam from './ui/BorderBeam';

function Mermaid({ chart }: { chart: string }) {
  const [svg, setSvg] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    const uniqueId = `mermaid-${Math.random().toString(36).substring(2, 11)}`;
    const renderChart = async () => {
      try {
        setError(null);
        const isLight = document.documentElement.classList.contains('light');
        mermaid.initialize({ startOnLoad: false, theme: isLight ? 'neutral' : 'dark', securityLevel: 'loose' });
        const { svg: renderedSvg } = await mermaid.render(uniqueId, chart);
        if (isMounted) setSvg(renderedSvg);
      } catch (err: any) {
        if (isMounted) setError(err.message || 'Failed to parse diagram');
      }
    };
    renderChart();
    return () => {
      isMounted = false;
    };
  }, [chart]);

  if (error) {
    return (
      <div className="rounded-xl p-4 font-mono text-xs space-y-2" style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}>
        <p className="font-semibold">Diagram Parse Error</p>
        <pre className="folio-inset rounded-lg p-3 text-[11px] overflow-x-auto text-ink-secondary">{chart}</pre>
        <p className="text-[11px] opacity-85">{error}</p>
      </div>
    );
  }
  if (!svg) {
    return (
      <div className="flex items-center justify-center py-10 gap-2 text-ink-muted font-mono text-xs">
        <div className="h-4 w-4 rounded-full border border-border border-t-accent animate-spin" />
        Rendering diagram…
      </div>
    );
  }
  return <div className="mermaid-frame folio-inset flex justify-center rounded-xl p-5 overflow-x-auto" dangerouslySetInnerHTML={{ __html: svg }} />;
}

interface NotesEngineProps {
  subjects: Subject[];
  selectedSubject: Subject | null;
}

export default function NotesEngine({ selectedSubject }: NotesEngineProps) {
  const [modules, setModules] = useState<Module[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [activeModule, setActiveModule] = useState<Module | null>(null);
  const [activeTopic, setActiveTopic] = useState<Topic | null>(null);
  const [depth, setDepth] = useState<'2mark' | '6mark' | '10mark'>('6mark');

  const [note, setNote] = useState<Note | null>(null);
  const [unsupportedSentences, setUnsupportedSentences] = useState<string[]>([]);
  const [generating, setGenerating] = useState(false);
  const [generatingDiagram, setGeneratingDiagram] = useState(false);
  const [copied, setCopied] = useState(false);
  const [autoFcStatus, setAutoFcStatus] = useState<'idle' | 'generating' | 'success'>('idle');
  const [autoFcError, setAutoFcError] = useState<string | null>(null);
  const [showExportDropdown, setShowExportDropdown] = useState(false);
  const [exportingAnki, setExportingAnki] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [showSourcesDrawer, setShowSourcesDrawer] = useState(false);

  const [summarizeEnabled, setSummarizeEnabled] = useState(false);
  const [summarizing, setSummarizing] = useState(false);
  const [tagSuggesting, setTagSuggesting] = useState(false);
  const [customTagInput, setCustomTagInput] = useState('');

  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState('');
  const [hasDraft, setHasDraft] = useState(false);
  const [draftContent, setDraftContent] = useState('');

  const notesContentRef = useRef<HTMLDivElement>(null);
  const draftScopeRef = useRef<string | null>(null);
  const [scrollProgress, setScrollProgress] = useState(0);

  const [isOfflineLoaded, setIsOfflineLoaded] = useState(false);
  const [cachedTopicIds, setCachedTopicIds] = useState<Record<string, boolean>>({});
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const refreshCachedTopics = async () => setCachedTopicIds(await getCachedTopicIdsMap());
  useEffect(() => { refreshCachedTopics(); }, [topics, note]);

  useEffect(() => {
    if (selectedSubject) fetchModules();
    else { setModules([]); setTopics([]); setActiveModule(null); setActiveTopic(null); }
  }, [selectedSubject]);

  useEffect(() => {
    if (activeModule) fetchTopics();
    else { setTopics([]); setActiveTopic(null); }
  }, [activeModule]);

  useEffect(() => {
    if (activeTopic) fetchNotes();
    else setNote(null);
  }, [activeTopic, depth]);

  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => { try { mermaid.contentLoaded(); } catch { /* noop */ } }, 300);
    return () => clearTimeout(t);
  }, [note]);

  useEffect(() => {
    const onScroll = () => {
      const el = notesContentRef.current;
      if (!el) { setScrollProgress(0); return; }
      const rect = el.getBoundingClientRect();
      const total = rect.height - window.innerHeight;
      setScrollProgress(total <= 0 ? 100 : Math.min(Math.max((-rect.top / total) * 100, 0), 100));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    onScroll();
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [note, depth]);

  useEffect(() => {
    const fetchSummary = async () => {
      if (!summarizeEnabled || !note || !activeTopic || note.summary_md || isOfflineLoaded || !isOnline) return;
      setSummarizing(true);
      try {
        const res = await fetch('/api/summarize-note', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ noteText: note.content_md }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.summary) {
            const updated = { ...note, summary_md: data.summary };
            setNote(updated);
            await saveNoteToCache(updated);
            await fetch('/api/notes/update', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                topicId: activeTopic.id, depth, content_md: note.content_md,
                confidence: note.confidence, summary_md: data.summary,
              }),
            });
            refreshCachedTopics();
          }
        }
      } catch (e) { console.error(e); } finally { setSummarizing(false); }
    };
    fetchSummary();
  }, [summarizeEnabled, note?.id, note?.content_md, isOfflineLoaded, isOnline]);

  useEffect(() => {
    const scopeKey = activeTopic ? `${activeTopic.id}_${depth}` : null;
    if (scopeKey !== draftScopeRef.current) { draftScopeRef.current = scopeKey; return; }
    if (isEditing && activeTopic && editContent && editContent !== note?.content_md) {
      localStorage.setItem(`tattva_draft_${activeTopic.id}_${depth}`, editContent);
      setHasDraft(true);
      setDraftContent(editContent);
    } else if (isEditing && activeTopic && (!editContent || editContent === note?.content_md)) {
      localStorage.removeItem(`tattva_draft_${activeTopic.id}_${depth}`);
      setHasDraft(false);
      setDraftContent('');
    }
  }, [editContent, isEditing, activeTopic, depth, note?.content_md]);

  const fetchModules = async () => {
    if (!selectedSubject) return;
    try {
      const data = await fetch(`/api/modules?subjectId=${selectedSubject.id}`).then((r) => r.json());
      setModules(data);
      setActiveModule(data.length > 0 ? data[0] : null);
    } catch (e) { console.error(e); }
  };

  const fetchTopics = async () => {
    if (!activeModule) return;
    try {
      const data = await fetch(`/api/topics?moduleId=${activeModule.id}`).then((r) => r.json());
      setTopics(data);
      setActiveTopic(data.length > 0 ? data[0] : null);
    } catch (e) { console.error(e); }
  };

  const fetchNotes = async () => {
    if (!activeTopic) return;
    setIsEditing(false);
    setEditContent('');
    setNote(null);
    const savedDraft = localStorage.getItem(`tattva_draft_${activeTopic.id}_${depth}`);
    setHasDraft(Boolean(savedDraft));
    setDraftContent(savedDraft || '');
    try {
      const res = await fetch(`/api/notes?topicId=${activeTopic.id}`);
      if (!res.ok) throw new Error('Network failed');
      const list: Note[] = await res.json();
      if (list?.length) await saveNotesToCache(list);
      setNote(list.find((n) => n.depth === depth) || null);
      setUnsupportedSentences([]);
      setIsOfflineLoaded(false);
      setAutoFcStatus('idle');
    } catch {
      const cached = await getNoteFromCache(activeTopic.id, depth);
      setNote(cached || null);
      setUnsupportedSentences([]);
      setIsOfflineLoaded(Boolean(cached));
      setAutoFcStatus('idle');
    }
  };

  const handleSaveNote = async () => {
    if (!activeTopic) return;
    setGenerating(true);
    try {
      if (!isOnline || isOfflineLoaded) {
        const localNote: Note = note
          ? { ...note, content_md: editContent, generated_at: new Date().toISOString(), version: note.version + 1 }
          : { id: `local-${activeTopic.id}-${depth}`, topic_id: activeTopic.id, depth, content_md: editContent, confidence: 'grounded', version: 1, generated_at: new Date().toISOString() };
        await saveNoteToCache(localNote);
        setNote(localNote);
        setIsOfflineLoaded(true);
        await refreshCachedTopics();
        localStorage.removeItem(`tattva_draft_${activeTopic.id}_${depth}`);
        setHasDraft(false); setDraftContent(''); setIsEditing(false);
        return;
      }
      const res = await fetch('/api/notes/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topicId: activeTopic.id, depth, content_md: editContent,
          confidence: note ? note.confidence : 'grounded', summary_md: note?.summary_md,
        }),
      });
      if (res.ok) {
        const saved = await res.json();
        setNote(saved);
        await saveNoteToCache(saved);
        await refreshCachedTopics();
        localStorage.removeItem(`tattva_draft_${activeTopic.id}_${depth}`);
        setHasDraft(false); setDraftContent(''); setIsEditing(false);
      }
    } catch (e) { console.error(e); } finally { setGenerating(false); }
  };

  const handleGenerateNotes = async () => {
    if (!activeTopic) return;
    setGenerating(true);
    try {
      const res = await fetch('/api/generate-notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topicId: activeTopic.id, depth }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setNote(data.note);
      setUnsupportedSentences(data.unsupported_sentences || []);
      setIsOfflineLoaded(false);
      if (data.note) { await saveNoteToCache(data.note); await refreshCachedTopics(); }
    } catch (e) { console.error(e); } finally { setGenerating(false); }
  };

  const handleAutoGenerateFlashcards = async () => {
    if (!activeTopic || !note) return;
    setAutoFcStatus('generating');
    setAutoFcError(null);
    try {
      const res = await fetch('/api/flashcards/auto-generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topicId: activeTopic.id, noteText: note.content_md }),
      });
      if (res.ok) {
        setAutoFcStatus('success');
        setTimeout(() => setAutoFcStatus('idle'), 3000);
      } else {
        let msg = 'Failed to generate flashcards.';
        try { const body = await res.json(); if (body?.error) msg = body.error; } catch { /* noop */ }
        setAutoFcError(msg);
        setAutoFcStatus('idle');
      }
    } catch (e: any) {
      setAutoFcError(e?.message || 'Flashcard generation failed.');
      setAutoFcStatus('idle');
    }
  };

  const handleSuggestTags = async () => {
    if (!note || !activeTopic) return;
    setTagSuggesting(true);
    try {
      const res = await fetch('/api/notes/suggest-tags', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ noteText: note.content_md }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.tags?.length) {
          const updated = { ...note, tags: data.tags };
          setNote(updated);
          await fetch('/api/notes/update', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ topicId: activeTopic.id, depth, content_md: note.content_md, confidence: note.confidence, summary_md: note.summary_md, tags: data.tags }),
          });
          await saveNoteToCache(updated);
          refreshCachedTopics();
        }
      }
    } catch (e) { console.error(e); } finally { setTagSuggesting(false); }
  };

  const handleAddTag = async (raw: string) => {
    if (!note || !activeTopic || !raw.trim()) return;
    const t = raw.trim();
    if ((note.tags || []).includes(t)) return;
    const updatedTags = [...(note.tags || []), t];
    const updated = { ...note, tags: updatedTags };
    setNote(updated);
    try {
      if (isOnline && !isOfflineLoaded) {
        await fetch('/api/notes/update', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ topicId: activeTopic.id, depth, content_md: note.content_md, confidence: note.confidence, summary_md: note.summary_md, tags: updatedTags }),
        });
      }
      await saveNoteToCache(updated);
      refreshCachedTopics();
    } catch (e) { console.error(e); }
  };

  const handleRemoveTag = async (tag: string) => {
    if (!note || !activeTopic) return;
    const updatedTags = (note.tags || []).filter((t) => t !== tag);
    const updated = { ...note, tags: updatedTags };
    setNote(updated);
    try {
      if (isOnline && !isOfflineLoaded) {
        await fetch('/api/notes/update', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ topicId: activeTopic.id, depth, content_md: note.content_md, confidence: note.confidence, summary_md: note.summary_md, tags: updatedTags }),
        });
      }
      await saveNoteToCache(updated);
      refreshCachedTopics();
    } catch (e) { console.error(e); }
  };

  const handleGenerateDiagram = async () => {
    if (!note || !activeTopic) return;
    setGeneratingDiagram(true);
    try {
      if (/### Process Flow Visualizer/.test(note.content_md)) return;
      const code = await generateMermaidDiagram(note.content_md);
      const res = await fetch('/api/notes/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topicId: activeTopic.id, depth,
          content_md: note.content_md + `\n\n### Process Flow Visualizer\n\n\`\`\`mermaid\n${code}\n\`\`\`\n`,
          confidence: note.confidence,
        }),
      });
      if (res.ok) setNote(await res.json());
    } catch (e) { console.error(e); } finally { setGeneratingDiagram(false); }
  };

  const handleExportFlashcardsToAnki = async () => {
    if (!activeTopic) return;
    setExportingAnki(true);
    setExportError(null);
    try {
      const res = await fetch(`/api/flashcards?topicId=${activeTopic.id}`);
      if (res.ok) {
        const cards = await res.json();
        if (cards?.length) {
          exportFlashcardsToAnkiCSV(cards, activeTopic.name);
          setShowExportDropdown(false);
        } else {
          setExportError('No flashcards yet for this topic.');
          setTimeout(() => setExportError(null), 5000);
        }
      }
    } catch {
      setExportError('Export failed.');
      setTimeout(() => setExportError(null), 5000);
    } finally { setExportingAnki(false); }
  };

  const renderNoteMarkdown = (md: string) => {
    const parts = md.split(/```mermaid([\s\S]*?)```/);
    if (parts.length === 1) return <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>{md}</ReactMarkdown>;
    return (
      <div className="space-y-6">
        {parts.map((part, idx) =>
          idx % 2 === 1 ? (
            <div key={idx} className="my-6 space-y-2">
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-accent">Process Flowchart</p>
              <Mermaid chart={part.trim()} />
            </div>
          ) : (
            <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]} key={idx}>{part}</ReactMarkdown>
          )
        )}
      </div>
    );
  };

  const citations = note
    ? Array.from(new Set(note.content_md.match(/\(Source:\s*([^,]+),\s*p\.(\d+)\)/g) || [])).map((m) => {
        const parts = m.replace(/^\(Source:\s*/, '').replace(/\)$/, '').split(', p.');
        return { file: parts[0], page: parts[1] };
      })
    : [];

  return (
    <div id="notes-engine" className="mx-auto max-w-[900px] space-y-6">
      {/* ─── FLOATING TOP PICKER RIBBON (ZERO LEFT SIDEBAR!) ─── */}
      <BlurFade delay={0.02}>
        <div className="folio-card rounded-2xl p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-0">
            <select
              aria-label="Select module"
              value={activeModule?.id || ''}
              onChange={(e) => {
                const m = modules.find((x) => x.id === e.target.value);
                if (m) setActiveModule(m);
              }}
              className="folio-input tattava-select rounded-xl py-2 pl-3 text-xs sm:text-sm font-medium max-w-[230px] cursor-pointer"
            >
              {modules.length === 0 && <option value="">No modules</option>}
              {modules.map((m) => (
                <option key={m.id} value={m.id}>M{m.number}: {m.title}</option>
              ))}
            </select>

            <select
              aria-label="Select topic"
              value={activeTopic?.id || ''}
              onChange={(e) => {
                const t = topics.find((x) => x.id === e.target.value);
                if (t) setActiveTopic(t);
              }}
              className="folio-input tattava-select rounded-xl py-2 pl-3 text-xs sm:text-sm font-medium max-w-[280px] cursor-pointer"
            >
              {topics.length === 0 && <option value="">No topics yet</option>}
              {topics.map((t) => (
                <option key={t.id} value={t.id}>
                  {cachedTopicIds[t.id] ? '● ' : ''}{t.name}
                </option>
              ))}
            </select>

            {!isOnline && (
              <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase text-warn px-2">
                <WifiOff className="h-3.5 w-3.5" /> Offline
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Mark Depth Pill */}
            <div className="folio-inset relative inline-flex rounded-xl p-1">
              {(['2mark', '6mark', '10mark'] as const).map((lvl) => {
                const active = depth === lvl;
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setDepth(lvl)}
                    className="relative rounded-lg px-2.5 sm:px-3 py-1 font-mono text-[11px] uppercase cursor-pointer"
                    style={{ color: active ? 'var(--accent-ink)' : 'var(--ink-muted)' }}
                  >
                    {active && (
                      <motion.span
                        layoutId="notes-depth-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                        className="absolute inset-0 rounded-lg"
                        style={{ backgroundColor: 'var(--accent)' }}
                      />
                    )}
                    <span className="relative z-10">{lvl === '2mark' ? '2M' : lvl === '6mark' ? '6M' : '10M'}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setShowSourcesDrawer((v) => !v)}
              className="folio-btn-ghost flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium cursor-pointer"
            >
              <Bookmark className="h-3.5 w-3.5 text-accent" />
              <span className="hidden sm:inline">Sources</span>
              {citations.length > 0 && (
                <span className="font-mono text-[10px] text-accent">{citations.length}</span>
              )}
            </button>
          </div>
        </div>
      </BlurFade>

      {/* Collapsible Sources & Rules Sheet */}
      <AnimatePresence initial={false}>
        {showSourcesDrawer && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.24 }}
            className="overflow-hidden"
          >
            <div className="folio-card rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="space-y-2.5">
                <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-accent">
                  Verified Citations ({citations.length})
                </p>
                {citations.length === 0 ? (
                  <p className="text-xs italic text-ink-muted">No textbook citations attached yet.</p>
                ) : (
                  <div className="space-y-1.5">
                    {citations.map((c, i) => (
                      <div key={i} className="folio-inset rounded-lg px-3 py-2 flex items-center justify-between text-xs gap-2">
                        <span className="truncate text-ink">{c.file}</span>
                        <span className="font-mono text-[11px] text-accent shrink-0">p. {c.page}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="space-y-2 text-xs text-ink-muted leading-relaxed">
                <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-subtle">Answer Depth Guide</p>
                <p><strong className="text-ink">2M ·</strong> Crisp core definition or formula in 2–4 lines.</p>
                <p><strong className="text-ink">6M ·</strong> Structured explanation with worked example.</p>
                <p><strong className="text-ink">10M ·</strong> Full essay, derivations, comparisons, and flowchart.</p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ─── CENTERED EDITORIAL MANUSCRIPT ─── */}
      <BlurFade delay={0.06}>
        <article className="folio-card relative overflow-hidden rounded-3xl p-6 sm:p-11 min-h-[560px]">
          {generating && <BorderBeam size={200} duration={4} />}

          {note && !generating && !isEditing && (
            <div className="sticky top-0 -mx-6 sm:-mx-11 -mt-6 sm:-mt-11 mb-7 h-[3px] bg-border overflow-hidden z-20">
              <div className="h-full transition-all duration-150" style={{ width: `${scrollProgress}%`, backgroundColor: 'var(--accent)' }} />
            </div>
          )}

          {hasDraft && !isEditing && !generating && activeTopic && (
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl p-4" style={{ backgroundColor: 'var(--accent-soft)', border: '1px solid var(--accent-border)' }}>
              <p className="text-xs text-ink-secondary">
                <strong className="text-accent font-medium">Unsaved draft found</strong> for this topic.
              </p>
              <div className="flex gap-2">
                <button type="button" onClick={() => { setEditContent(draftContent); setIsEditing(true); }} className="folio-btn-accent rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer">
                  Resume
                </button>
                <button type="button" onClick={() => { localStorage.removeItem(`tattva_draft_${activeTopic.id}_${depth}`); setHasDraft(false); setDraftContent(''); }} className="folio-btn-ghost rounded-lg px-3 py-1.5 text-xs cursor-pointer">
                  Discard
                </button>
              </div>
            </div>
          )}

          {isEditing && activeTopic ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-end justify-between gap-3 pb-4" style={{ borderBottom: '1px solid var(--border)' }}>
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-accent">
                    Editing · {depth === '2mark' ? '2-Mark' : depth === '6mark' ? '6-Mark' : '10-Mark'}
                  </span>
                  <h2 className="font-serif text-3xl font-medium text-ink mt-1">{activeTopic.name}</h2>
                </div>
                <span className="font-mono text-[11px] text-ink-subtle tabular-nums">Autosaved · {editContent.length} chars</span>
              </div>
              <textarea
                value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
                placeholder="Write notes in Markdown (supports LaTeX $...$ and ```mermaid blocks)…"
                className="folio-input w-full min-h-[420px] rounded-2xl p-5 font-mono text-xs leading-relaxed resize-y"
              />
              <div className="flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    localStorage.removeItem(`tattva_draft_${activeTopic.id}_${depth}`);
                    setHasDraft(false); setDraftContent(''); setEditContent(note?.content_md || ''); setIsEditing(false);
                  }}
                  className="folio-btn-ghost rounded-xl px-4 py-2 text-xs flex items-center gap-1.5 cursor-pointer"
                  style={{ color: 'var(--danger)' }}
                >
                  <Trash2 className="h-3.5 w-3.5" /> Discard
                </button>
                <button
                  type="button"
                  onClick={handleSaveNote}
                  disabled={generating}
                  className="folio-btn-accent rounded-xl px-5 py-2 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  {generating ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                  {generating ? 'Saving…' : 'Save Note'}
                </button>
              </div>
            </div>
          ) : generating ? (
            <div className="space-y-5 py-6">
              <div className="h-8 w-2/3 rounded skeleton" />
              {[100, 94, 88, 96, 72, 85].map((w, i) => (
                <div key={i} className="h-4 rounded skeleton" style={{ width: `${w}%` }} />
              ))}
            </div>
          ) : activeTopic ? (
            note ? (
              <div ref={notesContentRef} className="space-y-7">
                {isOfflineLoaded && (
                  <div className="flex items-center gap-2.5 rounded-xl px-4 py-3 text-xs" style={{ backgroundColor: 'var(--warn-soft)', color: 'var(--warn)' }}>
                    <WifiOff className="h-4 w-4 shrink-0" /> Viewing offline cached note. Reconnect for AI tools.
                  </div>
                )}

                <header className="space-y-3 pb-6" style={{ borderBottom: '1px solid var(--border)' }}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-accent">
                      {activeModule?.title}
                    </span>
                    <span
                      className="inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 font-mono text-[10px] uppercase tracking-wider"
                      style={{
                        backgroundColor: note.confidence === 'grounded' ? 'var(--ok-soft)' : note.confidence === 'partial' ? 'var(--info-soft)' : 'var(--warn-soft)',
                        color: note.confidence === 'grounded' ? 'var(--ok)' : note.confidence === 'partial' ? 'var(--info)' : 'var(--warn)',
                      }}
                    >
                      {note.confidence === 'grounded' ? <CheckCircle2 className="h-3 w-3" /> : <AlertTriangle className="h-3 w-3" />}
                      {note.confidence}
                    </span>
                  </div>

                  <h1 className="font-serif text-3xl sm:text-4xl font-medium text-ink leading-[1.15]">
                    {activeTopic.name}
                  </h1>

                  {/* Action Toolbar inline under title */}
                  <div className="flex flex-wrap items-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setSummarizeEnabled((v) => !v)}
                      className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium cursor-pointer"
                      style={{
                        backgroundColor: summarizeEnabled ? 'var(--accent-soft)' : 'var(--surface-inset)',
                        border: `1px solid ${summarizeEnabled ? 'var(--accent)' : 'var(--border)'}`,
                        color: summarizeEnabled ? 'var(--accent)' : 'var(--ink-secondary)',
                      }}
                    >
                      <Sparkles className="h-3.5 w-3.5" /> Key Takeaways
                    </button>
                    <button type="button" onClick={() => { setEditContent(note.content_md); setIsEditing(true); }} className="folio-btn-ghost rounded-full px-3 py-1.5 text-xs flex items-center gap-1.5 cursor-pointer">
                      <PenSquare className="h-3.5 w-3.5" /> Edit
                    </button>
                    <button type="button" onClick={handleGenerateDiagram} disabled={generatingDiagram || isOfflineLoaded} className="folio-btn-ghost rounded-full px-3 py-1.5 text-xs flex items-center gap-1.5 disabled:opacity-45 cursor-pointer">
                      {generatingDiagram ? <RefreshCw className="h-3.5 w-3.5 animate-spin text-accent" /> : <GitFork className="h-3.5 w-3.5 text-accent" />}
                      Diagram
                    </button>
                    <button
                      type="button"
                      onClick={() => { navigator.clipboard.writeText(note.content_md); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
                      className="folio-btn-ghost rounded-full px-3 py-1.5 text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      {copied ? <Check className="h-3.5 w-3.5 text-ok" /> : <Copy className="h-3.5 w-3.5" />}
                      {copied ? 'Copied' : 'Copy'}
                    </button>
                    <div className="relative">
                      <button type="button" onClick={() => setShowExportDropdown((v) => !v)} className="folio-btn-ghost rounded-full px-3 py-1.5 text-xs flex items-center gap-1 cursor-pointer">
                        <Download className="h-3.5 w-3.5" /> Export <ChevronDown className="h-3 w-3" />
                      </button>
                      {showExportDropdown && (
                        <>
                          <div className="fixed inset-0 z-40" onClick={() => setShowExportDropdown(false)} />
                          <div className="absolute left-0 mt-2 w-48 rounded-xl p-1.5 z-50 space-y-0.5" style={{ backgroundColor: 'var(--surface-elevated)', border: '1px solid var(--border-strong)', boxShadow: 'var(--shadow-pop)' }}>
                            <button type="button" onClick={() => { exportNoteToMarkdown(activeTopic.name, depth, note.content_md); setShowExportDropdown(false); }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-ink-secondary hover:bg-[var(--surface-hover)] cursor-pointer">
                              <FileText className="h-3.5 w-3.5 text-accent" /> Markdown (.md)
                            </button>
                            <button type="button" onClick={() => { exportNoteToPDF(activeTopic.name, depth, note.content_md); setShowExportDropdown(false); }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-ink-secondary hover:bg-[var(--surface-hover)] cursor-pointer">
                              <FileText className="h-3.5 w-3.5 text-danger" /> PDF (.pdf)
                            </button>
                            <button type="button" onClick={handleExportFlashcardsToAnki} disabled={exportingAnki || isOfflineLoaded} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-ink-secondary hover:bg-[var(--surface-hover)] disabled:opacity-45 cursor-pointer">
                              <FileSpreadsheet className="h-3.5 w-3.5 text-ok" /> {exportingAnki ? 'Preparing…' : 'Anki CSV'}
                            </button>
                            {exportError && <p className="px-3 py-1.5 text-[10px] text-warn border-t border-border">{exportError}</p>}
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </header>

                {unsupportedSentences.length > 0 && (
                  <div className="rounded-xl p-4 space-y-1.5" style={{ backgroundColor: 'var(--warn-soft)', color: 'var(--warn)' }}>
                    <p className="text-xs font-semibold flex items-center gap-1.5"><AlertTriangle className="h-4 w-4" /> {unsupportedSentences.length} claims need manual review</p>
                    <ul className="list-disc pl-5 text-xs space-y-1 text-ink-secondary">
                      {unsupportedSentences.map((s, i) => <li key={i}>{s}</li>)}
                    </ul>
                  </div>
                )}

                {summarizeEnabled && (
                  <div className="rounded-xl p-5 space-y-2.5" style={{ backgroundColor: 'var(--accent-soft)', borderLeft: '3px solid var(--accent)' }}>
                    <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-accent flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5" /> Key Takeaways
                    </p>
                    {summarizing ? (
                      <div className="space-y-2"><div className="h-3 w-4/5 rounded skeleton" /><div className="h-3 w-3/5 rounded skeleton" /></div>
                    ) : note.summary_md ? (
                      <div className="tattva-prose text-sm"><ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>{note.summary_md}</ReactMarkdown></div>
                    ) : (
                      <p className="text-xs italic text-ink-muted">{isOnline ? 'Generating summary…' : 'Unavailable offline.'}</p>
                    )}
                  </div>
                )}

                {/* Generous High-Legibility Prose */}
                <div className="tattva-prose">{renderNoteMarkdown(note.content_md)}</div>

                {/* Tags & Flashcards Footer */}
                <footer className="pt-6 space-y-5" style={{ borderTop: '1px solid var(--border)' }}>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(note.tags || []).map((tag, i) => (
                        <span key={i} className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[11px] bg-surface-inset border border-border text-ink-secondary">
                          #{tag}
                          <button type="button" onClick={() => handleRemoveTag(tag)} className="text-ink-subtle hover:text-danger cursor-pointer" aria-label={`Remove ${tag}`}>
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                      {isOnline && !isOfflineLoaded && (
                        <button type="button" onClick={handleSuggestTags} disabled={tagSuggesting} className="font-mono text-[11px] text-accent hover:underline cursor-pointer px-1">
                          {tagSuggesting ? 'Tagging…' : '+ Suggest Tags'}
                        </button>
                      )}
                    </div>

                    <form onSubmit={(e) => { e.preventDefault(); if (customTagInput.trim()) { handleAddTag(customTagInput); setCustomTagInput(''); } }} className="flex gap-1.5">
                      <input type="text" value={customTagInput} onChange={(e) => setCustomTagInput(e.target.value)} placeholder="Add tag…" className="folio-input rounded-lg px-2.5 py-1 text-xs w-32" />
                      <button type="submit" className="folio-btn-ghost rounded-lg px-2.5 py-1 text-xs cursor-pointer">Add</button>
                    </form>
                  </div>

                  <div className="folio-inset rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-ink">Turn this note into flashcards</p>
                      <p className="text-xs text-ink-muted">Build an SM-2 recall deck directly from this reading.</p>
                      {autoFcError && <p className="text-xs text-danger mt-1">{autoFcError}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={handleAutoGenerateFlashcards}
                      disabled={autoFcStatus === 'generating' || isOfflineLoaded}
                      className="folio-btn-primary rounded-xl px-4 py-2.5 text-xs font-medium flex items-center gap-2 disabled:opacity-45 cursor-pointer"
                    >
                      <Brain className="h-4 w-4" />
                      {isOfflineLoaded ? 'Offline' : autoFcStatus === 'generating' ? 'Generating…' : autoFcStatus === 'success' ? 'Deck Created!' : 'Create Flashcards'}
                    </button>
                  </div>
                </footer>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center text-center py-28 space-y-5">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-soft text-accent border border-accent-border">
                  <BookOpen className="h-6 w-6" />
                </span>
                <div className="space-y-1.5 max-w-sm">
                  <h2 className="font-serif text-3xl font-medium text-ink">
                    Ready to draft {activeTopic.name}
                  </h2>
                  <p className="text-sm text-ink-muted">
                    No {depth === '2mark' ? '2-Mark' : depth === '6mark' ? '6-Mark' : '10-Mark'} note exists yet. Generate one from your syllabus PDFs or write it manually.
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-2.5">
                  <button type="button" onClick={handleGenerateNotes} disabled={generating || !isOnline} className="folio-btn-accent rounded-xl px-5 py-2.5 text-sm font-semibold flex items-center gap-2 disabled:opacity-45 cursor-pointer">
                    <Play className="h-4 w-4" /> Generate Note
                  </button>
                  <button type="button" onClick={() => { setEditContent(''); setIsEditing(true); }} className="folio-btn-ghost rounded-xl px-5 py-2.5 text-sm flex items-center gap-2 cursor-pointer">
                    <PenSquare className="h-4 w-4" /> Write Manually
                  </button>
                </div>
              </div>
            )
          ) : (
            <div className="flex items-center justify-center py-28 text-sm text-ink-muted">
              Choose a module and topic above to open its note.
            </div>
          )}
        </article>
      </BlurFade>
    </div>
  );
}
