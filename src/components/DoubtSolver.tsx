import React, { useState, useRef, useEffect } from 'react';
import { Send, Sparkles } from 'lucide-react';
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

const STARTER_PROMPTS = [
  'Summarize the most important concept in this course.',
  'Walk me through a common 10-mark derivation step by step.',
  'Quiz me with a quick Socratic question.',
];

export default function DoubtSolver({ selectedSubject }: DoubtSolverProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [querying, setQuerying] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, querying]);

  const sendQuery = async (text: string) => {
    if (!text.trim() || !selectedSubject || querying) return;
    const userText = text.trim();
    setInputText('');

    setMessages((prev) => [
      ...prev,
      {
        id: `usr-${Date.now()}`,
        sender: 'user',
        text: userText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
    setQuerying(true);

    try {
      const res = await fetch('/api/query-doubt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subjectId: selectedSubject.id, question: userText }),
      });
      if (res.ok) {
        const data = await res.json();
        setMessages((prev) => [
          ...prev,
          {
            id: `bot-${Date.now()}`,
            sender: 'bot',
            text: data.answer,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            citations: data.citations,
          },
        ]);
      } else {
        throw new Error(await res.text());
      }
    } catch (e: any) {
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendQuery(inputText);
  };

  return (
    <div id="doubt-solver" className="mx-auto max-w-[800px] flex flex-col gap-5 min-h-[68vh]">
      <BlurFade delay={0.02}>
        <div className="folio-card rounded-3xl flex flex-col min-h-[64vh] max-h-[74vh] overflow-hidden">
          {/* Calm Header */}
          <div className="px-6 py-4 flex items-center justify-between gap-3" style={{ borderBottom: '1px solid var(--border)' }}>
            <div className="flex items-center gap-2.5">
              <span className="text-accent"><TattvaLogo size={22} /></span>
              <span className="font-serif text-xl font-medium text-ink">Socratic Tutor</span>
            </div>
            <span className="font-mono text-[11px] text-ink-muted truncate max-w-[220px]">
              {selectedSubject ? `${selectedSubject.code} · Cited only` : 'No subject'}
            </span>
          </div>

          {/* Conversation Stream */}
          <div className="flex-1 overflow-y-auto px-6 py-7 space-y-6">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center gap-6 py-10">
                <div className="space-y-2 max-w-md">
                  <h2 className="font-serif text-3xl sm:text-4xl font-medium text-ink">
                    What would you like to understand?
                  </h2>
                  <p className="text-sm text-ink-muted leading-relaxed">
                    Answers stay strictly grounded in your uploaded textbooks, citing exact pages and asking reflective check-in questions.
                  </p>
                </div>

                <div className="flex flex-wrap justify-center gap-2 max-w-xl">
                  {STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => sendQuery(prompt)}
                      disabled={!selectedSubject}
                      className="folio-btn-ghost rounded-full px-4 py-2 text-xs sm:text-sm disabled:opacity-45 cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div key={msg.id} className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}>
                  <div className="max-w-2xl space-y-2">
                    <div
                      className="rounded-2xl px-5 py-3.5"
                      style={{
                        backgroundColor: msg.sender === 'user' ? 'var(--accent-soft)' : 'var(--surface-inset)',
                        border: `1px solid ${msg.sender === 'user' ? 'var(--accent-border)' : 'var(--border)'}`,
                      }}
                    >
                      <div className="tattva-prose text-sm">
                        <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
                          {msg.text}
                        </ReactMarkdown>
                      </div>
                    </div>

                    {msg.sender === 'bot' && msg.citations && msg.citations.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pl-1">
                        {msg.citations.map((c, i) => (
                          <span key={i} className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[10px] border border-border bg-surface text-ink-muted">
                            <span className="truncate max-w-[140px]">{c.filename}</span>
                            <span className="text-accent">p.{c.page_number}</span>
                            <span className="text-ink-subtle">{c.similarity}%</span>
                          </span>
                        ))}
                      </div>
                    )}

                    <p className={`px-1 font-mono text-[10px] text-ink-subtle ${msg.sender === 'user' ? 'text-right' : ''}`}>
                      {msg.timestamp}
                    </p>
                  </div>
                </div>
              ))
            )}

            {querying && (
              <div className="flex items-start gap-3 max-w-sm">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent-soft text-accent border border-accent-border shrink-0">
                  <Sparkles className="h-4 w-4 animate-pulse" />
                </span>
                <div className="folio-inset rounded-2xl px-4 py-3.5 w-full space-y-2">
                  <div className="h-3 w-5/6 rounded skeleton" />
                  <div className="h-3 w-2/3 rounded skeleton" />
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Floating Input Bar */}
          <form onSubmit={handleSubmit} className="p-4 flex items-center gap-2.5" style={{ borderTop: '1px solid var(--border)', backgroundColor: 'var(--surface-inset)' }}>
            <input
              type="text"
              placeholder={selectedSubject ? `Ask a doubt in ${selectedSubject.name}…` : 'Select a subject first'}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              disabled={querying || !selectedSubject}
              className="folio-input flex-1 rounded-full px-5 py-3 text-sm disabled:opacity-50"
              required
            />
            <button
              type="submit"
              disabled={querying || !inputText.trim() || !selectedSubject}
              aria-label="Send question"
              className="folio-btn-accent rounded-full h-11 w-11 flex items-center justify-center disabled:opacity-40 cursor-pointer shrink-0"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      </BlurFade>
    </div>
  );
}
