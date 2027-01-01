import { useState, useEffect } from 'react';
import { RefreshCw, Download, Sigma } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { Subject } from '../types';
import { exportFormulaSheetToMarkdown } from '../utils/exportManager';
import BlurFade from './ui/BlurFade';
import BorderBeam from './ui/BorderBeam';

interface FormulaSheetProps {
  subjects: Subject[];
  selectedSubject: Subject | null;
}

export default function FormulaSheet({ selectedSubject }: FormulaSheetProps) {
  const [sheetMd, setSheetMd] = useState<string>('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (selectedSubject) fetchFormulaSheet();
  }, [selectedSubject]);

  const fetchFormulaSheet = async () => {
    if (!selectedSubject) return;
    setLoading(true);
    try {
      const data = await fetch(`/api/formulas?subjectId=${selectedSubject.id}`).then((r) => r.json());
      setSheetMd(data.formula_sheet_md);
    } catch (e) { console.error(e); } finally { setLoading(false); }
  };

  return (
    <div id="formula-sheet" className="mx-auto max-w-[980px] space-y-6">
      <BlurFade delay={0.02}>
        <header className="folio-card rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-accent">
              <Sigma className="h-3.5 w-3.5" />
              {selectedSubject ? selectedSubject.code : 'Reference Sheet'}
            </span>
            <h1 className="font-serif text-3xl sm:text-4xl font-medium text-ink">
              Formula &amp; Equation Sheet
            </h1>
            <p className="text-sm text-ink-muted">
              {selectedSubject ? `${selectedSubject.name} · Extracted from your indexed PDFs` : 'Select a subject to compile equations.'}
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={fetchFormulaSheet}
              disabled={loading || !selectedSubject}
              className="folio-btn-primary rounded-xl px-4 py-2.5 text-sm font-medium flex items-center gap-2 disabled:opacity-45 cursor-pointer"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              {loading ? 'Scanning…' : 'Re-Scan'}
            </button>
            {selectedSubject && sheetMd && (
              <button
                type="button"
                onClick={() => exportFormulaSheetToMarkdown(selectedSubject.code, selectedSubject.name, sheetMd)}
                className="folio-btn-ghost rounded-xl px-4 py-2.5 text-sm flex items-center gap-2 cursor-pointer"
              >
                <Download className="h-4 w-4 text-accent" /> Export
              </button>
            )}
          </div>
        </header>
      </BlurFade>

      <BlurFade delay={0.07}>
        <section className="folio-card relative overflow-hidden rounded-3xl p-6 sm:p-10 min-h-[480px]">
          {loading && <BorderBeam size={180} duration={4.5} />}
          {loading ? (
            <div className="space-y-4 py-4">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="grid grid-cols-3 gap-4 pb-3" style={{ borderBottom: '1px solid var(--border)' }}>
                  <div className="h-4 rounded skeleton" />
                  <div className="h-4 rounded skeleton" />
                  <div className="h-4 rounded skeleton w-2/3" />
                </div>
              ))}
            </div>
          ) : sheetMd ? (
            <div className="tattva-prose overflow-x-auto">
              <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
                {sheetMd}
              </ReactMarkdown>
            </div>
          ) : (
            <div className="flex items-center justify-center py-28 text-sm text-ink-muted">
              No formula sheet compiled yet. Click Re-Scan above.
            </div>
          )}
        </section>
      </BlurFade>
    </div>
  );
}
