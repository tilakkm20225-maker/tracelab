import { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Download,
  Edit2,
  Trash2,
  X,
  ShieldAlert,
  AlertCircle,
} from 'lucide-react';
import { formatTimestamp, type VulnerabilityInput } from '../lib/data';
import { SeverityText, StatusText, severityWeight } from './SeverityText';
import type { Severity, VulnStatus, Vulnerability } from '../types';

export interface FindingPrefill {
  title: string;
  description: string;
  severity: Severity;
  asset: string;
  cvssScore: number;
  cwe: string;
  remediation: string;
}

interface VulnerabilitiesViewProps {
  vulnerabilities: Vulnerability[];
  loading: boolean;
  prefill: FindingPrefill | null;
  onClearPrefill: () => void;
  onCreate: (input: VulnerabilityInput) => Promise<void>;
  onUpdate: (id: string, input: VulnerabilityInput) => Promise<void>;
  onStatusChange: (id: string, status: VulnStatus) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

const EMPTY_FORM: VulnerabilityInput = {
  title: '',
  description: '',
  severity: 'High',
  status: 'Open',
  asset: '',
  cvssScore: 7.0,
  cwe: '',
  remediation: '',
};

export function VulnerabilitiesView({
  vulnerabilities,
  loading,
  prefill,
  onClearPrefill,
  onCreate,
  onUpdate,
  onStatusChange,
  onDelete,
}: VulnerabilitiesViewProps) {
  const [sevFilter, setSevFilter] = useState<'All' | Severity>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | VulnStatus>('All');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Vulnerability | null>(null);
  const [form, setForm] = useState<VulnerabilityInput>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (prefill) {
      setEditing(null);
      setForm({
        ...prefill,
        status: 'Open',
      });
      setFormError(null);
      setModalOpen(true);
      onClearPrefill();
    }
  }, [prefill, onClearPrefill]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vulnerabilities
      .filter((v) => {
        if (sevFilter !== 'All' && v.severity !== sevFilter) return false;
        if (statusFilter !== 'All' && v.status !== statusFilter) return false;
        if (!q) return true;
        return (
          v.title.toLowerCase().includes(q) ||
          v.asset.toLowerCase().includes(q) ||
          v.cwe.toLowerCase().includes(q) ||
          v.description.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => severityWeight(b.severity) - severityWeight(a.severity));
  }, [vulnerabilities, sevFilter, statusFilter, search]);

  const openNewModal = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (v: Vulnerability) => {
    setEditing(v);
    setForm({
      title: v.title,
      description: v.description,
      severity: v.severity,
      status: v.status,
      asset: v.asset,
      cvssScore: v.cvssScore,
      cwe: v.cwe,
      remediation: v.remediation,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      if (editing) {
        await onUpdate(editing.id, form);
      } else {
        await onCreate(form);
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Please check all fields and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const exportCsv = () => {
    const header = ['Title', 'Severity', 'Status', 'CVSS', 'CWE', 'Asset', 'Remediation'];
    const escape = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;
    const rows = filtered.map((v) =>
      [v.title, v.severity, v.status, v.cvssScore, v.cwe, v.asset, v.remediation]
        .map(escape)
        .join(','),
    );
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tracelab-vulnerabilities-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 view-enter">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
            Vulnerability Management
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Track security findings by severity, CVSS score, asset, and remediation status.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          {filtered.length > 0 && (
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-200 bg-[#0F1623] hover:bg-[#192234] border border-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          )}
          <button
            type="button"
            onClick={openNewModal}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Vulnerability
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-[#0F1623] border border-slate-800 rounded-lg">
            {(['All', 'Critical', 'High', 'Medium', 'Low'] as const).map((sev) => (
              <button
                key={sev}
                type="button"
                onClick={() => setSevFilter(sev)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  sevFilter === sev
                    ? 'bg-[#192234] text-slate-100'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {sev}
              </button>
            ))}
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'All' | VulnStatus)}
            aria-label="Filter by status"
            className="px-3 py-2 text-xs bg-[#0F1623] border border-slate-800 rounded-lg text-slate-200 focus:outline-none focus:border-cyan-500"
          >
            <option value="All">All Statuses</option>
            <option value="Open">Open</option>
            <option value="In Progress">In Progress</option>
            <option value="Resolved">Resolved</option>
            <option value="Accepted">Accepted</option>
          </select>
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search title, asset, CWE..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-[#0F1623] border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
          />
        </div>
      </div>

      {/* Findings Table */}
      <div className="bg-[#0F1623] border border-slate-800/80 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-400">Loading vulnerabilities...</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <ShieldAlert className="w-7 h-7 text-slate-600 mx-auto mb-3" />
            <p className="text-sm font-medium text-slate-300">No vulnerabilities match your filter</p>
            <p className="text-xs text-slate-500 mt-1 mb-5">
              Log a new finding manually or promote one from an HTTP Header or URL analysis.
            </p>
            <button
              type="button"
              onClick={openNewModal}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Log First Vulnerability
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-800 text-xs text-slate-400 bg-[#0C121D]">
                  <th className="py-3 px-5 font-medium">Finding</th>
                  <th className="py-3 px-3 font-medium">Severity</th>
                  <th className="py-3 px-3 font-medium text-right">CVSS</th>
                  <th className="py-3 px-3 font-medium">Asset</th>
                  <th className="py-3 px-3 font-medium">Status</th>
                  <th className="py-3 px-3 font-medium text-right">Logged</th>
                  <th className="py-3 px-5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filtered.map((v) => (
                  <tr key={v.id} className="hover:bg-[#141C2B]/60 transition-colors align-top">
                    <td className="py-3.5 px-5 max-w-md">
                      <div className="font-medium text-slate-100">{v.title}</div>
                      <div className="text-xs text-slate-400 mt-0.5 line-clamp-1">
                        {v.cwe ? `${v.cwe} · ` : ''}
                        {v.description}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <SeverityText severity={v.severity} />
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums text-xs text-slate-200 whitespace-nowrap">
                      {v.cvssScore.toFixed(1)}
                    </td>
                    <td className="py-3.5 px-3 font-mono text-xs text-slate-300 max-w-[180px] truncate">
                      {v.asset}
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <StatusText status={v.status} />
                        <select
                          aria-label={`Change status for ${v.title}`}
                          value={v.status}
                          onChange={(e) => void onStatusChange(v.id, e.target.value as VulnStatus)}
                          className="bg-[#090D16] border border-slate-800 rounded px-1.5 py-0.5 text-[11px] text-slate-300 focus:outline-none focus:border-cyan-500 cursor-pointer"
                        >
                          <option value="Open">Open</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Resolved">Resolved</option>
                          <option value="Accepted">Accepted</option>
                        </select>
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-right text-xs text-slate-500 whitespace-nowrap">
                      {formatTimestamp(v.createdAt)}
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(v)}
                          className="p-1.5 text-slate-400 hover:text-cyan-400 transition-colors cursor-pointer"
                          title="Edit finding"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDelete(v.id)}
                          className="p-1.5 text-slate-400 hover:text-red-400 transition-colors cursor-pointer"
                          title="Delete finding"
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

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-[#0F1623] border border-slate-800 rounded-xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-5">
              <h2 className="text-lg font-semibold text-slate-100">
                {editing ? 'Edit Vulnerability' : 'Log New Vulnerability'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Finding Title *
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g., Missing Strict-Transport-Security Header"
                  className="w-full px-3 py-2 text-sm bg-[#090D16] border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Severity</label>
                  <select
                    value={form.severity}
                    onChange={(e) => setForm({ ...form, severity: e.target.value as Severity })}
                    className="w-full px-3 py-2 text-sm bg-[#090D16] border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-cyan-500"
                  >
                    <option value="Critical">Critical</option>
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as VulnStatus })}
                    className="w-full px-3 py-2 text-sm bg-[#090D16] border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-cyan-500"
                  >
                    <option value="Open">Open</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Resolved">Resolved</option>
                    <option value="Accepted">Accepted</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    CVSS (0–10)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={10}
                    step={0.1}
                    value={form.cvssScore}
                    onChange={(e) => setForm({ ...form, cvssScore: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm font-mono bg-[#090D16] border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-cyan-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">CWE</label>
                  <input
                    type="text"
                    value={form.cwe}
                    onChange={(e) => setForm({ ...form, cwe: e.target.value })}
                    placeholder="CWE-693"
                    className="w-full px-3 py-2 text-sm font-mono bg-[#090D16] border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-cyan-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Affected Asset *
                </label>
                <input
                  type="text"
                  required
                  value={form.asset}
                  onChange={(e) => setForm({ ...form, asset: e.target.value })}
                  placeholder="shop.lab.tracelab.local"
                  className="w-full px-3 py-2 text-sm font-mono bg-[#090D16] border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Technical Description *
                </label>
                <textarea
                  rows={3}
                  required
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Describe the weakness, evidence observed, and security impact..."
                  className="w-full px-3 py-2 text-sm bg-[#090D16] border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Remediation Guidance *
                </label>
                <textarea
                  rows={3}
                  required
                  value={form.remediation}
                  onChange={(e) => setForm({ ...form, remediation: e.target.value })}
                  placeholder="Recommended fix, configuration change, or verification steps..."
                  className="w-full px-3 py-2 text-sm bg-[#090D16] border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </div>

              {formError && (
                <div className="flex items-start gap-2 text-xs text-red-300 bg-red-950/30 border border-red-900/60 rounded-lg p-3">
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-300 hover:text-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 text-xs font-medium bg-cyan-600 hover:bg-cyan-500 disabled:opacity-60 text-white rounded-lg cursor-pointer"
                >
                  {submitting ? 'Saving...' : editing ? 'Save Changes' : 'Create Finding'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
