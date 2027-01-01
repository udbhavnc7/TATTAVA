import React, { useState, useEffect } from 'react';
import {
  Plus, RefreshCw, Play, Printer, Sparkles, Brain, GraduationCap,
} from 'lucide-react';
import { Subject, PYQ, Topic, TopicImportance } from '../types';
import TiltCard from './TiltCard';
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
    .filter((section) => section.questions.length)
    .map((section) => {
      const start = next;
      next += section.questions.length;
      return { ...section, start };
    });
}

export default function PYQManager({ subjects, selectedSubject }: PYQManagerProps) {
  const [pyqs, setPyqs] = useState<PYQ[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [importance, setImportance] = useState<TopicImportance[]>([]);
  const [loading, setLoading] = useState(false);

  // Form states
  const [year, setYear] = useState(2025);
  const [questionText, setQuestionText] = useState('');
  const [marks, setMarks] = useState(10);
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  // Mock paper states
  const [assemblerSubjectId, setAssemblerSubjectId] = useState<string>('');
  const [modules, setModules] = useState<any[]>([]);
  const [mockMarks, setMockMarks] = useState(50);
  const [paper, setPaper] = useState<MockPaper | null>(null);
  const mockPaper = paper?.subjectId === assemblerSubjectId && paper.target_marks === mockMarks ? paper : null;
  const shortfall = mockPaper ? mockPaper.target_marks - mockPaper.assembled_marks : 0;
  const paperSections = mockPaper ? groupQuestions(mockPaper.questions) : [];
  const [assembling, setAssembling] = useState(false);

  useEffect(() => {
    if (selectedSubject) {
      setAssemblerSubjectId(selectedSubject.id);
    } else if (subjects.length > 0 && !assemblerSubjectId) {
      setAssemblerSubjectId(subjects[0].id);
    }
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
    try {
      const res = await fetch(`/api/pyqs?subjectId=${subId}`);
      const data = await res.json();
      setPyqs(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const fetchModules = async (subId: string) => {
    try {
      const res = await fetch(`/api/modules?subjectId=${subId}`);
      const data = await res.json();
      setModules(data);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchTopics = async () => {
    try {
      const res = await fetch('/api/topics');
      const data = await res.json();
      setTopics(data);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchImportance = async () => {
    try {
      const res = await fetch('/api/importance');
      const data = await res.json();
      setImportance(data);
    } catch (e) {
      console.error(e);
    }
  };

  const handleAddPYQ = async (e: React.FormEvent) => {
    e.preventDefault();
    if (adding) return;
    if (!assemblerSubjectId) {
      setAddError('Select a subject before saving the question.');
      return;
    }
    if (!questionText.trim()) {
      setAddError('Enter a question before saving.');
      return;
    }
    setAdding(true);
    setAddError(null);
    try {
      const res = await fetch('/api/pyqs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject_id: assemblerSubjectId,
          year,
          question_text: questionText,
          marks,
        }),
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
    } finally {
      setAdding(false);
    }
  };

  const handleAssembleMock = async () => {
    if (!assemblerSubjectId) return;
    setPaper(null);
    setAssembling(true);
    try {
      const res = await fetch('/api/mock-paper', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjectId: assemblerSubjectId,
          totalMarks: mockMarks,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setPaper({ ...data, subjectId: assemblerSubjectId });
      } else {
        let message = 'Failed to assemble mock paper.';
        try {
          const errorData = await res.json();
          if (errorData?.error) message = errorData.error;
        } catch {
          /* non-JSON error body */
        }
        alert(message);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setAssembling(false);
    }
  };

  const getTopicName = (topicId: string) => {
    const t = topics.find((topic) => topic.id === topicId);
    return t ? t.name : 'General Uncategorized Concept';
  };

  const printPaper = () => window.print();

  const filteredImportance = importance.filter((imp) => {
    const topic = topics.find((t) => t.id === imp.topic_id);
    if (!topic) return false;
    if (modules.length === 0) return true;
    return modules.some((m) => m.id === topic.module_id);
  });

  const currentAssemblerSubject = subjects.find((s) => s.id === assemblerSubjectId) || selectedSubject;

  return (
    <div id="pyq-manager" className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Left Rail: Ingest Form (first 2 <select> elements in #pyq-manager) & Frequency Ledger */}
      <div className="xl:col-span-4 space-y-6 no-print">
        <BlurFade delay={0.03}>
          <div className="folio-card rounded-2xl p-6 space-y-5">
            <div className="flex items-center gap-2.5">
              <Plus className="h-4 w-4 text-accent" />
              <h3 className="font-serif text-xl font-medium text-ink">
                Ingest Past Question
                {currentAssemblerSubject ? (
                  <span className="ml-2 font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                    {currentAssemblerSubject.code}
                  </span>
                ) : null}
              </h3>
            </div>

            <form onSubmit={handleAddPYQ} className="space-y-4" aria-busy={adding}>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="pyq-year" className="block font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted mb-1.5">
                    Exam Year
                  </label>
                  <select
                    id="pyq-year"
                    value={year}
                    disabled={adding}
                    onChange={(e) => setYear(Number(e.target.value))}
                    className="folio-input tattava-select w-full rounded-xl py-2 pl-3 text-xs font-mono cursor-pointer"
                  >
                    {[2025, 2024, 2023, 2022, 2021, 2020].map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="pyq-marks" className="block font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted mb-1.5">
                    Marks
                  </label>
                  <select
                    id="pyq-marks"
                    value={marks}
                    disabled={adding}
                    onChange={(e) => setMarks(Number(e.target.value))}
                    className="folio-input tattava-select w-full rounded-xl py-2 pl-3 text-xs font-mono cursor-pointer"
                  >
                    <option value={2}>2 Marks (Core)</option>
                    <option value={6}>6 Marks (Explain)</option>
                    <option value={10}>10 Marks (Essay)</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="pyq-question" className="block font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted mb-1.5">
                  Question Text
                </label>
                <textarea
                  id="pyq-question"
                  disabled={adding}
                  aria-describedby={addError ? 'pyq-save-error' : undefined}
                  placeholder="Differentiate between Distance Vector Routing and Link State Routing…"
                  value={questionText}
                  onChange={(e) => setQuestionText(e.target.value)}
                  rows={4}
                  className="folio-input w-full rounded-xl p-3 text-xs leading-relaxed resize-y"
                  required
                />
              </div>

              {addError && (
                <p
                  id="pyq-save-error"
                  role="alert"
                  className="rounded-xl p-3 text-xs leading-relaxed"
                  style={{
                    backgroundColor: 'var(--danger-soft)',
                    color: 'var(--danger)',
                    border: '1px solid rgba(201, 115, 109, 0.35)',
                  }}
                >
                  {addError}
                </p>
              )}

              <button
                type="submit"
                disabled={adding}
                className="folio-btn-primary w-full rounded-xl py-2.5 px-4 font-mono text-xs font-medium flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                {adding ? (
                  <>
                    <Sparkles className="h-3.5 w-3.5 animate-spin" />
                    Mapping and recalculating…
                  </>
                ) : (
                  <>
                    <Brain className="h-3.5 w-3.5" />
                    Map & Recalculate Importance
                  </>
                )}
              </button>
            </form>
          </div>
        </BlurFade>

        {/* Topic Frequency Ledger */}
        <BlurFade delay={0.08}>
          <div className="folio-card rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-subtle">
                Frequency Weights
              </span>
              <span className="font-mono text-[10px] text-ink-muted">Recurrence</span>
            </div>

            <div className="space-y-3.5 max-h-96 overflow-y-auto pr-1">
              {filteredImportance.length === 0 ? (
                <div className="folio-inset rounded-xl p-4 text-center">
                  <p className="text-xs italic text-ink-muted">
                    No analysis data. Ingest exam questions first.
                  </p>
                </div>
              ) : (
                filteredImportance.map((imp, idx) => {
                  const topicName = getTopicName(imp.topic_id);
                  const barWidth = Math.min(imp.frequency_count * 20, 100);
                  const diffLabel =
                    imp.difficulty_avg > 2.5 ? 'Hard' : imp.difficulty_avg > 1.5 ? 'Medium' : 'Easy';
                  const diffColor =
                    imp.difficulty_avg > 2.5
                      ? 'var(--danger)'
                      : imp.difficulty_avg > 1.5
                      ? 'var(--warn)'
                      : 'var(--ok)';

                  return (
                    <div key={idx} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-ink-secondary truncate" title={topicName}>
                          {topicName}
                        </span>
                        <span className="font-mono text-[10px] text-accent shrink-0 tabular-nums">
                          {imp.frequency_count}×
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <div className="flex-1 h-1 rounded-full bg-border overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-700"
                            style={{ width: `${barWidth}%`, backgroundColor: diffColor }}
                          />
                        </div>
                        <span className="font-mono text-[9px] uppercase tracking-wider text-ink-subtle w-12 text-right">
                          {diffLabel}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </BlurFade>
      </div>

      {/* Right Studio: Mock Exam Paper Assembler & Historical Archive */}
      <div className="xl:col-span-8 space-y-6">
        <BlurFade delay={0.06}>
          <TiltCard className="folio-card rounded-2xl p-6 space-y-6" intensity={2.5}>
            {assembling && <BorderBeam size={200} duration={4} />}

            <div
              className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-5 no-print"
              style={{ borderBottom: '1px solid var(--border)' }}
            >
              <div>
                <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-accent">
                  Exact-Mark Paper Synthesis
                </span>
                <h2 className="font-serif text-2xl font-medium text-ink mt-0.5">
                  Mock Exam Paper Assembler
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* 3rd <select> inside #pyq-manager — preserved for browser regression test */}
                <select
                  aria-label="Assembler subject"
                  value={assemblerSubjectId}
                  disabled={adding}
                  onChange={(e) => setAssemblerSubjectId(e.target.value)}
                  className="folio-input tattava-select rounded-xl py-2 pl-3 font-mono text-[11px] cursor-pointer min-w-[140px]"
                >
                  <option value="" disabled>
                    Select Subject
                  </option>
                  {subjects.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.code} — {sub.name}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Target marks"
                  value={mockMarks}
                  onChange={(e) => setMockMarks(Number(e.target.value))}
                  className="folio-input tattava-select rounded-xl py-2 pl-3 font-mono text-[11px] cursor-pointer"
                >
                  <option value={20}>20 Marks · Quiz</option>
                  <option value={50}>50 Marks · Mid-Term</option>
                  <option value={100}>100 Marks · Final</option>
                </select>

                <button
                  type="button"
                  onClick={handleAssembleMock}
                  disabled={assembling || !assemblerSubjectId}
                  className="folio-btn-accent rounded-xl px-4 py-2 font-mono text-[11px] font-medium flex items-center gap-1.5 disabled:opacity-45 cursor-pointer shrink-0"
                >
                  <Play className="h-3.5 w-3.5" />
                  {assembling ? 'Assembling…' : 'Assemble Paper'}
                </button>
              </div>
            </div>

            {assembling ? (
              <div className="mx-auto max-w-2xl folio-inset rounded-xl p-8 space-y-6">
                <div className="space-y-2.5 text-center pb-5" style={{ borderBottom: '1px solid var(--border)' }}>
                  <div className="h-6 w-2/3 mx-auto rounded skeleton" />
                  <div className="h-3.5 w-1/2 mx-auto rounded skeleton" />
                </div>
                <div className="space-y-3">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="h-4 rounded skeleton" style={{ width: `${95 - i * 8}%` }} />
                  ))}
                </div>
              </div>
            ) : mockPaper && !mockPaper.questions.length ? (
              <p
                role="status"
                className="rounded-xl p-4 text-sm"
                style={{
                  backgroundColor: 'var(--warn-soft)',
                  color: 'var(--warn)',
                  border: '1px solid rgba(212, 161, 94, 0.3)',
                }}
              >
                No questions fit within {mockPaper.target_marks} marks. Add lower-mark questions or choose a higher target.
              </p>
            ) : mockPaper ? (
              /* Printed Archival University Exam Sheet */
              <div className="mx-auto max-w-2xl rounded-xl bg-[#faf6ee] text-[#181512] p-8 sm:p-10 shadow-2xl border border-[#d6ccba] space-y-6 font-serif print:p-0 print:border-0 print:shadow-none print:bg-white">
                {shortfall > 0 && (
                  <p
                    role="status"
                    className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs font-sans text-amber-950 print:hidden"
                  >
                    No combination of available questions adds up to {mockPaper.target_marks} marks.
                    The printed paper will use the closest total of {mockPaper.assembled_marks},
                    which is {shortfall} {shortfall === 1 ? 'mark' : 'marks'} short.
                  </p>
                )}

                <div className="relative text-center space-y-1.5 border-b-2 border-[#181512] pb-5">
                  <div className="flex justify-center text-[#956f2e] print:hidden mb-1">
                    <TattvaLogo size={32} />
                  </div>
                  <h1 className="text-xl font-semibold uppercase tracking-[0.14em]">
                    Tattva Engineering Institute
                  </h1>
                  <p className="text-xs uppercase tracking-[0.12em] text-[#4b4338]">
                    {currentAssemblerSubject?.code} — {currentAssemblerSubject?.name} Mock Assessment
                  </p>
                  <div className="flex justify-between font-mono text-[11px] font-medium pt-3 px-1">
                    <span>
                      TIME: {mockPaper.target_marks === 100 ? '3 Hours' : mockPaper.target_marks === 50 ? '2 Hours' : '1 Hour'}
                    </span>
                    <span>MAX MARKS: {mockPaper.assembled_marks}</span>
                  </div>

                  <button
                    type="button"
                    onClick={printPaper}
                    className="absolute -top-1 -right-1 rounded-lg border border-[#c9bfb0] bg-[#f1ece2] hover:bg-[#e5dfd2] p-2 text-[#181512] print:hidden transition-colors cursor-pointer"
                    title="Print Question Paper"
                    aria-label="Print Question Paper"
                  >
                    <Printer className="h-4 w-4" />
                  </button>
                </div>

                <p className="text-xs italic leading-relaxed border-b border-[#cbc2b2] pb-3.5 text-[#3e372d]">
                  <strong>General Instructions:</strong> All questions are compulsory. Section parts carry designated marks. Present diagrams or derivations clearly where applicable.
                </p>

                <div className="space-y-6">
                  {paperSections.map((section) => (
                    <div key={section.title} className="space-y-3">
                      <h3 className="font-semibold border-b border-[#b9af9d] pb-1 uppercase tracking-[0.08em] text-xs font-mono text-[#29241e]">
                        {section.title}
                      </h3>
                      <div className="space-y-2.5 font-sans">
                        {section.questions.map((q, index) => (
                          <div key={q.id} className="flex justify-between items-start gap-4 text-[13px] leading-relaxed">
                            <span>
                              <strong className="font-mono text-xs mr-1.5">Q{section.start + index}.</strong>
                              {q.question_text}
                            </span>
                            <span className="font-mono text-[11px] font-semibold shrink-0 text-[#4b4338]">
                              [{q.marks} {q.marks === 1 ? 'Mark' : 'Marks'}]
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="text-center font-mono text-[10px] uppercase tracking-[0.2em] border-t border-[#b9af9d] pt-4 text-[#5e5548]">
                  End of Assessment Paper · Total {mockPaper.assembled_marks} Marks
                </div>
              </div>
            ) : (
              <div className="folio-inset rounded-xl py-16 px-6 text-center space-y-3">
                <GraduationCap className="h-7 w-7 text-ink-subtle mx-auto" />
                <p className="font-serif text-lg text-ink-secondary">Ready to compose an exam folio</p>
                <p className="text-xs text-ink-muted max-w-sm mx-auto">
                  Choose a target total and click Assemble Paper to build an exact-mark assessment weighted by historical topic frequency.
                </p>
              </div>
            )}
          </TiltCard>
        </BlurFade>

        {/* Historical Question Archive */}
        <BlurFade delay={0.1}>
          <div className="folio-card rounded-2xl p-6 space-y-4 no-print">
            <div className="flex items-center justify-between">
              <div>
                <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-subtle">
                  Archive
                </span>
                <h3 className="font-serif text-xl font-medium text-ink mt-0.5">
                  Historical Question Library
                </h3>
              </div>
              <span className="font-mono text-[10px] text-ink-muted tabular-nums">
                {pyqs.length} mapped
              </span>
            </div>

            <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
              {loading ? (
                <div className="flex justify-center py-8">
                  <RefreshCw className="h-5 w-5 text-accent animate-spin" />
                </div>
              ) : pyqs.length === 0 ? (
                <p className="text-xs italic text-ink-muted py-4 text-center">
                  No past questions loaded yet.
                </p>
              ) : (
                pyqs.map((q) => (
                  <div key={q.id} className="folio-inset rounded-xl p-4 space-y-2 transition-colors hover:border-border-strong">
                    <div className="flex items-center justify-between font-mono text-[10px]">
                      <span className="uppercase tracking-[0.14em] text-accent">{q.year}</span>
                      <span className="text-ink-muted">
                        {q.marks} {q.marks === 1 ? 'Mark' : 'Marks'} · {q.difficulty}
                      </span>
                    </div>
                    <p className="text-[13px] text-ink leading-relaxed">{q.question_text}</p>
                    <p className="pt-1.5 font-mono text-[10px] text-ink-subtle" style={{ borderTop: '1px solid var(--border)' }}>
                      Topic: {getTopicName(q.topic_id)}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </BlurFade>
      </div>
    </div>
  );
}
