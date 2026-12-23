import { useMemo, useState } from 'react';
import {
  Search,
  Trash2,
  X,
  Bot,
  History,
  ChevronRight,
} from 'lucide-react';
import { formatDateTime } from '../lib/data';
import { SeverityText } from './SeverityText';
import type { AssessmentRecord } from '../types';

interface HistoryViewProps {
  assessments: AssessmentRecord[];
  loading: boolean;
  onDelete: (id: string) => Promise<void>;
  onAskAssistant: (prompt: string) => void;
}

export function HistoryView({
  assessments,
  loading,
  onDelete,
  onAskAssistant,
}: HistoryViewProps) {
  const [typeFilter, setTypeFilter] = useState<'all' | 'header' | 'url'>('all');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<AssessmentRecord | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assessments.filter((a) => {
      if (typeFilter !== 'all' && a.type !== typeFilter) return false;
      if (!q) return true;
      return (
        a.target.toLowerCase().includes(q) ||
        a.summary.toLowerCase().includes(q) ||
        a.riskLevel.toLowerCase().includes(q)
      );
    });
  }, [assessments, typeFilter, search]);

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await onDelete(id);
      if (selected?.id === id) setSelected(null);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6 view-enter">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-50">Assessment History</h1>
        <p className="text-sm text-slate-400 mt-1">
          Every HTTP header and URL security check saved to your Firestore workspace.
        </p>
      </div>

      {/* Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 p-1 bg-[#0F1623] border border-slate-800 rounded-lg self-start">
          {(
            [
              { id: 'all', label: 'All Checks' },
              { id: 'header', label: 'HTTP Headers' },
              { id: 'url', label: 'URL Risk' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setTypeFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                typeFilter === tab.id
                  ? 'bg-[#192234] text-slate-100'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter targets or risk level..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-[#0F1623] border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-[#0F1623] border border-slate-800/80 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-400">Loading saved assessments...</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <History className="w-7 h-7 text-slate-600 mx-auto mb-3" />
            <p className="text-sm font-medium text-slate-300">No matching assessments found</p>
            <p className="text-xs text-slate-500 mt-1">
              Run an assessment from the HTTP Header or URL Analyzer and save the result.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-800 text-xs text-slate-400 bg-[#0C121D]">
                  <th className="py-3 px-5 font-medium">Target</th>
                  <th className="py-3 px-3 font-medium">Type</th>
                  <th className="py-3 px-3 font-medium">Mode</th>
                  <th className="py-3 px-3 font-medium">Risk Level</th>
                  <th className="py-3 px-3 font-medium text-right">Score</th>
                  <th className="py-3 px-3 font-medium text-right">Saved</th>
                  <th className="py-3 px-5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filtered.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-[#141C2B]/70 transition-colors cursor-pointer"
                    onClick={() => setSelected(item)}
                  >
                    <td className="py-3.5 px-5 max-w-[300px]">
                      <div className="font-mono text-xs text-slate-200 truncate">{item.target}</div>
                      <div className="text-xs text-slate-500 truncate mt-0.5">{item.summary}</div>
                    </td>
                    <td className="py-3.5 px-3 text-xs text-slate-300 whitespace-nowrap">
                      {item.type === 'header' ? 'HTTP Headers' : 'URL Risk'}
                    </td>
                    <td className="py-3.5 px-3 text-xs text-slate-400 capitalize whitespace-nowrap">
                      {item.sourceMode}
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <SeverityText severity={item.riskLevel} />
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums text-xs text-slate-200 whitespace-nowrap">
                      {item.score}/100 · {item.grade}
                    </td>
                    <td className="py-3.5 px-3 text-right text-xs text-slate-500 whitespace-nowrap">
                      {formatDateTime(item.createdAt)}
                    </td>
                    <td
                      className="py-3.5 px-5 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelected(item)}
                          className="p-1.5 text-slate-400 hover:text-cyan-400 transition-colors cursor-pointer"
                          title="Inspect assessment"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === item.id}
                          onClick={() => handleDelete(item.id)}
                          className="p-1.5 text-slate-400 hover:text-red-400 transition-colors cursor-pointer disabled:opacity-50"
                          title="Delete record"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Inspection Slide-Over Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex justify-end"
          onClick={() => setSelected(null)}
        >
          <div
            className="w-full max-w-xl bg-[#0F1623] border-l border-slate-800 h-full overflow-y-auto p-6 space-y-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
              <div className="min-w-0">
                <p className="text-xs text-slate-400">
                  {selected.type === 'header' ? 'HTTP Header Assessment' : 'URL Risk Assessment'}
                  <span aria-hidden="true"> · </span>
                  {formatDateTime(selected.createdAt)}
                </p>
                <h2 className="text-base font-semibold font-mono text-slate-100 mt-1 break-all">
                  {selected.target}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-1.5 text-slate-400 hover:text-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center gap-6 text-sm">
              <div>
                <span className="text-xs text-slate-500 block">
                  {selected.type === 'header' ? 'Posture Score' : 'Risk Score'}
                </span>
                <span className="font-mono text-xl font-semibold text-slate-100 tabular-nums">
                  {selected.score}/100 ({selected.grade})
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Risk Rating</span>
                <div className="mt-1">
                  <SeverityText severity={selected.riskLevel} />
                </div>
              </div>
            </div>

            <p className="text-sm text-slate-300 leading-relaxed">{selected.summary}</p>

            <div className="space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Evaluated Findings ({selected.findings.length})
              </h3>
              <div className="divide-y divide-slate-800/80 border-t border-b border-slate-800/80">
                {selected.findings.map((f, idx) => (
                  <div key={`${f.id}-${idx}`} className="py-3.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-slate-100">{f.name}</span>
                      <SeverityText severity={f.severity} />
                    </div>
                    <p className="font-mono text-xs text-slate-400 break-all">{f.value}</p>
                    <p className="text-xs text-slate-300 leading-relaxed">{f.message}</p>
                    <p className="text-xs text-cyan-300/90 leading-relaxed">
                      Fix: {f.recommendation}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  onAskAssistant(
                    `Review this ${selected.type === 'header' ? 'HTTP Security Header' : 'URL Risk'} assessment for "${selected.target}" (Score: ${selected.score}/100, Risk: ${selected.riskLevel}). Summary: ${selected.summary}. Provide a prioritized remediation checklist.`,
                  );
                  setSelected(null);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg transition-colors cursor-pointer"
              >
                <Bot className="w-4 h-4" />
                Ask AI for Remediation Plan
              </button>
              <button
                type="button"
                onClick={() => handleDelete(selected.id)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-red-400 hover:bg-red-950/40 border border-slate-800 rounded-lg transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
