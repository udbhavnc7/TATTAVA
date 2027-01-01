import React, { useState, useEffect, useRef } from 'react';
import {
  BookOpen, Brain, Download, Copy, Check, Sparkles, ChevronRight,
  FileText, CheckCircle2, AlertTriangle, Play, GitFork, RefreshCw,
  ChevronDown, FileSpreadsheet, Database, WifiOff, PenSquare, Save,
  X, Trash2,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import mermaid from 'mermaid';
import { motion } from 'motion/react';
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
        mermaid.initialize({
          startOnLoad: false,
          theme: isLight ? 'neutral' : 'dark',
          securityLevel: 'loose',
        });
        const { svg: renderedSvg } = await mermaid.render(uniqueId, chart);
        if (isMounted) setSvg(renderedSvg);
      } catch (err: any) {
        console.error('Mermaid render error:', err);
        if (isMounted) setError(err.message || 'Failed to parse and render diagram');
      }
    };

    renderChart();
    return () => {
      isMounted = false;
    };
  }, [chart]);

  if (error) {
    return (
      <div
        className="rounded-xl p-4 font-mono text-xs space-y-2"
        style={{
          backgroundColor: 'var(--danger-soft)',
          color: 'var(--danger)',
          border: '1px solid rgba(201,115,109,0.35)',
        }}
      >
        <p className="font-semibold">Diagram Parse Error</p>
        <pre className="folio-inset rounded-lg p-3 text-[10px] overflow-x-auto select-all max-h-40 text-ink-secondary">
          {chart}
        </pre>
        <p className="text-[10px] opacity-80">{error}</p>
      </div>
    );
  }

  if (!svg) {
    return (
      <div className="flex flex-col items-center justify-center py-10 gap-2 text-ink-muted font-mono text-xs">
        <div className="h-4 w-4 rounded-full border border-border border-t-accent animate-spin" />
        <span>Rendering diagram…</span>
      </div>
    );
  }

  return (
    <div
      className="mermaid-frame folio-inset flex justify-center rounded-xl p-5 overflow-x-auto w-full select-none"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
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
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const refreshCachedTopics = async () => {
    const cacheMap = await getCachedTopicIdsMap();
    setCachedTopicIds(cacheMap);
  };

  useEffect(() => {
    refreshCachedTopics();
  }, [topics, note]);

  useEffect(() => {
    if (selectedSubject) {
      fetchModules();
    } else {
      setModules([]);
      setTopics([]);
      setActiveModule(null);
      setActiveTopic(null);
    }
  }, [selectedSubject]);

  useEffect(() => {
    if (activeModule) {
      fetchTopics();
    } else {
      setTopics([]);
      setActiveTopic(null);
    }
  }, [activeModule]);

  useEffect(() => {
    if (activeTopic) {
      fetchNotes();
    } else {
      setNote(null);
    }
  }, [activeTopic, depth]);

  useEffect(() => {
    if (note) {
      const timer = setTimeout(() => {
        try {
          mermaid.contentLoaded();
        } catch (e) {
          console.error('Mermaid graph render error:', e);
        }
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [note]);

  useEffect(() => {
    const handleScroll = () => {
      const element = notesContentRef.current;
      if (!element) {
        setScrollProgress(0);
        return;
      }
      const rect = element.getBoundingClientRect();
      const totalScrollableDistance = rect.height - window.innerHeight;
      if (totalScrollableDistance <= 0) {
        setScrollProgress(100);
      } else {
        const scrolled = -rect.top;
        setScrollProgress(Math.min(Math.max((scrolled / totalScrollableDistance) * 100, 0), 100));
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll);
    handleScroll();
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
    };
  }, [note, depth]);

  useEffect(() => {
    const fetchSummaryIfNeeded = async () => {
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
            const updatedNote = { ...note, summary_md: data.summary };
            setNote(updatedNote);
            await saveNoteToCache(updatedNote);
            await fetch('/api/notes/update', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                topicId: activeTopic.id,
                depth,
                content_md: note.content_md,
                confidence: note.confidence,
                summary_md: data.summary,
              }),
            });
            refreshCachedTopics();
          }
        }
      } catch (error) {
        console.error('Failed to generate note key takeaway summary:', error);
      } finally {
        setSummarizing(false);
      }
    };

    fetchSummaryIfNeeded();
  }, [summarizeEnabled, note?.id, note?.content_md, isOfflineLoaded, isOnline]);

  useEffect(() => {
    const scopeKey = activeTopic ? `${activeTopic.id}_${depth}` : null;
    if (scopeKey !== draftScopeRef.current) {
      draftScopeRef.current = scopeKey;
      return;
    }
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

  const handleSaveNote = async () => {
    if (!activeTopic) return;
    setGenerating(true);
    try {
      if (!isOnline || isOfflineLoaded) {
        const localNote: Note = note
          ? {
              ...note,
              content_md: editContent,
              generated_at: new Date().toISOString(),
              version: note.version + 1,
            }
          : {
              id: `local-${activeTopic.id}-${depth}`,
              topic_id: activeTopic.id,
              depth,
              content_md: editContent,
              confidence: 'grounded',
              version: 1,
              generated_at: new Date().toISOString(),
            };
        await saveNoteToCache(localNote);
        setNote(localNote);
        setIsOfflineLoaded(true);
        await refreshCachedTopics();
        localStorage.removeItem(`tattva_draft_${activeTopic.id}_${depth}`);
        setHasDraft(false);
        setDraftContent('');
        setIsEditing(false);
        return;
      }

      const response = await fetch('/api/notes/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topicId: activeTopic.id,
          depth,
          content_md: editContent,
          confidence: note ? note.confidence : 'grounded',
          summary_md: note?.summary_md,
        }),
      });

      if (response.ok) {
        const savedNote = await response.json();
        setNote(savedNote);
        await saveNoteToCache(savedNote);
        await refreshCachedTopics();
        localStorage.removeItem(`tattva_draft_${activeTopic.id}_${depth}`);
        setHasDraft(false);
        setDraftContent('');
        setIsEditing(false);
      } else {
        console.error('Failed to save changes to the server.');
      }
    } catch (err) {
      console.error('Failed to save edited note:', err);
    } finally {
      setGenerating(false);
    }
  };

  const fetchModules = async () => {
    if (!selectedSubject) return;
    try {
      const res = await fetch(`/api/modules?subjectId=${selectedSubject.id}`);
      const data = await res.json();
      setModules(data);
      setActiveModule(data.length > 0 ? data[0] : null);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchTopics = async () => {
    if (!activeModule) return;
    try {
      const res = await fetch(`/api/topics?moduleId=${activeModule.id}`);
      const data = await res.json();
      setTopics(data);
      setActiveTopic(data.length > 0 ? data[0] : null);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchNotes = async () => {
    if (!activeTopic) return;
    setIsEditing(false);
    setEditContent('');
    setNote(null);
    const draftKey = `tattva_draft_${activeTopic.id}_${depth}`;
    const savedDraft = localStorage.getItem(draftKey);
    if (savedDraft) {
      setHasDraft(true);
      setDraftContent(savedDraft);
    } else {
      setHasDraft(false);
      setDraftContent('');
    }

    try {
      const res = await fetch(`/api/notes?topicId=${activeTopic.id}`);
      if (!res.ok) throw new Error('Network response was not ok');
      const notesList: Note[] = await res.json();
      if (notesList && notesList.length > 0) await saveNotesToCache(notesList);
      const match = notesList.find((n) => n.depth === depth);
      setNote(match || null);
      setUnsupportedSentences([]);
      setIsOfflineLoaded(false);
      setAutoFcStatus('idle');
    } catch (e) {
      console.warn('Network fetch failed, attempting IndexedDB cache…', e);
      const cachedNote = await getNoteFromCache(activeTopic.id, depth);
      if (cachedNote) {
        setNote(cachedNote);
        setUnsupportedSentences([]);
        setIsOfflineLoaded(true);
        setAutoFcStatus('idle');
      } else {
        setNote(null);
        setIsOfflineLoaded(false);
      }
    }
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
      if (!res.ok) {
        let message = `Generation failed (HTTP ${res.status})`;
        try {
          const errorBody = await res.json();
          if (errorBody?.error) message = errorBody.error;
        } catch {
          /* non-JSON */
        }
        throw new Error(message);
      }
      const data = await res.json();
      setNote(data.note);
      setUnsupportedSentences(data.unsupported_sentences || []);
      setIsOfflineLoaded(false);
      if (data.note) {
        await saveNoteToCache(data.note);
        await refreshCachedTopics();
      }
    } catch (e) {
      console.error(e);
    } finally {
      setGenerating(false);
    }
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
        let message = 'Failed to auto-generate flashcards.';
        try {
          const errorBody = await res.json();
          if (errorBody?.error) message = errorBody.error;
        } catch {
          /* non-JSON */
        }
        setAutoFcError(message);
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
        if (data.tags && data.tags.length > 0) {
          const updatedNote = { ...note, tags: data.tags };
          setNote(updatedNote);
          await fetch('/api/notes/update', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              topicId: activeTopic.id,
              depth,
              content_md: note.content_md,
              confidence: note.confidence,
              summary_md: note.summary_md,
              tags: data.tags,
            }),
          });
          await saveNoteToCache(updatedNote);
          refreshCachedTopics();
        }
      }
    } catch (error) {
      console.error('Failed to suggest tags:', error);
    } finally {
      setTagSuggesting(false);
    }
  };

  const handleAddTag = async (newTag: string) => {
    if (!note || !activeTopic || !newTag.trim()) return;
    const trimmed = newTag.trim();
    const currentTags = note.tags || [];
    if (currentTags.includes(trimmed)) return;
    const updatedTags = [...currentTags, trimmed];
    const updatedNote = { ...note, tags: updatedTags };
    setNote(updatedNote);
    try {
      if (isOnline && !isOfflineLoaded) {
        await fetch('/api/notes/update', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            topicId: activeTopic.id,
            depth,
            content_md: note.content_md,
            confidence: note.confidence,
            summary_md: note.summary_md,
            tags: updatedTags,
          }),
        });
      }
      await saveNoteToCache(updatedNote);
      refreshCachedTopics();
    } catch (e) {
      console.error('Failed to add tag:', e);
    }
  };

  const handleRemoveTag = async (tagToRemove: string) => {
    if (!note || !activeTopic) return;
    const updatedTags = (note.tags || []).filter((t) => t !== tagToRemove);
    const updatedNote = { ...note, tags: updatedTags };
    setNote(updatedNote);
    try {
      if (isOnline && !isOfflineLoaded) {
        await fetch('/api/notes/update', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            topicId: activeTopic.id,
            depth,
            content_md: note.content_md,
            confidence: note.confidence,
            summary_md: note.summary_md,
            tags: updatedTags,
          }),
        });
      }
      await saveNoteToCache(updatedNote);
      refreshCachedTopics();
    } catch (e) {
      console.error('Failed to remove tag:', e);
    }
  };

  const copyToClipboard = () => {
    if (!note) return;
    navigator.clipboard.writeText(note.content_md);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const downloadMarkdown = () => {
    if (!note || !activeTopic) return;
    exportNoteToMarkdown(activeTopic.name, depth, note.content_md);
    setShowExportDropdown(false);
  };

  const downloadPDF = () => {
    if (!note || !activeTopic) return;
    exportNoteToPDF(activeTopic.name, depth, note.content_md);
    setShowExportDropdown(false);
  };

  const handleExportFlashcardsToAnki = async () => {
    if (!activeTopic) return;
    setExportingAnki(true);
    setExportError(null);
    try {
      const res = await fetch(`/api/flashcards?topicId=${activeTopic.id}`);
      if (res.ok) {
        const cards = await res.json();
        if (cards && cards.length > 0) {
          exportFlashcardsToAnkiCSV(cards, activeTopic.name);
          setShowExportDropdown(false);
        } else {
          setExportError('No flashcards found for this topic yet.');
          setTimeout(() => setExportError(null), 5000);
        }
      } else {
        setExportError('Failed to fetch flashcards for export.');
        setTimeout(() => setExportError(null), 5000);
      }
    } catch {
      setExportError('Export failed. Please try again.');
      setTimeout(() => setExportError(null), 5000);
    } finally {
      setExportingAnki(false);
    }
  };

  const handleGenerateDiagram = async () => {
    if (!note || !activeTopic) return;
    setGeneratingDiagram(true);
    try {
      if (/### Process Flow Visualizer/.test(note.content_md)) return;
      const diagramCode = await generateMermaidDiagram(note.content_md);
      const newContent = note.content_md + `\n\n### Process Flow Visualizer\n\n\`\`\`mermaid\n${diagramCode}\n\`\`\`\n`;
      const response = await fetch('/api/notes/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topicId: activeTopic.id,
          depth,
          content_md: newContent,
          confidence: note.confidence,
        }),
      });
      if (response.ok) {
        setNote(await response.json());
      } else {
        throw new Error(`Failed to save diagram (HTTP ${response.status})`);
      }
    } catch (err) {
      console.error('Failed to generate or save diagram:', err);
    } finally {
      setGeneratingDiagram(false);
    }
  };

  const renderNoteMarkdown = (markdown: string) => {
    const parts = markdown.split(/```mermaid([\s\S]*?)```/);
    if (parts.length === 1) {
      return <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>{markdown}</ReactMarkdown>;
    }
    return (
      <div className="space-y-6">
        {parts.map((part, index) => {
          if (index % 2 === 1) {
            return (
              <div key={index} className="my-6 space-y-2">
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-accent">
                  Process Flowchart
                </p>
                <Mermaid chart={part.trim()} />
              </div>
            );
          }
          return (
            <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]} key={index}>
              {part}
            </ReactMarkdown>
          );
        })}
      </div>
    );
  };

  const extractCitations = (md: string) => {
    const matches = md.match(/\(Source:\s*([^,]+),\s*p\.(\d+)\)/g);
    if (!matches) return [];
    return Array.from(new Set(matches)).map((m) => {
      const clean = m.replace(/^\(Source:\s*/, '').replace(/\)$/, '');
      const parts = clean.split(', p.');
      return { file: parts[0], page: parts[1] };
    });
  };

  const citations = note ? extractCitations(note.content_md) : [];

  return (
    <div id="notes-engine" className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Left Index Rail: Modules & Topics */}
      <div className="xl:col-span-3 space-y-4">
        <BlurFade delay={0.03}>
          <div className="folio-card rounded-2xl p-4 space-y-3">
            <span className="block px-1 font-mono text-[10px] uppercase tracking-[0.18em] text-ink-subtle">
              Modules
            </span>
            <div className="space-y-1 max-h-56 overflow-y-auto pr-1">
              {modules.map((mod) => {
                const active = activeModule?.id === mod.id;
                return (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => setActiveModule(mod)}
                    className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition-colors cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                      border: `1px solid ${active ? 'var(--accent-border)' : 'transparent'}`,
                      color: active ? 'var(--ink)' : 'var(--ink-muted)',
                    }}
                  >
                    <span className="truncate font-medium">
                      <span className="font-mono text-[10px] text-accent mr-1.5">M{mod.number}</span>
                      {mod.title}
                    </span>
                    <ChevronRight className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-accent' : 'text-ink-subtle'}`} />
                  </button>
                );
              })}
            </div>
          </div>
        </BlurFade>

        <BlurFade delay={0.07}>
          <div className="folio-card rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between px-1">
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-subtle">
                Topics
              </span>
              {!isOnline && (
                <span className="inline-flex items-center gap-1 font-mono text-[9px] uppercase text-warn">
                  <WifiOff className="h-3 w-3" /> Offline
                </span>
              )}
            </div>

            <div className="space-y-1 max-h-96 overflow-y-auto pr-1">
              {topics.length === 0 ? (
                <p className="px-2 py-4 text-xs italic text-ink-muted">
                  No topics indexed yet. Upload syllabus first.
                </p>
              ) : (
                topics.map((t) => {
                  const active = activeTopic?.id === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setActiveTopic(t)}
                      className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition-colors cursor-pointer"
                      style={{
                        backgroundColor: active ? 'var(--surface-hover)' : 'transparent',
                        border: `1px solid ${active ? 'var(--border-strong)' : 'transparent'}`,
                        color: active ? 'var(--ink)' : 'var(--ink-secondary)',
                      }}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <FileText className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-accent' : 'text-ink-subtle'}`} />
                        <span className="truncate">{t.name}</span>
                      </span>
                      {cachedTopicIds[t.id] && (
                        <span title="Cached offline" className="shrink-0">
                          <Database className="h-3 w-3 text-ok" />
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </BlurFade>
      </div>

      {/* Main Reading Room & Citations */}
      <div className="xl:col-span-9 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-4">
          {/* Depth Switcher & Toolbar */}
          {!isEditing && (
            <div className="folio-card rounded-2xl p-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="folio-inset relative inline-flex rounded-xl p-1">
                  {(['2mark', '6mark', '10mark'] as const).map((lvl) => {
                    const active = depth === lvl;
                    return (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setDepth(lvl)}
                        className="relative rounded-lg px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer"
                        style={{ color: active ? 'var(--accent-ink)' : 'var(--ink-muted)' }}
                      >
                        {active && (
                          <motion.span
                            layoutId="depth-pill"
                            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                            className="absolute inset-0 rounded-lg"
                            style={{ backgroundColor: 'var(--accent)' }}
                          />
                        )}
                        <span className="relative z-10">
                          {lvl === '2mark' ? '2-Mark' : lvl === '6mark' ? '6-Mark' : '10-Mark'}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {note && (
                  <button
                    type="button"
                    onClick={() => setSummarizeEnabled(!summarizeEnabled)}
                    className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer"
                    style={{
                      backgroundColor: summarizeEnabled ? 'var(--accent-soft)' : 'transparent',
                      border: `1px solid ${summarizeEnabled ? 'var(--accent-border)' : 'var(--border)'}`,
                      color: summarizeEnabled ? 'var(--accent)' : 'var(--ink-muted)',
                    }}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Takeaways
                  </button>
                )}
              </div>

              {note && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEditContent(note.content_md);
                      setIsEditing(true);
                    }}
                    className="folio-btn-ghost rounded-lg px-2.5 py-1.5 font-mono text-[10px] flex items-center gap-1.5 cursor-pointer"
                  >
                    <PenSquare className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={handleGenerateDiagram}
                    disabled={generatingDiagram || isOfflineLoaded}
                    className="folio-btn-ghost rounded-lg px-2.5 py-1.5 font-mono text-[10px] flex items-center gap-1.5 disabled:opacity-45 cursor-pointer"
                    title={isOfflineLoaded ? 'Unavailable offline' : 'Generate inline Mermaid flowchart'}
                  >
                    {generatingDiagram ? (
                      <RefreshCw className="h-3.5 w-3.5 animate-spin text-accent" />
                    ) : (
                      <GitFork className="h-3.5 w-3.5 text-accent" />
                    )}
                    {generatingDiagram ? 'Drawing…' : 'Diagram'}
                  </button>
                  <button
                    type="button"
                    onClick={copyToClipboard}
                    className="folio-btn-ghost rounded-lg px-2.5 py-1.5 font-mono text-[10px] flex items-center gap-1.5 cursor-pointer"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-ok" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setShowExportDropdown(!showExportDropdown)}
                      className="folio-btn-ghost rounded-lg px-2.5 py-1.5 font-mono text-[10px] flex items-center gap-1 cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Export
                      <ChevronDown className={`h-3 w-3 transition-transform ${showExportDropdown ? 'rotate-180' : ''}`} />
                    </button>

                    {showExportDropdown && (
                      <>
                        <div className="fixed inset-0 z-40" onClick={() => setShowExportDropdown(false)} />
                        <div
                          className="absolute right-0 mt-2 w-52 rounded-xl p-1.5 z-50 space-y-0.5"
                          style={{
                            backgroundColor: 'var(--surface-elevated)',
                            border: '1px solid var(--border-strong)',
                            boxShadow: 'var(--shadow-pop)',
                          }}
                        >
                          <button
                            type="button"
                            onClick={downloadMarkdown}
                            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-ink-secondary hover:text-ink hover:bg-[var(--surface-hover)] cursor-pointer"
                          >
                            <FileText className="h-3.5 w-3.5 text-accent" />
                            Markdown (.md)
                          </button>
                          <button
                            type="button"
                            onClick={downloadPDF}
                            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-ink-secondary hover:text-ink hover:bg-[var(--surface-hover)] cursor-pointer"
                          >
                            <FileText className="h-3.5 w-3.5 text-danger" />
                            Document (.pdf)
                          </button>
                          <button
                            type="button"
                            onClick={handleExportFlashcardsToAnki}
                            disabled={exportingAnki || isOfflineLoaded}
                            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-ink-secondary hover:text-ink hover:bg-[var(--surface-hover)] disabled:opacity-45 cursor-pointer"
                          >
                            {exportingAnki ? (
                              <RefreshCw className="h-3.5 w-3.5 animate-spin text-accent" />
                            ) : (
                              <FileSpreadsheet className="h-3.5 w-3.5 text-ok" />
                            )}
                            {isOfflineLoaded ? 'Anki (Offline)' : exportingAnki ? 'Preparing…' : 'Anki Deck (.csv)'}
                          </button>
                          {exportError && (
                            <p className="px-3 py-2 font-mono text-[10px] text-warn border-t border-border">
                              {exportError}
                            </p>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Reading Folio Card */}
          <div className="folio-card relative overflow-hidden rounded-2xl p-6 sm:p-8 min-h-[540px]">
            {generating && <BorderBeam size={200} duration={4} />}

            {/* Hairline reading progress */}
            {note && !generating && !isEditing && (
              <div className="sticky top-0 -mx-6 sm:-mx-8 -mt-6 sm:-mt-8 mb-6 h-[2px] bg-border overflow-hidden z-20">
                <div
                  className="h-full transition-all duration-150"
                  style={{ width: `${scrollProgress}%`, backgroundColor: 'var(--accent)' }}
                />
              </div>
            )}

            {/* Local Draft Recovery Banner */}
            {hasDraft && !isEditing && !generating && activeTopic && (
              <div
                className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl p-4"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  border: '1px solid var(--accent-border)',
                }}
              >
                <div className="space-y-0.5 text-xs">
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-accent">
                    Unsaved Draft Available
                  </p>
                  <p className="text-ink-secondary">
                    Resume your local edits for this topic and mark depth.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditContent(draftContent);
                      setIsEditing(true);
                    }}
                    className="folio-btn-accent rounded-lg px-3 py-1.5 font-mono text-[10px] font-medium cursor-pointer"
                  >
                    Resume
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      localStorage.removeItem(`tattva_draft_${activeTopic.id}_${depth}`);
                      setHasDraft(false);
                      setDraftContent('');
                    }}
                    className="folio-btn-ghost rounded-lg px-3 py-1.5 font-mono text-[10px] cursor-pointer"
                  >
                    Discard
                  </button>
                </div>
              </div>
            )}

            {isEditing && activeTopic ? (
              <div className="space-y-5">
                <div
                  className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4"
                  style={{ borderBottom: '1px solid var(--border)' }}
                >
                  <div>
                    <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-accent">
                      Drafting · {depth === '2mark' ? '2-Mark' : depth === '6mark' ? '6-Mark' : '10-Mark'}
                    </span>
                    <h2 className="font-serif text-2xl font-medium text-ink mt-0.5">{activeTopic.name}</h2>
                  </div>
                  <span className="font-mono text-[10px] text-ink-subtle tabular-nums">
                    Autosaved · {editContent.length} chars
                  </span>
                </div>

                <textarea
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  placeholder="Write grounded study notes in Markdown (supports LaTeX $...$ and ```mermaid blocks)…"
                  className="folio-input w-full min-h-[420px] rounded-xl p-5 font-mono text-xs leading-relaxed resize-y"
                />

                <div className="flex flex-wrap items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      localStorage.removeItem(`tattva_draft_${activeTopic.id}_${depth}`);
                      setHasDraft(false);
                      setDraftContent('');
                      setEditContent(note?.content_md || '');
                      setIsEditing(false);
                    }}
                    className="folio-btn-ghost rounded-xl px-4 py-2 font-mono text-xs flex items-center gap-1.5 cursor-pointer"
                    style={{ color: 'var(--danger)' }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Discard Draft
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveNote}
                    disabled={generating}
                    className="folio-btn-accent rounded-xl px-5 py-2 font-mono text-xs font-medium flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    {generating ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                    {generating ? 'Saving…' : 'Save Note'}
                  </button>
                </div>
              </div>
            ) : generating ? (
              <div className="space-y-6 py-4">
                <div className="space-y-2 pb-4" style={{ borderBottom: '1px solid var(--border)' }}>
                  <div className="h-3 w-28 rounded skeleton" />
                  <div className="h-7 w-2/3 rounded skeleton" />
                </div>
                {[100, 92, 86, 96, 70, 88].map((w, idx) => (
                  <div key={idx} className="h-4 rounded skeleton" style={{ width: `${w}%` }} />
                ))}
              </div>
            ) : activeTopic ? (
              note ? (
                <div ref={notesContentRef} className="space-y-7">
                  {isOfflineLoaded && (
                    <div
                      className="flex items-start gap-3 rounded-xl p-4 text-xs"
                      style={{ backgroundColor: 'var(--warn-soft)', color: 'var(--warn)' }}
                    >
                      <WifiOff className="h-4 w-4 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-mono text-[10px] uppercase tracking-[0.14em] font-medium">
                          Offline Cache Mode
                        </p>
                        <p className="mt-0.5 opacity-90">
                          Viewing locally cached notes. Reconnect for AI synthesis, diagrams, or Anki export.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Note Title & Verdict */}
                  <div
                    className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5"
                    style={{ borderBottom: '1px solid var(--border)' }}
                  >
                    <div className="space-y-1">
                      <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-accent">
                        {activeModule?.title}
                      </span>
                      <h2 className="font-serif text-3xl font-medium text-ink leading-tight">
                        {activeTopic.name}
                      </h2>
                    </div>

                    <span
                      className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[10px] uppercase tracking-wider shrink-0 self-start sm:self-auto"
                      style={{
                        backgroundColor:
                          note.confidence === 'grounded'
                            ? 'var(--ok-soft)'
                            : note.confidence === 'partial'
                            ? 'var(--info-soft)'
                            : 'var(--warn-soft)',
                        color:
                          note.confidence === 'grounded'
                            ? 'var(--ok)'
                            : note.confidence === 'partial'
                            ? 'var(--info)'
                            : 'var(--warn)',
                      }}
                    >
                      {note.confidence === 'grounded' ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : (
                        <AlertTriangle className="h-3 w-3" />
                      )}
                      {note.confidence}
                    </span>
                  </div>

                  {/* Tags Strip */}
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {note.tags && note.tags.length > 0 ? (
                          note.tags.map((tag, i) => (
                            <span
                              key={i}
                              className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10px] text-ink-secondary border border-border bg-surface-inset"
                            >
                              #{tag}
                              <button
                                type="button"
                                onClick={() => handleRemoveTag(tag)}
                                className="text-ink-subtle hover:text-danger cursor-pointer"
                                aria-label={`Remove tag ${tag}`}
                              >
                                <X className="h-2.5 w-2.5" />
                              </button>
                            </span>
                          ))
                        ) : (
                          <span className="font-mono text-[10px] italic text-ink-subtle">No tags yet</span>
                        )}
                      </div>

                      {isOnline && !isOfflineLoaded && (
                        <button
                          type="button"
                          onClick={handleSuggestTags}
                          disabled={tagSuggesting}
                          className="font-mono text-[10px] uppercase tracking-wider text-accent hover:underline flex items-center gap-1 disabled:opacity-50 cursor-pointer"
                        >
                          <Sparkles className={`h-3 w-3 ${tagSuggesting ? 'animate-spin' : ''}`} />
                          {tagSuggesting ? 'Tagging…' : 'Suggest Tags'}
                        </button>
                      )}
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (customTagInput.trim()) {
                          handleAddTag(customTagInput);
                          setCustomTagInput('');
                        }
                      }}
                      className="flex items-center gap-2 max-w-xs"
                    >
                      <input
                        type="text"
                        value={customTagInput}
                        onChange={(e) => setCustomTagInput(e.target.value)}
                        placeholder="Add tag…"
                        className="folio-input flex-1 rounded-lg px-2.5 py-1 text-[11px] font-mono"
                      />
                      <button
                        type="submit"
                        className="folio-btn-ghost rounded-lg px-2.5 py-1 font-mono text-[10px] cursor-pointer"
                      >
                        Add
                      </button>
                    </form>
                  </div>

                  {/* Guardrail Warning */}
                  {unsupportedSentences.length > 0 && (
                    <div
                      className="rounded-xl p-4 space-y-2"
                      style={{
                        backgroundColor: 'var(--warn-soft)',
                        border: '1px solid rgba(212,161,94,0.32)',
                      }}
                    >
                      <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-warn font-medium">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        {unsupportedSentences.length} Unverified Claims Flagged
                      </p>
                      <ul className="list-disc pl-5 text-xs text-ink-secondary space-y-1">
                        {unsupportedSentences.map((sent, i) => (
                          <li key={i}>{sent}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Key Takeaways Block */}
                  {summarizeEnabled && (
                    <div
                      className="rounded-xl p-5 space-y-3"
                      style={{
                        backgroundColor: 'var(--accent-soft)',
                        borderLeft: '2px solid var(--accent)',
                      }}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-accent flex items-center gap-1.5">
                          <Sparkles className="h-3.5 w-3.5" />
                          Key Takeaways
                        </span>
                        {summarizing && (
                          <span className="font-mono text-[10px] text-ink-muted flex items-center gap-1">
                            <RefreshCw className="h-3 w-3 animate-spin" /> Summarizing…
                          </span>
                        )}
                      </div>
                      {summarizing ? (
                        <div className="space-y-2">
                          <div className="h-3 w-5/6 rounded skeleton" />
                          <div className="h-3 w-3/4 rounded skeleton" />
                        </div>
                      ) : note.summary_md ? (
                        <div className="tattva-prose text-sm">
                          <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
                            {note.summary_md}
                          </ReactMarkdown>
                        </div>
                      ) : (
                        <p className="text-xs italic text-ink-muted">
                          {isOnline ? 'Toggle takeaways to summarize.' : 'Not cached offline.'}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Main Markdown Prose */}
                  <div className="tattva-prose">{renderNoteMarkdown(note.content_md)}</div>

                  {/* Flashcard Generation Footer */}
                  <div
                    className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    style={{ borderTop: '1px solid var(--border)' }}
                  >
                    <div>
                      <p className="text-xs font-medium text-ink">Turn note into spaced flashcards</p>
                      <p className="text-[11px] text-ink-muted mt-0.5">
                        Auto-schedules SM-2 recall prompts from verified content.
                      </p>
                      {autoFcError && <p className="font-mono text-[10px] text-danger mt-1">{autoFcError}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={handleAutoGenerateFlashcards}
                      disabled={autoFcStatus === 'generating' || isOfflineLoaded}
                      className="folio-btn-primary rounded-xl px-4 py-2.5 font-mono text-[11px] font-medium flex items-center gap-2 disabled:opacity-45 shrink-0 cursor-pointer"
                    >
                      <Brain className="h-3.5 w-3.5" />
                      {isOfflineLoaded
                        ? 'Offline'
                        : autoFcStatus === 'generating'
                        ? 'Generating…'
                        : autoFcStatus === 'success'
                        ? 'Deck Created'
                        : 'Create Flashcards'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center text-center py-28 space-y-5">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl folio-inset text-accent">
                    <BookOpen className="h-5 w-5" />
                  </div>
                  <div className="space-y-1.5 max-w-sm">
                    <h3 className="font-serif text-2xl font-medium text-ink">
                      No {depth === '2mark' ? '2-Mark' : depth === '6mark' ? '6-Mark' : '10-Mark'} note yet
                    </h3>
                    <p className="text-xs text-ink-muted leading-relaxed">
                      Synthesize a citation-grounded note from your indexed chunks, or author a custom draft.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={handleGenerateNotes}
                      disabled={generating || !isOnline}
                      className="folio-btn-accent rounded-xl px-5 py-2.5 font-mono text-xs font-medium flex items-center gap-2 disabled:opacity-45 cursor-pointer"
                    >
                      {!isOnline ? <WifiOff className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                      {!isOnline ? 'Offline' : 'Assemble Grounded Note'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditContent('');
                        setIsEditing(true);
                      }}
                      className="folio-btn-ghost rounded-xl px-5 py-2.5 font-mono text-xs flex items-center gap-2 cursor-pointer"
                    >
                      <PenSquare className="h-3.5 w-3.5" />
                      Write Custom Note
                    </button>
                  </div>
                </div>
              )
            ) : (
              <div className="flex items-center justify-center py-28 font-mono text-xs text-ink-muted">
                Select a module and topic to begin reading.
              </div>
            )}
          </div>
        </div>

        {/* Right Citations Rail */}
        <div className="lg:col-span-4 space-y-4">
          <BlurFade delay={0.1}>
            <div className="folio-card rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between pb-3" style={{ borderBottom: '1px solid var(--border)' }}>
                <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-subtle">
                  Verified Sources
                </span>
                <span className="font-mono text-[10px] text-ink-muted tabular-nums">{citations.length}</span>
              </div>

              {citations.length === 0 ? (
                <p className="text-xs italic text-ink-muted leading-relaxed">
                  Citations appear automatically once factual claims match indexed documents.
                </p>
              ) : (
                <div className="space-y-2">
                  {citations.map((cite, i) => (
                    <div key={i} className="folio-inset rounded-xl p-3 space-y-1">
                      <p className="text-xs font-medium text-ink truncate" title={cite.file}>
                        {cite.file}
                      </p>
                      <div className="flex items-center justify-between font-mono text-[10px]">
                        <span className="text-ink-subtle">Textbook ref</span>
                        <span className="text-accent">p. {cite.page}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </BlurFade>

          <BlurFade delay={0.14}>
            <div className="folio-card rounded-2xl p-5 space-y-3">
              <span className="block font-mono text-[10px] uppercase tracking-[0.18em] text-ink-subtle">
                Marking Calibration
              </span>
              <div className="space-y-2 text-[11px] text-ink-muted leading-relaxed">
                <p>
                  <strong className="font-mono text-[10px] uppercase text-ink">2-Mark ·</strong>{' '}
                  Crisp definition and formula in 2–4 lines.
                </p>
                <p>
                  <strong className="font-mono text-[10px] uppercase text-ink">6-Mark ·</strong>{' '}
                  Definition, structured explanation, and worked example.
                </p>
                <p>
                  <strong className="font-mono text-[10px] uppercase text-ink">10-Mark ·</strong>{' '}
                  Full essay, trade-offs, derivations, and flowchart.
                </p>
              </div>
            </div>
          </BlurFade>
        </div>
      </div>
    </div>
  );
}
