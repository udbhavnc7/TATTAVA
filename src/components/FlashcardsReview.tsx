import React, { useState, useEffect, useRef } from 'react';
import {
  Brain, CheckCircle2, RefreshCw, FileSpreadsheet, RotateCw, Sparkles, Plus, X,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Subject, Flashcard, Topic } from '../types';
import { exportFlashcardsToAnkiCSV } from '../utils/exportManager';
import BlurFade from './ui/BlurFade';

interface FlashcardsReviewProps {
  subjects: Subject[];
  selectedSubject: Subject | null;
}

const RATINGS = [
  { val: 1, label: 'Forgot', color: 'var(--danger)', soft: 'var(--danger-soft)' },
  { val: 2, label: 'Hard', color: 'var(--warn)', soft: 'var(--warn-soft)' },
  { val: 3, label: 'Effort', color: 'var(--accent)', soft: 'var(--accent-soft)' },
  { val: 4, label: 'Good', color: 'var(--info)', soft: 'var(--info-soft)' },
  { val: 5, label: 'Perfect', color: 'var(--ok)', soft: 'var(--ok-soft)' },
];

export default function FlashcardsReview({ selectedSubject }: FlashcardsReviewProps) {
  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [activeTopicId, setActiveTopicId] = useState<string>('all');
  const [loading, setLoading] = useState(false);

  const [reviewQueue, setReviewQueue] = useState<Flashcard[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [reviewedCount, setReviewedCount] = useState(0);

  const [ratingStatus, setRatingStatus] = useState<'idle' | 'saving' | 'error'>('idle');
  const deckRequest = useRef<AbortController | null>(null);
  const ratingPending = useRef(false);
  const advanceTimer = useRef<number | undefined>(undefined);

  const [showSummary, setShowSummary] = useState(false);
  const [showCreator, setShowCreator] = useState(false);

  const [newQuestion, setNewQuestion] = useState('');
  const [newAnswer, setNewAnswer] = useState('');
  const [addingCard, setAddingCard] = useState(false);

  const [generatingAI, setGeneratingAI] = useState(false);
  const [aiSuccessMessage, setAiSuccessMessage] = useState<string | null>(null);
  const [aiErrorMessage, setAiErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    deckRequest.current = controller;
    ratingPending.current = false;
    setRatingStatus('idle');
    setFlashcards([]);
    setReviewQueue([]);
    setShowSummary(false);
    setReviewedCount(0);
    if (selectedSubject) {
      fetchFlashcards(controller.signal);
      fetchTopics(controller.signal);
    } else {
      setLoading(false);
    }
    return () => {
      controller.abort();
      window.clearTimeout(advanceTimer.current);
    };
  }, [selectedSubject?.id, activeTopicId]);

  const fetchFlashcards = async (signal = deckRequest.current?.signal) => {
    if (!selectedSubject || !signal || signal.aborted) return;
    setLoading(true);
    try {
      const topicParam = activeTopicId !== 'all' ? `&topicId=${activeTopicId}` : '';
      const res = await fetch(`/api/flashcards?subjectId=${selectedSubject.id}${topicParam}`, { signal });
      const data: Flashcard[] = await res.json();
      if (signal.aborted) return;
      setFlashcards(data);
      const now = new Date();
      setReviewQueue(data.filter((fc) => new Date(fc.next_review_at) <= now || fc.repetitions === 0));
      setCurrentIndex(0);
      setReviewedCount(0);
      setIsFlipped(false);
      setShowSummary(false);
    } catch (e) {
      if (!signal.aborted) console.error(e);
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  };

  const fetchTopics = async (signal: AbortSignal) => {
    if (!selectedSubject) return;
    try {
      const modules = await fetch(`/api/modules?subjectId=${selectedSubject.id}`, { signal }).then((r) => r.json());
      const topicArrays = await Promise.all(
        modules.map((m: any) => fetch(`/api/topics?moduleId=${m.id}`, { signal }).then((r) => r.json()))
      );
      if (!signal.aborted) setTopics(topicArrays.flat());
    } catch (e) {
      if (signal.aborted) return;
      console.error(e);
      setTopics([]);
    }
  };

  const handleAddCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (activeTopicId === 'all' || !newQuestion || !newAnswer) return;
    const signal = deckRequest.current?.signal;
    setAddingCard(true);
    try {
      const res = await fetch('/api/flashcards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic_id: activeTopicId, question: newQuestion, answer: newAnswer }),
      });
      if (res.ok) {
        setNewQuestion('');
        setNewAnswer('');
        setShowCreator(false);
        fetchFlashcards(signal);
      }
    } catch (e) { console.error(e); } finally { setAddingCard(false); }
  };

  const handleAIGenerateCards = async () => {
    if (activeTopicId === 'all') return;
    const signal = deckRequest.current?.signal;
    setGeneratingAI(true);
    setAiSuccessMessage(null);
    setAiErrorMessage(null);
    try {
      const resNotes = await fetch(`/api/notes?topicId=${activeTopicId}`);
      if (!resNotes.ok) throw new Error('Failed to load notes.');
      const notesList = await resNotes.json();
      if (!notesList?.length) {
        setAiErrorMessage('No study notes exist for this topic yet.');
        return;
      }
      const noteToUse = ['10mark', '6mark', '2mark'].map((d) => notesList.find((n: any) => n.depth === d)).find(Boolean) || notesList[0];
      const resGen = await fetch('/api/flashcards/auto-generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topicId: activeTopicId, noteText: noteToUse.content_md }),
      });
      if (!resGen.ok) throw new Error((await resGen.json()).error || 'Generation failed.');
      const genData = await resGen.json();
      setAiSuccessMessage(genData.message || 'Generated flashcards.');
      fetchFlashcards(signal);
    } catch (err: any) {
      setAiErrorMessage(err.message || 'Flashcard generation failed.');
    } finally { setGeneratingAI(false); }
  };

  const handleRateCard = async (rating: number) => {
    const currentCard = reviewQueue[currentIndex];
    const signal = deckRequest.current?.signal;
    if (!currentCard || !signal || signal.aborted || ratingPending.current) return;
    ratingPending.current = true;
    setRatingStatus('saving');
    try {
      const res = await fetch('/api/flashcards/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: currentCard.id, rating }),
        signal,
      });
      if (signal.aborted) return;
      if (!res.ok) throw new Error('Save failed');
      setIsFlipped(false);
      advanceTimer.current = window.setTimeout(() => {
        setReviewedCount((prev) => prev + 1);
        if (currentIndex + 1 < reviewQueue.length) setCurrentIndex(currentIndex + 1);
        else setShowSummary(true);
        ratingPending.current = false;
        setRatingStatus('idle');
      }, 160);
    } catch {
      if (signal.aborted) return;
      ratingPending.current = false;
      setRatingStatus('error');
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (loading || showSummary || reviewQueue.length === 0) return;
      if (e.code === 'Space' && !ratingPending.current) {
        e.preventDefault();
        setIsFlipped((prev) => !prev);
      } else if (isFlipped && ['1', '2', '3', '4', '5'].includes(e.key) && !ratingPending.current) {
        handleRateCard(Number(e.key));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [loading, showSummary, reviewQueue.length, isFlipped, currentIndex]);

  const getTopicName = (id: string) => topics.find((t) => t.id === id)?.name || 'Engineering Core';
  const progressPct = reviewQueue.length > 0 ? Math.round(((showSummary ? reviewQueue.length : currentIndex) / reviewQueue.length) * 100) : 0;

  return (
    <div id="flashcards-review" className="mx-auto max-w-[780px] space-y-6">
      {/* ─── FLOATING TOP DECK STRIP (ZEN FULL-STAGE LAYOUT!) ─── */}
      <BlurFade delay={0.02}>
        <div className="folio-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-wrap">
            <select
              aria-label="Select deck topic"
              value={activeTopicId}
              onChange={(e) => { setActiveTopicId(e.target.value); setShowCreator(false); }}
              className="folio-input tattava-select rounded-xl py-2 pl-3 text-sm font-medium cursor-pointer max-w-[260px]"
            >
              <option value="all">All Topics (Combined)</option>
              {topics.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>

            <span className="font-mono text-xs text-ink-muted tabular-nums">
              <strong className="text-accent">{reviewQueue.length}</strong> due · {flashcards.length} total
            </span>
          </div>

          <div className="flex items-center gap-2">
            {activeTopicId !== 'all' && (
              <>
                <button
                  type="button"
                  onClick={handleAIGenerateCards}
                  disabled={generatingAI}
                  className="folio-btn-accent rounded-xl px-3.5 py-2 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-45 cursor-pointer"
                >
                  <Sparkles className={`h-3.5 w-3.5 ${generatingAI ? 'animate-spin' : ''}`} />
                  {generatingAI ? 'Generating…' : 'AI Deck'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowCreator((v) => !v)}
                  className="folio-btn-ghost rounded-xl px-3 py-2 text-xs font-medium flex items-center gap-1 cursor-pointer"
                >
                  {showCreator ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                  {showCreator ? 'Close' : 'Add'}
                </button>
              </>
            )}
            {flashcards.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  exportFlashcardsToAnkiCSV(
                    flashcards,
                    activeTopicId === 'all' ? selectedSubject?.name || 'Combined' : getTopicName(activeTopicId)
                  )
                }
                className="folio-btn-ghost rounded-xl p-2 cursor-pointer"
                title="Export Anki CSV"
                aria-label="Export Anki CSV"
              >
                <FileSpreadsheet className="h-4 w-4 text-accent" />
              </button>
            )}
          </div>
        </div>
      </BlurFade>

      {aiSuccessMessage && (
        <p className="rounded-xl px-4 py-2.5 text-xs font-medium text-center" style={{ backgroundColor: 'var(--ok-soft)', color: 'var(--ok)' }}>
          {aiSuccessMessage}
        </p>
      )}
      {aiErrorMessage && (
        <p className="rounded-xl px-4 py-2.5 text-xs font-medium text-center" style={{ backgroundColor: 'var(--warn-soft)', color: 'var(--warn)' }}>
          {aiErrorMessage}
        </p>
      )}

      {/* Expandable Card Creator */}
      <AnimatePresence initial={false}>
        {showCreator && activeTopicId !== 'all' && (
          <motion.form
            onSubmit={handleAddCard}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="overflow-hidden"
          >
            <div className="folio-card rounded-2xl p-6 space-y-4">
              <h3 className="font-serif text-xl font-medium text-ink">Create Custom Card</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <textarea placeholder="Question prompt…" value={newQuestion} onChange={(e) => setNewQuestion(e.target.value)} rows={3} className="folio-input rounded-xl p-3 text-sm" required />
                <textarea placeholder="Verified answer…" value={newAnswer} onChange={(e) => setNewAnswer(e.target.value)} rows={3} className="folio-input rounded-xl p-3 text-sm" required />
              </div>
              <div className="flex justify-end">
                <button type="submit" disabled={addingCard} className="folio-btn-primary rounded-xl px-5 py-2 text-sm font-medium cursor-pointer">
                  {addingCard ? 'Saving…' : 'Save Card'}
                </button>
              </div>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Progress Hairline */}
      {reviewQueue.length > 0 && (
        <div className="h-1 w-full rounded-full bg-border overflow-hidden">
          <div className="h-full rounded-full transition-all duration-500" style={{ width: `${progressPct}%`, backgroundColor: 'var(--accent)' }} />
        </div>
      )}

      {/* ─── CENTERED ZEN CARD STAGE ─── */}
      <BlurFade delay={0.06}>
        {loading ? (
          <div className="folio-card rounded-3xl h-80 flex flex-col items-center justify-center gap-3">
            <RefreshCw className="h-6 w-6 text-accent animate-spin" />
            <p className="text-sm text-ink-muted">Loading deck…</p>
          </div>
        ) : showSummary ? (
          <div className="folio-card rounded-3xl py-20 px-8 text-center space-y-5">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl" style={{ backgroundColor: 'var(--ok-soft)', color: 'var(--ok)' }}>
              <CheckCircle2 className="h-7 w-7" />
            </span>
            <h2 className="font-serif text-3xl font-medium text-ink">All Caught Up</h2>
            <p className="text-sm text-ink-muted max-w-sm mx-auto">
              Reviewed {reviewedCount} {reviewedCount === 1 ? 'card' : 'cards'}. Next intervals are scheduled automatically via SuperMemo-2.
            </p>
            <button type="button" onClick={() => fetchFlashcards()} className="folio-btn-ghost rounded-xl px-5 py-2.5 text-sm cursor-pointer">
              Practice Again
            </button>
          </div>
        ) : reviewQueue.length === 0 ? (
          <div className="folio-card rounded-3xl py-20 px-8 text-center space-y-4">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-soft text-accent border border-accent-border">
              <Brain className="h-6 w-6" />
            </span>
            <h2 className="font-serif text-3xl font-medium text-ink">Decks Are Clear</h2>
            <p className="text-sm text-ink-muted max-w-sm mx-auto">
              Pick a specific topic above to generate AI flashcards from your notes or create custom cards.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            <button
              type="button"
              onClick={() => { if (!ratingPending.current) setIsFlipped(!isFlipped); }}
              aria-label={isFlipped ? 'Flip to question' : 'Flip to answer'}
              className="w-full h-80 sm:h-96 text-left cursor-pointer select-none [perspective:1400px] focus:outline-none"
            >
              <div className={`relative h-full w-full transition-transform duration-500 [transform-style:preserve-3d] ${isFlipped ? '[transform:rotateY(180deg)]' : ''}`}>
                <div className="folio-card absolute inset-0 rounded-3xl p-8 sm:p-10 flex flex-col justify-between [backface-visibility:hidden]" style={{ backgroundColor: 'var(--surface-elevated)' }}>
                  <div className="flex items-center justify-between font-mono text-xs text-accent">
                    <span>QUESTION · {currentIndex + 1}/{reviewQueue.length}</span>
                    <RotateCw className="h-4 w-4 text-ink-subtle" />
                  </div>
                  <p className="font-serif text-2xl sm:text-3xl leading-snug text-ink my-auto">
                    {reviewQueue[currentIndex].question}
                  </p>
                  <div className="flex items-center justify-between pt-4 text-xs text-ink-muted" style={{ borderTop: '1px solid var(--border)' }}>
                    <span className="truncate pr-3">{getTopicName(reviewQueue[currentIndex].topic_id)}</span>
                    <span className="font-mono text-[11px] shrink-0">Tap or Space</span>
                  </div>
                </div>

                <div className="folio-card absolute inset-0 rounded-3xl p-8 sm:p-10 flex flex-col justify-between [backface-visibility:hidden] [transform:rotateY(180deg)]" style={{ backgroundColor: 'var(--surface-inset)', borderColor: 'var(--accent-border)' }}>
                  <div className="flex items-center justify-between font-mono text-xs text-ok">
                    <span>ANSWER</span>
                    <RotateCw className="h-4 w-4 text-ink-subtle" />
                  </div>
                  <p className="text-base text-ink leading-relaxed my-auto max-h-52 overflow-y-auto pr-1">
                    {reviewQueue[currentIndex].answer}
                  </p>
                  <div className="flex items-center justify-between pt-4 text-xs text-ink-muted" style={{ borderTop: '1px solid var(--border)' }}>
                    <span>Press 1–5 to rate recall</span>
                    <span>Tap to flip back</span>
                  </div>
                </div>
              </div>
            </button>

            <div className="space-y-3">
              {ratingStatus === 'saving' && <p role="status" className="text-center text-xs text-ink-muted">Saving rating…</p>}
              {ratingStatus === 'error' && <p role="alert" className="text-center text-xs text-warn">Could not save this rating. Try again.</p>}

              {isFlipped ? (
                <div className="grid grid-cols-5 gap-2.5">
                  {RATINGS.map((r) => (
                    <button
                      key={r.val}
                      type="button"
                      disabled={ratingStatus === 'saving'}
                      onClick={() => handleRateCard(r.val)}
                      className="rounded-2xl py-3.5 px-2 flex flex-col items-center gap-1 transition-transform active:scale-95 disabled:opacity-45 cursor-pointer"
                      style={{ backgroundColor: r.soft, color: r.color, border: '1px solid var(--border)' }}
                    >
                      <span className="font-serif text-2xl leading-none">{r.val}</span>
                      <span className="font-mono text-[10px] uppercase tracking-wider">{r.label}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <button
                  type="button"
                  disabled={ratingStatus === 'saving'}
                  onClick={() => setIsFlipped(true)}
                  className="folio-btn-primary w-full rounded-2xl py-3.5 text-sm font-medium cursor-pointer"
                >
                  Show Answer
                </button>
              )}
            </div>
          </div>
        )}
      </BlurFade>
    </div>
  );
}
