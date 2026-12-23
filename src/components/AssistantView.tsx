import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Send, Bot, Trash2, AlertCircle, User } from 'lucide-react';
import type { AssessmentRecord, Vulnerability } from '../types';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

interface AssistantViewProps {
  vulnerabilities: Vulnerability[];
  assessments: AssessmentRecord[];
  pendingPrompt: string | null;
  onClearPendingPrompt: () => void;
}

const STARTER_PROMPTS = [
  'Explain how to harden Content-Security-Policy without breaking React apps.',
  'How do I tell if a URL with subdomains and query params is a phishing attempt?',
  'Summarize my current open vulnerabilities and prioritize remediation order.',
  'Write an Express middleware snippet setting secure HTTP response headers.',
];

export function AssistantView({
  vulnerabilities,
  assessments,
  pendingPrompt,
  onClearPendingPrompt,
}: AssistantViewProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [includeContext, setIncludeContext] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  const buildContext = () => {
    if (!includeContext) return undefined;
    const open = vulnerabilities.filter((v) => v.status === 'Open' || v.status === 'In Progress');
    const vulnSummary = open.length
      ? open
          .slice(0, 8)
          .map((v) => `- [${v.severity}] ${v.title} on ${v.asset} (${v.status}, CVSS ${v.cvssScore})`)
          .join('\n')
      : 'No open vulnerabilities logged.';
    const asmSummary = assessments.length
      ? assessments
          .slice(0, 4)
          .map((a) => `- ${a.type.toUpperCase()} check on ${a.target}: score ${a.score}/100 (${a.riskLevel})`)
          .join('\n')
      : 'No saved assessments yet.';
    return `Open Vulnerabilities (${open.length} total):\n${vulnSummary}\n\nRecent Assessments (${assessments.length} total):\n${asmSummary}`;
  };

  const sendMessage = async (textOverride?: string) => {
    const content = (textOverride ?? input).trim();
    if (!content || loading) return;
    setError(null);
    const nextMessages: Message[] = [...messages, { role: 'user', content }];
    setMessages(nextMessages);
    setInput('');
    setLoading(true);

    try {
      const response = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextMessages,
          contextSummary: buildContext(),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'AI assistant failed to respond.');
      }
      setMessages([...nextMessages, { role: 'assistant', content: data.reply }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach AI assistant.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (pendingPrompt) {
      onClearPendingPrompt();
      void sendMessage(pendingPrompt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingPrompt]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  return (
    <div className="flex flex-col h-[calc(100vh-8.5rem)] min-h-[520px] view-enter">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 shrink-0">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
            AI Cybersecurity Assistant
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Defensive guidance powered by Gemini via TraceLab&apos;s server endpoint.
          </p>
        </div>

        <div className="flex items-center gap-4">
          <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={includeContext}
              onChange={(e) => setIncludeContext(e.target.checked)}
              className="accent-cyan-500"
            />
            Share workspace context
          </label>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setMessages([]);
                setError(null);
              }}
              className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Chat Viewport */}
      <div className="flex-1 overflow-y-auto bg-[#0F1623] border border-slate-800/80 rounded-xl p-5 sm:p-6 space-y-6">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center max-w-xl mx-auto py-8">
            <div className="w-11 h-11 rounded-xl bg-[#141C2B] border border-slate-800 flex items-center justify-center mb-4">
              <Bot className="w-5 h-5 text-cyan-400" />
            </div>
            <h2 className="text-base font-semibold text-slate-100">
              Ask a defensive security question
            </h2>
            <p className="text-xs text-slate-400 mt-1.5 mb-6 leading-relaxed">
              Get practical remediation steps, header policies, OWASP guidance, or help interpreting your saved assessments.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full text-left">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void sendMessage(prompt)}
                  className="p-3.5 text-xs text-slate-300 bg-[#090D16] hover:bg-[#141C2B] border border-slate-800 hover:border-slate-700 rounded-lg transition-colors cursor-pointer leading-relaxed"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex items-start gap-3 ${msg.role === 'user' ? 'justify-end' : ''}`}
            >
              {msg.role === 'assistant' && (
                <div className="w-7 h-7 rounded-lg bg-[#141C2B] border border-slate-800 flex items-center justify-center shrink-0 mt-0.5">
                  <Bot className="w-4 h-4 text-cyan-400" />
                </div>
              )}
              <div
                className={`max-w-3xl rounded-xl px-4 py-3 text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-cyan-700/30 border border-cyan-600/40 text-slate-100'
                    : 'bg-[#090D16] border border-slate-800 text-slate-200'
                }`}
              >
                {msg.role === 'assistant' ? (
                  <div className="space-y-3 [&_h1]:text-base [&_h1]:font-semibold [&_h2]:text-sm [&_h2]:font-semibold [&_h3]:text-sm [&_h3]:font-semibold [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:my-1 [&_code]:font-mono [&_code]:text-xs [&_code]:text-cyan-300 [&_pre]:bg-[#0F1623] [&_pre]:border [&_pre]:border-slate-800 [&_pre]:rounded-lg [&_pre]:p-3 [&_pre]:overflow-x-auto [&_strong]:text-slate-50 [&_table]:w-full [&_table]:text-xs [&_th]:text-left [&_th]:border-b [&_th]:border-slate-800 [&_th]:py-1.5 [&_td]:py-1.5 [&_td]:border-b [&_td]:border-slate-800/60">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.content}</ReactMarkdown>
                  </div>
                ) : (
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                )}
              </div>
              {msg.role === 'user' && (
                <div className="w-7 h-7 rounded-lg bg-[#141C2B] border border-slate-800 flex items-center justify-center shrink-0 mt-0.5">
                  <User className="w-4 h-4 text-slate-300" />
                </div>
              )}
            </div>
          ))
        )}

        {loading && (
          <div className="flex items-center gap-3 text-xs text-slate-400">
            <div className="w-7 h-7 rounded-lg bg-[#141C2B] border border-slate-800 flex items-center justify-center shrink-0">
              <Bot className="w-4 h-4 text-cyan-400" />
            </div>
            <span>Analyzing request...</span>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {error && (
        <div className="mt-3 flex items-start gap-2 text-xs text-red-300 bg-red-950/30 border border-red-900/60 rounded-lg p-3 shrink-0">
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage();
        }}
        className="mt-3 flex gap-2.5 shrink-0"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={loading}
          placeholder="Ask about CSP policies, OWASP risks, remediation steps..."
          className="flex-1 px-4 py-3 text-sm bg-[#0F1623] border border-slate-800 rounded-xl text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white rounded-xl transition-colors cursor-pointer shrink-0"
        >
          <Send className="w-4 h-4" />
          <span className="hidden sm:inline">Send</span>
        </button>
      </form>
    </div>
  );
}
