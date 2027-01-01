import React, { useState, useRef, useEffect } from 'react';
import { Send, Sparkles, BookOpen } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { Subject } from '../types';
import BlurFade from './ui/BlurFade';
import TattvaLogo from './ui/TattvaLogo';

interface Message {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  timestamp: string;
  citations?: Array<{
    filename: string;
    page_number: number;
    similarity: number;
  }>;
}

interface DoubtSolverProps {
  subjects: Subject[];
  selectedSubject: Subject | null;
}

export default function DoubtSolver({ selectedSubject }: DoubtSolverProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      sender: 'bot',
      text: 'Welcome to the Socratic reading room. Every response is grounded strictly in your indexed course materials — quoting exact page citations before inviting a quick reflective check-in.\n\nWhat concept, proof, or equation should we unpack?',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [inputText, setInputText] = useState('');
  const [querying, setQuerying] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, querying]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || !selectedSubject) return;

    const userText = inputText.trim();
    setInputText('');

    const userMsg: Message = {
      id: `usr-${Date.now()}`,
      sender: 'user',
      text: userText,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setQuerying(true);

    try {
      const res = await fetch('/api/query-doubt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjectId: selectedSubject.id,
          question: userText,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        const botMsg: Message = {
          id: `bot-${Date.now()}`,
          sender: 'bot',
          text: data.answer,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          citations: data.citations,
        };
        setMessages((prev) => [...prev, botMsg]);
      } else {
        throw new Error(await res.text());
      }
    } catch (e: any) {
      console.error(e);
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          sender: 'bot',
          text: `Unable to reach Socratic solver: ${e.message}`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setQuerying(false);
    }
  };

  return (
    <div id="doubt-solver" className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch min-h-[640px]">
      {/* Left Context Rail */}
      <div className="xl:col-span-3 flex flex-col justify-between gap-4">
        <BlurFade delay={0.03}>
          <div className="folio-card rounded-2xl p-6 space-y-4">
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-accent">
              Socratic Method
            </span>
            <h3 className="font-serif text-xl font-medium text-ink">Grounded Inquiry</h3>
            <p className="text-xs text-ink-muted leading-relaxed">
              Responses avoid ungrounded speculation by pinning claims directly to uploaded lecture chunks:
            </p>
            <ul className="space-y-2 pt-2 text-[11px] font-mono text-ink-secondary" style={{ borderTop: '1px solid var(--border)' }}>
              <li>· Searches course vector index</li>
              <li>· Cites source PDF &amp; page</li>
              <li>· Closes with reflection prompt</li>
            </ul>
          </div>
        </BlurFade>

        <BlurFade delay={0.08}>
          <div className="folio-card rounded-2xl p-5 space-y-1.5">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-ink-subtle">
              <BookOpen className="h-3.5 w-3.5 text-accent" />
              Active Syllabus
            </span>
            <p className="font-serif text-lg text-ink">
              {selectedSubject ? `${selectedSubject.code} — ${selectedSubject.name}` : 'No subject selected'}
            </p>
          </div>
        </BlurFade>
      </div>

      {/* Main Dialogue Canvas */}
      <BlurFade delay={0.06} className="xl:col-span-9 flex">
        <div className="folio-card rounded-2xl flex flex-col flex-1 overflow-hidden max-h-[72vh] min-h-[580px]">
          <div className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-6">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div className={`flex items-start gap-3 max-w-2xl ${msg.sender === 'user' ? 'flex-row-reverse' : ''}`}>
                  {msg.sender === 'bot' ? (
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl mt-0.5"
                      style={{
                        backgroundColor: 'var(--accent-soft)',
                        border: '1px solid var(--accent-border)',
                        color: 'var(--accent)',
                      }}
                    >
                      <TattvaLogo size={18} />
                    </span>
                  ) : null}

                  <div className="space-y-2 min-w-0">
                    <div
                      className="rounded-2xl px-5 py-3.5"
                      style={{
                        backgroundColor: msg.sender === 'user' ? 'var(--surface-hover)' : 'var(--surface-inset)',
                        border: `1px solid ${msg.sender === 'user' ? 'var(--border-strong)' : 'var(--border)'}`,
                      }}
                    >
                      <div className="tattva-prose text-sm">
                        <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
                          {msg.text}
                        </ReactMarkdown>
                      </div>
                    </div>

                    {msg.sender === 'bot' && msg.citations && msg.citations.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 pl-1">
                        {msg.citations.map((cite, i) => (
                          <span
                            key={i}
                            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[10px] border border-border bg-surface text-ink-muted"
                          >
                            <span className="truncate max-w-[140px]">{cite.filename}</span>
                            <span className="text-accent">p.{cite.page_number}</span>
                            <span className="text-ink-subtle">{cite.similarity}%</span>
                          </span>
                        ))}
                      </div>
                    )}

                    <p
                      className={`px-1 font-mono text-[9px] uppercase tracking-wider text-ink-subtle ${
                        msg.sender === 'user' ? 'text-right' : ''
                      }`}
                    >
                      {msg.timestamp}
                    </p>
                  </div>
                </div>
              </div>
            ))}

            {querying && (
              <div className="flex items-start gap-3 max-w-md">
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    border: '1px solid var(--accent-border)',
                    color: 'var(--accent)',
                  }}
                >
                  <Sparkles className="h-3.5 w-3.5 animate-pulse" />
                </span>
                <div className="folio-inset rounded-2xl px-5 py-4 space-y-2.5 w-full">
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
                    Consulting course index…
                  </p>
                  <div className="h-3 w-11/12 rounded skeleton" />
                  <div className="h-3 w-3/4 rounded skeleton" />
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Minimal Floating Composer */}
          <form
            onSubmit={handleSendMessage}
            className="p-4 flex items-center gap-2.5"
            style={{
              borderTop: '1px solid var(--border)',
              backgroundColor: 'var(--surface-inset)',
            }}
          >
            <input
              type="text"
              placeholder={
                selectedSubject
                  ? `Ask a question from ${selectedSubject.name}…`
                  : 'Select a course syllabus first'
              }
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              disabled={querying || !selectedSubject}
              className="folio-input flex-1 rounded-xl px-4 py-3 text-sm disabled:opacity-50"
              required
            />
            <button
              type="submit"
              disabled={querying || !inputText.trim() || !selectedSubject}
              aria-label="Send question"
              className="folio-btn-accent rounded-xl p-3 flex items-center justify-center disabled:opacity-40 cursor-pointer"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      </BlurFade>
    </div>
  );
}
