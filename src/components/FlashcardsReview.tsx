import React, { useState, useEffect, useRef } from 'react';
import {
  Brain, CheckCircle2, RefreshCw, FileSpreadsheet, RotateCw, Sparkles,
} from 'lucide-react';
import { Subject, Flashcard, Topic } from '../types';
import { exportFlashcardsToAnkiCSV } from '../utils/exportManager';
import TiltCard from './TiltCard';
import BlurFade from './ui/BlurFade';
import NumberTicker from './ui/NumberTicker';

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

  // Active Review States
  const [reviewQueue, setReviewQueue] = useState<Flashcard[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [reviewedCount, setReviewedCount] = useState(0);

  const [ratingStatus, setRatingStatus] = useState<'idle' | 'saving' | 'error'>('idle');
  const deckRequest = useRef<AbortController | null>(null);
  const ratingPending = useRef(false);
  const advanceTimer = useRef<number | undefined>(undefined);

  const [showSummary, setShowSummary] = useState(false);

  // Form
  const [newQuestion, setNewQuestion] = useState('');
  const [newAnswer, setNewAnswer] = useState('');
  const [addingCard, setAddingCard] = useState(false);

  // AI Auto-Generation States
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
      const due = data.filter((fc) => new Date(fc.next_review_at) <= now || fc.repetitions === 0);
      setReviewQueue(due);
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
      const modRes = await fetch(`/api/modules?subjectId=${selectedSubject.id}`, { signal });
      const modules = await modRes.json();
      const topicPromises = modules.map((m: any) =>
        fetch(`/api/topics?moduleId=${m.id}`, { signal }).then((r) => r.json())
      );
      const topicArrays = await Promise.all(topicPromises);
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
        body: JSON.stringify({
          topic_id: activeTopicId,
          question: newQuestion,
          answer: newAnswer,
        }),
      });
      if (res.ok) {
        setNewQuestion('');
        setNewAnswer('');
        fetchFlashcards(signal);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setAddingCard(false);
    }
  };

  const handleAIGenerateCards = async () => {
    if (activeTopicId === 'all') return;
    const signal = deckRequest.current?.signal;
    setGeneratingAI(true);
    setAiSuccessMessage(null);
    setAiErrorMessage(null);
    try {
      const resNotes = await fetch(`/api/notes?topicId=${activeTopicId}`);
      if (!resNotes.ok) {
        throw new Error('Failed to search study notes for this topic.');
      }
      const notesList = await resNotes.json();
      if (!notesList || notesList.length === 0) {
        setAiErrorMessage('No study notes exist for this topic yet. Generate notes in Grounded Notes first.');
        return;
      }
      const DEPTH_PRIORITY = ['10mark', '6mark', '2mark'];
      const noteToUse =
        DEPTH_PRIORITY.map((d) => notesList.find((n: any) => n.depth === d)).find(Boolean) || notesList[0];
      if (!noteToUse || !noteToUse.content_md) {
        setAiErrorMessage('Note content is empty. Please regenerate notes.');
        return;
      }

      const resGen = await fetch('/api/flashcards/auto-generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topicId: activeTopicId,
          noteText: noteToUse.content_md,
        }),
      });

      if (!resGen.ok) {
        const errorData = await resGen.json();
        throw new Error(errorData.error || 'Failed to auto-generate flashcards.');
      }

      const genData = await resGen.json();
      setAiSuccessMessage(genData.message || 'Generated flashcards successfully.');
      fetchFlashcards(signal);
    } catch (err: any) {
      console.error(err);
      setAiErrorMessage(err.message || 'Flashcard generation failed.');
    } finally {
      setGeneratingAI(false);
    }
  };

  const handleRateCard = async (rating: number) => {
    const currentCard = reviewQueue[currentIndex];
    const signal = deckRequest.current?.signal;
    if (!currentCard || !signal || signal.aborted || ratingPending.current) return;
    // Lock synchronously before issuing the POST to guard against rapid repeat ratings.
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
      if (!res.ok) throw new Error('Rating was not saved');

      setIsFlipped(false);
      advanceTimer.current = window.setTimeout(() => {
        setReviewedCount((prev) => prev + 1);
        if (currentIndex + 1 < reviewQueue.length) {
          setCurrentIndex(currentIndex + 1);
        } else {
          setShowSummary(true);
        }
        ratingPending.current = false;
        setRatingStatus('idle');
      }, 160);
    } catch {
      if (signal.aborted) return;
      ratingPending.current = false;
      setRatingStatus('error');
    }
  };

  // Tactile keyboard shortcuts: Space to flip, 1-5 to rate once flipped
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

  const getTopicName = (topicId: string) => {
    const t = topics.find((topic) => topic.id === topicId);
    return t ? t.name : 'Engineering Core';
  };

  return (
    <div id="flashcards-review" className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Left Deck Rail */}
      <div className="xl:col-span-4 space-y-6">
        <BlurFade delay={0.03}>
          <div className="folio-card rounded-2xl p-6 space-y-4">
            <div>
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-subtle">
                Deck Scope
              </span>
              <h3 className="font-serif text-xl font-medium text-ink mt-0.5">Select Deck Topic</h3>
            </div>

            <select
              aria-label="Select deck topic"
              value={activeTopicId}
              onChange={(e) => setActiveTopicId(e.target.value)}
              className="folio-input tattava-select w-full rounded-xl py-2.5 pl-3 font-mono text-xs cursor-pointer"
            >
              <option value="all">All Topics (Combined Decks)</option>
              {topics.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <div className="folio-inset rounded-xl p-3.5 text-center">
                <span className="block font-display text-3xl text-ink leading-none">
                  <NumberTicker value={flashcards.length} />
                </span>
                <span className="mt-1 block font-mono text-[9px] uppercase tracking-[0.14em] text-ink-muted">
                  Total Cards
                </span>
              </div>
              <div className="folio-inset rounded-xl p-3.5 text-center">
                <span className="block font-display text-3xl text-accent leading-none">
                  <NumberTicker value={reviewQueue.length} />
                </span>
                <span className="mt-1 block font-mono text-[9px] uppercase tracking-[0.14em] text-ink-muted">
                  Due Today
                </span>
              </div>
            </div>

            {flashcards.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  const deckName =
                    activeTopicId === 'all'
                      ? selectedSubject?.name || 'Subject_Combined'
                      : getTopicName(activeTopicId);
                  exportFlashcardsToAnkiCSV(flashcards, deckName);
                }}
                className="folio-btn-ghost w-full rounded-xl py-2.5 px-3 font-mono text-[11px] flex items-center justify-center gap-2 cursor-pointer"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-accent" />
                Export Deck (Anki CSV)
              </button>
            )}
          </div>
        </BlurFade>

        {activeTopicId !== 'all' && (
          <BlurFade delay={0.07}>
            <div className="folio-card rounded-2xl p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-accent" />
                <h3 className="font-serif text-lg font-medium text-ink">AI Auto-Generate</h3>
              </div>
              <p className="text-xs text-ink-muted leading-relaxed">
                Synthesize spaced-repetition cards straight from your grounded notes for this topic.
              </p>
              <button
                type="button"
                onClick={handleAIGenerateCards}
                disabled={generatingAI}
                className="folio-btn-accent w-full rounded-xl py-2.5 font-mono text-xs font-medium flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${generatingAI ? 'animate-spin' : ''}`} />
                {generatingAI ? 'Analyzing Notes…' : 'Generate From Notes'}
              </button>
              {aiSuccessMessage && (
                <p
                  className="rounded-xl p-2.5 font-mono text-[10px]"
                  style={{ backgroundColor: 'var(--ok-soft)', color: 'var(--ok)' }}
                >
                  {aiSuccessMessage}
                </p>
              )}
              {aiErrorMessage && (
                <p
                  className="rounded-xl p-2.5 font-mono text-[10px]"
                  style={{ backgroundColor: 'var(--warn-soft)', color: 'var(--warn)' }}
                >
                  {aiErrorMessage}
                </p>
              )}
            </div>
          </BlurFade>
        )}

        {activeTopicId !== 'all' && (
          <BlurFade delay={0.11}>
            <div className="folio-card rounded-2xl p-6 space-y-4">
              <h3 className="font-serif text-lg font-medium text-ink pb-2" style={{ borderBottom: '1px solid var(--border)' }}>
                Create Custom Card
              </h3>
              <form onSubmit={handleAddCard} className="space-y-3.5">
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted mb-1">
                    Front (Prompt)
                  </label>
                  <textarea
                    placeholder="What is the sliding window utilization formula?"
                    value={newQuestion}
                    onChange={(e) => setNewQuestion(e.target.value)}
                    rows={2}
                    className="folio-input w-full rounded-xl p-2.5 text-xs resize-none"
                    required
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted mb-1">
                    Back (Answer)
                  </label>
                  <textarea
                    placeholder="U = N(1 - p) / (N(1 - p) + 2a)"
                    value={newAnswer}
                    onChange={(e) => setNewAnswer(e.target.value)}
                    rows={3}
                    className="folio-input w-full rounded-xl p-2.5 text-xs resize-none"
                    required
                  />
                </div>
                <button
                  type="submit"
                  disabled={addingCard}
                  className="folio-btn-primary w-full rounded-xl py-2.5 font-mono text-xs font-medium disabled:opacity-50 cursor-pointer"
                >
                  {addingCard ? 'Creating…' : '+ Create Flashcard'}
                </button>
              </form>
            </div>
          </BlurFade>
        )}
      </div>

      {/* Right Recall Stage */}
      <div className="xl:col-span-8">
        <BlurFade delay={0.06}>
          <TiltCard className="folio-card rounded-2xl p-6 sm:p-8 min-h-[520px] flex flex-col justify-between" intensity={2.5}>
            {/* Header Strip */}
            <div
              className="flex items-center justify-between pb-4 font-mono text-[10px] uppercase tracking-[0.16em] text-ink-muted"
              style={{ borderBottom: '1px solid var(--border)' }}
            >
              <span>SM-2 Active Recall</span>
              <span className="tabular-nums">
                {reviewQueue.length > 0 && !showSummary
                  ? `Card ${currentIndex + 1} / ${reviewQueue.length}`
                  : '0 / 0'}
              </span>
            </div>

            {loading ? (
              <div className="flex flex-1 flex-col items-center justify-center py-20 gap-3">
                <RefreshCw className="h-5 w-5 text-accent animate-spin" />
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-muted">
                  Calibrating intervals…
                </p>
              </div>
            ) : showSummary ? (
              <div className="flex flex-1 flex-col items-center justify-center text-center py-16 space-y-5">
                <div
                  className="flex h-14 w-14 items-center justify-center rounded-2xl"
                  style={{
                    backgroundColor: 'var(--ok-soft)',
                    border: '1px solid rgba(110, 168, 138, 0.35)',
                    color: 'var(--ok)',
                  }}
                >
                  <CheckCircle2 className="h-7 w-7" />
                </div>
                <div className="space-y-1.5 max-w-sm">
                  <h3 className="font-serif text-2xl font-medium text-ink">Session Complete</h3>
                  <p className="text-xs text-ink-muted leading-relaxed">
                    You reviewed {reviewedCount} {reviewedCount === 1 ? 'card' : 'cards'}. Next intervals are scheduled automatically via SuperMemo-2.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => fetchFlashcards()}
                  className="folio-btn-ghost rounded-xl px-5 py-2.5 font-mono text-xs cursor-pointer"
                >
                  Review Deck Again
                </button>
              </div>
            ) : reviewQueue.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center text-center py-16 space-y-4">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl folio-inset text-accent">
                  <Brain className="h-6 w-6" />
                </div>
                <div className="space-y-1.5 max-w-xs">
                  <h3 className="font-serif text-2xl font-medium text-ink">Decks Are Clear</h3>
                  <p className="text-xs text-ink-muted leading-relaxed">
                    No flashcards are due right now. Select a topic on the left to generate or author new cards.
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center py-8 gap-7">
                {/* Tactile 3D Flipping Index Card */}
                <button
                  type="button"
                  onClick={() => {
                    if (!ratingPending.current) setIsFlipped(!isFlipped);
                  }}
                  aria-label={isFlipped ? 'Flip to question' : 'Flip to answer'}
                  className="w-full max-w-xl h-64 sm:h-72 text-left cursor-pointer select-none [perspective:1200px] focus:outline-none"
                >
                  <div
                    className={`relative h-full w-full transition-transform duration-500 [transform-style:preserve-3d] ${
                      isFlipped ? '[transform:rotateY(180deg)]' : ''
                    }`}
                  >
                    {/* FRONT */}
                    <div
                      className="absolute inset-0 rounded-2xl p-7 flex flex-col justify-between [backface-visibility:hidden]"
                      style={{
                        backgroundColor: 'var(--surface-elevated)',
                        border: '1px solid var(--border-strong)',
                        boxShadow: 'var(--shadow-card)',
                      }}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-accent">
                          Question
                        </span>
                        <RotateCw className="h-3.5 w-3.5 text-ink-subtle" />
                      </div>
                      <p className="font-serif text-2xl leading-snug text-ink my-auto">
                        {reviewQueue[currentIndex].question}
                      </p>
                      <div
                        className="flex items-center justify-between pt-3 font-mono text-[10px] text-ink-subtle"
                        style={{ borderTop: '1px solid var(--border)' }}
                      >
                        <span className="truncate pr-3">{getTopicName(reviewQueue[currentIndex].topic_id)}</span>
                        <span className="shrink-0">Space to flip</span>
                      </div>
                    </div>

                    {/* BACK */}
                    <div
                      className="absolute inset-0 rounded-2xl p-7 flex flex-col justify-between [backface-visibility:hidden] [transform:rotateY(180deg)]"
                      style={{
                        backgroundColor: 'var(--surface-inset)',
                        border: '1px solid var(--accent-border)',
                        boxShadow: 'var(--shadow-card)',
                      }}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-ok">
                          Verified Answer
                        </span>
                        <RotateCw className="h-3.5 w-3.5 text-ink-subtle" />
                      </div>
                      <p className="text-sm text-ink leading-relaxed my-auto max-h-40 overflow-y-auto pr-1">
                        {reviewQueue[currentIndex].answer}
                      </p>
                      <div
                        className="flex items-center justify-between pt-3 font-mono text-[10px] text-ink-subtle"
                        style={{ borderTop: '1px solid var(--border)' }}
                      >
                        <span>Rate recall 1–5</span>
                        <span>Click to return</span>
                      </div>
                    </div>
                  </div>
                </button>

                {/* Status Messages & Rating Bar */}
                <div className="w-full max-w-xl space-y-3">
                  {ratingStatus === 'saving' && (
                    <p role="status" className="text-center font-mono text-[11px] text-ink-muted">
                      Saving rating…
                    </p>
                  )}
                  {ratingStatus === 'error' && (
                    <p role="alert" className="text-center font-mono text-[11px] text-warn">
                      Could not save this rating. Try again.
                    </p>
                  )}

                  {isFlipped ? (
                    <div className="space-y-2.5">
                      <p className="text-center font-mono text-[10px] uppercase tracking-[0.14em] text-ink-subtle">
                        How well did you recall?
                      </p>
                      <div className="grid grid-cols-5 gap-2">
                        {RATINGS.map((r) => (
                          <button
                            key={r.val}
                            type="button"
                            disabled={ratingStatus === 'saving'}
                            onClick={() => handleRateCard(r.val)}
                            className="rounded-xl py-2.5 px-1 flex flex-col items-center justify-center gap-0.5 transition-transform active:scale-95 disabled:opacity-45 cursor-pointer"
                            style={{
                              backgroundColor: r.soft,
                              color: r.color,
                              border: '1px solid var(--border)',
                            }}
                          >
                            <span className="font-display text-xl leading-none">{r.val}</span>
                            <span className="font-mono text-[9px] uppercase tracking-wider">{r.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={ratingStatus === 'saving'}
                      onClick={() => setIsFlipped(true)}
                      className="folio-btn-primary w-full rounded-xl py-3 font-mono text-xs font-medium cursor-pointer"
                    >
                      Reveal Answer
                    </button>
                  )}
                </div>
              </div>
            )}

            <p
              className="pt-4 font-mono text-[10px] text-ink-subtle leading-relaxed"
              style={{ borderTop: '1px solid var(--border)' }}
            >
              SuperMemo-2 scheduling · Ratings below 3 schedule same-day reinforcement; higher scores expand ease intervals exponentially.
            </p>
          </TiltCard>
        </BlurFade>
      </div>
    </div>
  );
}
