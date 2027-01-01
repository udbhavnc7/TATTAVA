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
    if (selectedSubject) {
      fetchFormulaSheet();
    }
  }, [selectedSubject]);

  const fetchFormulaSheet = async () => {
    if (!selectedSubject) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/formulas?subjectId=${selectedSubject.id}`);
      const data = await res.json();
      setSheetMd(data.formula_sheet_md);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const downloadSheet = () => {
    if (!sheetMd || !selectedSubject) return;
    exportFormulaSheetToMarkdown(selectedSubject.code, selectedSubject.name, sheetMd);
  };

  return (
    <div id="formula-sheet" className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      <div className="xl:col-span-3 space-y-4">
        <BlurFade delay={0.03}>
          <div className="folio-card rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2 text-accent">
              <Sigma className="h-4 w-4" />
              <span className="font-mono text-[10px] uppercase tracking-[0.18em]">
                Equation Extractor
              </span>
            </div>
            <h3 className="font-serif text-xl font-medium text-ink">Formula Scanner</h3>
            <p className="text-xs text-ink-muted leading-relaxed">
              Extracts mathematical expressions, protocol rates, and formal derivations directly from indexed lecture chunks.
            </p>
            <div className="space-y-2 pt-2" style={{ borderTop: '1px solid var(--border)' }}>
              <button
                type="button"
                onClick={fetchFormulaSheet}
                disabled={loading || !selectedSubject}
                className="folio-btn-primary w-full rounded-xl py-2.5 font-mono text-xs font-medium flex items-center justify-center gap-2 disabled:opacity-45 cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                {loading ? 'Scanning…' : 'Re-Scan Textbooks'}
              </button>
              {selectedSubject && sheetMd && (
                <button
                  type="button"
                  onClick={downloadSheet}
                  className="folio-btn-ghost w-full rounded-xl py-2.5 font-mono text-xs flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5 text-accent" />
                  Export Markdown
                </button>
              )}
            </div>
          </div>
        </BlurFade>
      </div>

      <div className="xl:col-span-9">
        <BlurFade delay={0.07}>
          <div className="folio-card relative overflow-hidden rounded-2xl p-6 sm:p-8 min-h-[520px]">
            {loading && <BorderBeam size={180} duration={4.5} />}

            {loading ? (
              <div className="space-y-5 py-4">
                <div className="h-6 w-52 rounded skeleton" />
                <div className="h-3 w-40 rounded skeleton" />
                <div className="space-y-3 pt-4">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div key={i} className="grid grid-cols-3 gap-4 pb-3" style={{ borderBottom: '1px solid var(--border)' }}>
                      <div className="h-4 rounded skeleton" />
                      <div className="h-4 rounded skeleton" />
                      <div className="h-4 rounded skeleton w-2/3" />
                    </div>
                  ))}
                </div>
              </div>
            ) : selectedSubject ? (
              sheetMd ? (
                <div className="space-y-6">
                  <div className="pb-4" style={{ borderBottom: '1px solid var(--border)' }}>
                    <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-accent">
                      {selectedSubject.code}
                    </span>
                    <h2 className="font-serif text-3xl font-medium text-ink mt-0.5">
                      Equation &amp; Algorithm Reference
                    </h2>
                    <p className="text-xs text-ink-muted mt-1">{selectedSubject.name}</p>
                  </div>

                  <div className="tattva-prose overflow-x-auto">
                    <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
                      {sheetMd}
                    </ReactMarkdown>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-center py-28 font-mono text-xs text-ink-muted">
                  No formula sheet compiled yet. Trigger a textbook scan.
                </div>
              )
            ) : (
              <div className="flex items-center justify-center py-28 font-mono text-xs text-ink-muted">
                Select a subject to compile equations.
              </div>
            )}
          </div>
        </BlurFade>
      </div>
    </div>
  );
}
