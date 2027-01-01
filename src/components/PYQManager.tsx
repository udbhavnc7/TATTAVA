import React, { useState, useEffect } from 'react';
import {
  Plus, RefreshCw, Play, Printer, Sparkles, Brain, GraduationCap,
} from 'lucide-react';
import { Subject, PYQ, Topic, TopicImportance } from '../types';
import BlurFade from './ui/BlurFade';
import BorderBeam from './ui/BorderBeam';
import TattvaLogo from './ui/TattvaLogo';

interface PYQManagerProps {
  subjects: Subject[];
  selectedSubject: Subject | null;
}

interface MockPaper {
  subjectId: string;
  assembled_marks: number;
  target_marks: number;
  questions: PYQ[];
}

function groupQuestions(questions: PYQ[]) {
  const sections = [
    { title: 'SECTION A (Answer all short concept questions)', questions: questions.filter((q) => q.marks === 2) },
    { title: 'SECTION B (Answer all explanation questions)', questions: questions.filter((q) => q.marks === 6) },
    { title: 'SECTION C (Answer all detailed essays)', questions: questions.filter((q) => q.marks === 10) },
    { title: 'Additional questions', questions: questions.filter((q) => ![2, 6, 10].includes(q.marks)) },
  ];
  let next = 1;
  return sections
    .filter((s) => s.questions.length)
    .map((s) => {
      const start = next;
      next += s.questions.length;
      return { ...s, start };
    });
}

export default function PYQManager({ subjects, selectedSubject }: PYQManagerProps) {
  const [pyqs, setPyqs] = useState<PYQ[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [importance, setImportance] = useState<TopicImportance[]>([]);
  const [loading, setLoading] = useState(false);

  const [year, setYear] = useState(2025);
  const [questionText, setQuestionText] = useState('');
  const [marks, setMarks] = useState(10);
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  const [assemblerSubjectId, setAssemblerSubjectId] = useState<string>('');
  const [modules, setModules] = useState<any[]>([]);
  const [mockMarks, setMockMarks] = useState(50);
  const [paper, setPaper] = useState<MockPaper | null>(null);
  const mockPaper = paper?.subjectId === assemblerSubjectId && paper.target_marks === mockMarks ? paper : null;
  const shortfall = mockPaper ? mockPaper.target_marks - mockPaper.assembled_marks : 0;
  const paperSections = mockPaper ? groupQuestions(mockPaper.questions) : [];
  const [assembling, setAssembling] = useState(false);

  useEffect(() => {
    if (selectedSubject) setAssemblerSubjectId(selectedSubject.id);
    else if (subjects.length > 0 && !assemblerSubjectId) setAssemblerSubjectId(subjects[0].id);
  }, [selectedSubject, subjects]);

  useEffect(() => {
    if (assemblerSubjectId) {
      fetchPYQs(assemblerSubjectId);
      fetchModules(assemblerSubjectId);
      fetchImportance();
      fetchTopics();
      setPaper(null);
    }
  }, [assemblerSubjectId]);

  const fetchPYQs = async (subId: string) => {
    setLoading(true);
    try { setPyqs(await fetch(`/api/pyqs?subjectId=${subId}`).then((r) => r.json())); }
    catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const fetchModules = async (subId: string) => {
    try { setModules(await fetch(`/api/modules?subjectId=${subId}`).then((r) => r.json())); }
    catch (e) { console.error(e); }
  };

  const fetchTopics = async () => {
    try { setTopics(await fetch('/api/topics').then((r) => r.json())); }
    catch (e) { console.error(e); }
  };

  const fetchImportance = async () => {
    try { setImportance(await fetch('/api/importance').then((r) => r.json())); }
    catch (e) { console.error(e); }
  };

  const handleAddPYQ = async (e: React.FormEvent) => {
    e.preventDefault();
    if (adding) return;
    if (!assemblerSubjectId) { setAddError('Select a subject before saving the question.'); return; }
    if (!questionText.trim()) { setAddError('Enter a question before saving.'); return; }
    setAdding(true);
    setAddError(null);
    try {
      const res = await fetch('/api/pyqs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subject_id: assemblerSubjectId, year, question_text: questionText, marks }),
      });
      if (!res.ok) {
        setAddError('Could not save this question. Your entries have been kept. Check your details and try again.');
        return;
      }
      setQuestionText('');
      setAddError(null);
      await Promise.all([fetchPYQs(assemblerSubjectId), fetchImportance()]);
    } catch {
      setAddError('Could not confirm that this question was saved. Your entries have been kept. Check the question library when you are online, then try again if needed.');
    } finally { setAdding(false); }
  };

  const handleAssembleMock = async () => {
    if (!assemblerSubjectId) return;
    setPaper(null);
    setAssembling(true);
    try {
      const res = await fetch('/api/mock-paper', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subjectId: assemblerSubjectId, totalMarks: mockMarks }),
      });
      if (res.ok) {
        const data = await res.json();
        setPaper({ ...data, subjectId: assemblerSubjectId });
      } else {
        let message = 'Failed to assemble mock paper.';
        try { const err = await res.json(); if (err?.error) message = err.error; } catch { /* noop */ }
        alert(message);
      }
    } catch (e) { console.error(e); }
    finally { setAssembling(false); }
  };

  const getTopicName = (id: string) => topics.find((t) => t.id === id)?.name || 'General Uncategorized Concept';

  const filteredImportance = importance.filter((imp) => {
    const topic = topics.find((t) => t.id === imp.topic_id);
    if (!topic) return false;
    return modules.length === 0 ? true : modules.some((m) => m.id === topic.module_id);
  });

  const currentSubject = subjects.find((s) => s.id === assemblerSubjectId) || selectedSubject;

  return (
    <div id="pyq-manager" className="mx-auto max-w-[980px] space-y-8">
      {/* ─── 1. HORIZONTAL QUESTION INGEST BAND (select #0 = year, select #1 = marks) ─── */}
      <BlurFade delay={0.02}>
        <section className="folio-card rounded-3xl p-6 sm:p-7 space-y-5 no-print">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-accent">
                Past Papers Studio
              </span>
              <h1 className="font-serif text-3xl font-medium text-ink mt-0.5">
                Add a Past Question
                {currentSubject && (
                  <span className="ml-2.5 font-mono text-xs text-ink-muted">{currentSubject.code}</span>
                )}
              </h1>
            </div>
            <Plus className="h-5 w-5 text-accent" />
          </div>

          <form onSubmit={handleAddPYQ} className="space-y-4" aria-busy={adding}>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-start">
              <div className="md:col-span-8">
                <label htmlFor="pyq-question" className="block text-xs font-medium text-ink-muted mb-1.5">
                  Question Text
                </label>
                <textarea
                  id="pyq-question"
                  disabled={adding}
                  aria-describedby={addError ? 'pyq-save-error' : undefined}
                  placeholder="Differentiate between Distance Vector Routing and Link State Routing…"
                  value={questionText}
                  onChange={(e) => setQuestionText(e.target.value)}
                  rows={3}
                  className="folio-input w-full rounded-xl p-3.5 text-sm leading-relaxed resize-y"
                  required
                />
              </div>

              <div className="md:col-span-4 space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label htmlFor="pyq-year" className="block text-xs font-medium text-ink-muted mb-1.5">Year</label>
                    <select
                      id="pyq-year"
                      value={year}
                      disabled={adding}
                      onChange={(e) => setYear(Number(e.target.value))}
                      className="folio-input tattava-select w-full rounded-xl py-2.5 pl-3 text-sm font-mono cursor-pointer"
                    >
                      {[2025, 2024, 2023, 2022, 2021, 2020].map((y) => (
                        <option key={y} value={y}>{y}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="pyq-marks" className="block text-xs font-medium text-ink-muted mb-1.5">Marks</label>
                    <select
                      id="pyq-marks"
                      value={marks}
                      disabled={adding}
                      onChange={(e) => setMarks(Number(e.target.value))}
                      className="folio-input tattava-select w-full rounded-xl py-2.5 pl-3 text-sm font-mono cursor-pointer"
                    >
                      <option value={2}>2M</option>
                      <option value={6}>6M</option>
                      <option value={10}>10M</option>
                    </select>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={adding}
                  className="folio-btn-primary w-full rounded-xl py-2.5 px-4 text-sm font-medium flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  {adding ? (
                    <><Sparkles className="h-4 w-4 animate-spin" /> Mapping…</>
                  ) : (
                    <><Brain className="h-4 w-4" /> Map &amp; Recalculate Importance</>
                  )}
                </button>
              </div>
            </div>

            {addError && (
              <p
                id="pyq-save-error"
                role="alert"
                className="rounded-xl p-3 text-sm leading-relaxed"
                style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}
              >
                {addError}
              </p>
            )}
          </form>
        </section>
      </BlurFade>

      {/* ─── 2. HERO MOCK PAPER ASSEMBLER (select #2 = subject) ─── */}
      <BlurFade delay={0.07}>
        <section className="folio-card relative overflow-hidden rounded-3xl p-6 sm:p-8 space-y-6">
          {assembling && <BorderBeam size={200} duration={4} />}

          <div
            className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 no-print"
            style={{ borderBottom: '1px solid var(--border)' }}
          >
            <div>
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-accent">
                Exact-Mark Synthesis
              </span>
              <h2 className="font-serif text-2xl sm:text-3xl font-medium text-ink mt-0.5">
                Mock Exam Paper Assembler
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* 3rd <select> inside #pyq-manager — exact contract for pyq-save.browser.test.mjs */}
              <select
                aria-label="Assembler subject"
                value={assemblerSubjectId}
                disabled={adding}
                onChange={(e) => setAssemblerSubjectId(e.target.value)}
                className="folio-input tattava-select rounded-xl py-2.5 pl-3 text-sm cursor-pointer min-w-[160px]"
              >
                <option value="" disabled>Select Subject</option>
                {subjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>{sub.code} — {sub.name}</option>
                ))}
              </select>

              <select
                aria-label="Target marks"
                value={mockMarks}
                onChange={(e) => setMockMarks(Number(e.target.value))}
                className="folio-input tattava-select rounded-xl py-2.5 pl-3 text-sm font-mono cursor-pointer"
              >
                <option value={20}>20 Marks</option>
                <option value={50}>50 Marks</option>
                <option value={100}>100 Marks</option>
              </select>

              <button
                type="button"
                onClick={handleAssembleMock}
                disabled={assembling || !assemblerSubjectId}
                className="folio-btn-accent rounded-xl px-5 py-2.5 text-sm font-semibold flex items-center gap-2 disabled:opacity-45 cursor-pointer"
              >
                <Play className="h-4 w-4" />
                {assembling ? 'Assembling…' : 'Assemble Paper'}
              </button>
            </div>
          </div>

          {assembling ? (
            <div className="mx-auto max-w-2xl folio-inset rounded-2xl p-8 space-y-4">
              <div className="h-6 w-1/2 mx-auto rounded skeleton" />
              {[90, 82, 95, 76].map((w, i) => (
                <div key={i} className="h-4 rounded skeleton" style={{ width: `${w}%` }} />
              ))}
            </div>
          ) : mockPaper && !mockPaper.questions.length ? (
            <p role="status" className="rounded-xl p-4 text-sm" style={{ backgroundColor: 'var(--warn-soft)', color: 'var(--warn)' }}>
              No questions fit within {mockPaper.target_marks} marks. Add lower-mark questions or choose a higher target.
            </p>
          ) : mockPaper ? (
            <div className="mx-auto max-w-2xl rounded-2xl bg-[#fbf8f1] text-[#171512] p-8 sm:p-11 shadow-2xl border border-[#d8cebd] space-y-6 font-serif print:p-0 print:border-0 print:shadow-none print:bg-white">
              {shortfall > 0 && (
                <p role="status" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs font-sans text-amber-950 print:hidden">
                  No combination of available questions adds up to {mockPaper.target_marks} marks.
                  The printed paper will use the closest total of {mockPaper.assembled_marks},
                  which is {shortfall} {shortfall === 1 ? 'mark' : 'marks'} short.
                </p>
              )}

              <div className="relative text-center space-y-1.5 border-b-2 border-[#171512] pb-5">
                <div className="flex justify-center text-[#986f2c] print:hidden mb-1"><TattvaLogo size={32} /></div>
                <h1 className="text-2xl font-medium uppercase tracking-[0.12em]">Tattva Engineering Institute</h1>
                <p className="text-xs font-sans uppercase tracking-[0.14em] text-[#4f473c]">
                  {currentSubject?.code} — {currentSubject?.name} Mock Assessment
                </p>
                <div className="flex justify-between font-mono text-xs font-medium pt-3">
                  <span>TIME: {mockPaper.target_marks === 100 ? '3 Hours' : mockPaper.target_marks === 50 ? '2 Hours' : '1 Hour'}</span>
                  <span>MAX MARKS: {mockPaper.assembled_marks}</span>
                </div>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="absolute -top-1 -right-1 rounded-lg border border-[#cec4b4] bg-[#f2ede2] hover:bg-[#e7dfd1] p-2 text-[#171512] print:hidden cursor-pointer"
                  aria-label="Print Question Paper"
                >
                  <Printer className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-6">
                {paperSections.map((section) => (
                  <div key={section.title} className="space-y-3">
                    <h3 className="font-mono text-xs font-semibold uppercase tracking-wider border-b border-[#c1b7a5] pb-1 text-[#2c2720]">
                      {section.title}
                    </h3>
                    <div className="space-y-2.5 font-sans text-sm">
                      {section.questions.map((q, index) => (
                        <div key={q.id} className="flex justify-between items-start gap-4 leading-relaxed">
                          <span><strong className="font-mono text-xs mr-1.5">Q{section.start + index}.</strong>{q.question_text}</span>
                          <span className="font-mono text-xs font-semibold shrink-0 text-[#4f473c]">[{q.marks}]</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="folio-inset rounded-2xl py-16 px-6 text-center space-y-2.5">
              <GraduationCap className="h-7 w-7 text-accent mx-auto" />
              <p className="font-serif text-xl text-ink">Select marks and assemble a printable exam</p>
              <p className="text-sm text-ink-muted max-w-md mx-auto">
                Uses dynamic programming to hit your exact mark total while prioritizing frequently tested topics.
              </p>
            </div>
          )}
        </section>
      </BlurFade>

      {/* ─── 3. BALANCED 2-COLUMN ARCHIVE & INSIGHTS SHELF ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 no-print">
        <BlurFade delay={0.1}>
          <section className="folio-card rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-2xl font-medium text-ink">Question Archive</h3>
              <span className="font-mono text-xs text-ink-muted tabular-nums">{pyqs.length} saved</span>
            </div>
            <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
              {loading ? (
                <div className="flex justify-center py-8"><RefreshCw className="h-5 w-5 text-accent animate-spin" /></div>
              ) : pyqs.length === 0 ? (
                <p className="text-sm italic text-ink-muted py-6 text-center">No past questions loaded yet.</p>
              ) : (
                pyqs.map((q) => (
                  <div key={q.id} className="folio-inset rounded-xl p-4 space-y-2">
                    <div className="flex items-center justify-between font-mono text-[11px]">
                      <span className="text-accent">{q.year}</span>
                      <span className="text-ink-muted">{q.marks} Marks · {q.difficulty}</span>
                    </div>
                    <p className="text-sm text-ink leading-relaxed">{q.question_text}</p>
                    <p className="font-mono text-[11px] text-ink-subtle pt-1.5" style={{ borderTop: '1px solid var(--border)' }}>
                      {getTopicName(q.topic_id)}
                    </p>
                  </div>
                ))
              )}
            </div>
          </section>
        </BlurFade>

        <BlurFade delay={0.14}>
          <section className="folio-card rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-2xl font-medium text-ink">Most Tested Topics</h3>
              <span className="font-mono text-xs text-ink-muted">Weighted</span>
            </div>
            <div className="space-y-3.5 max-h-96 overflow-y-auto pr-1">
              {filteredImportance.length === 0 ? (
                <p className="text-sm italic text-ink-muted py-6 text-center">Add questions to reveal frequency weights.</p>
              ) : (
                filteredImportance.map((imp, idx) => {
                  const pct = Math.min(imp.frequency_count * 20, 100);
                  const color = imp.difficulty_avg > 2.5 ? 'var(--danger)' : imp.difficulty_avg > 1.5 ? 'var(--warn)' : 'var(--ok)';
                  return (
                    <div key={idx} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <span className="text-ink truncate">{getTopicName(imp.topic_id)}</span>
                        <span className="font-mono text-xs text-accent shrink-0">{imp.frequency_count}×</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-border overflow-hidden">
                        <div className="h-full rounded-full transition-all duration-700" style={{ width: `${pct}%`, backgroundColor: color }} />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </BlurFade>
      </div>
    </div>
  );
}
