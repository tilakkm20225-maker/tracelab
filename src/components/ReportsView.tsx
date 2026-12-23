import { useMemo, useState } from 'react';
import {
  FileText,
  Download,
  Bot,
  Save,
  Trash2,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { exportVaptPdf } from '../lib/pdf';
import { formatTimestamp } from '../lib/data';
import { SeverityText, computeOverallRisk, severityWeight } from './SeverityText';
import type { UserProfile, VaptReport, Vulnerability } from '../types';

interface ReportsViewProps {
  profile: UserProfile | null;
  vulnerabilities: Vulnerability[];
  reports: VaptReport[];
  onSaveReport: (report: Omit<VaptReport, 'id' | 'ownerId' | 'createdAt'>) => Promise<void>;
  onDeleteReport: (id: string) => Promise<void>;
}

export function ReportsView({
  profile,
  vulnerabilities,
  reports,
  onSaveReport,
  onDeleteReport,
}: ReportsViewProps) {
  const [title, setTitle] = useState('Web Application VAPT Assessment Report');
  const [targetEnvironment, setTargetEnvironment] = useState('TraceLab Simulated Staging Environment');
  const [scope, setScope] = useState(
    'Defensive assessment covering HTTP security headers, static URL risk analysis, session cookie attributes, and tracked vulnerability triage.',
  );
  const [authorName, setAuthorName] = useState(profile?.displayName || 'Security Analyst');
  const [executiveSummary, setExecutiveSummary] = useState(
    'This report summarizes the security posture observed during the TraceLab defensive assessment cycle. Findings are prioritized by severity and CVSS score to help engineering teams remediate high-impact risks first and verify hardening controls.',
  );
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    vulnerabilities.map((v) => v.id),
  );
  const [draftingAi, setDraftingAi] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const selectedVulns = useMemo(
    () =>
      vulnerabilities
        .filter((v) => selectedIds.includes(v.id))
        .sort((a, b) => severityWeight(b.severity) - severityWeight(a.severity)),
    [vulnerabilities, selectedIds],
  );

  const counts = useMemo(
    () => ({
      critical: selectedVulns.filter((v) => v.severity === 'Critical').length,
      high: selectedVulns.filter((v) => v.severity === 'High').length,
      medium: selectedVulns.filter((v) => v.severity === 'Medium').length,
      low: selectedVulns.filter((v) => v.severity === 'Low').length,
    }),
    [selectedVulns],
  );

  const overallRisk = computeOverallRisk(counts);

  const toggleId = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleDraftWithAi = async () => {
    setDraftingAi(true);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch('/api/reports/executive-summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          targetEnvironment,
          scope,
          overallRisk,
          counts,
          topFindings: selectedVulns.slice(0, 12).map((v) => ({
            title: v.title,
            severity: v.severity,
            asset: v.asset,
          })),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not generate executive summary.');
      }
      setExecutiveSummary(data.executiveSummary);
      setNotice('Executive summary drafted using Gemini.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to draft executive summary.');
    } finally {
      setDraftingAi(false);
    }
  };

  const handleExportPdf = () => {
    setError(null);
    exportVaptPdf({
      title: title.trim() || 'VAPT Report',
      targetEnvironment: targetEnvironment.trim() || 'Target Environment',
      scope: scope.trim() || 'General security assessment scope.',
      executiveSummary: executiveSummary.trim() || 'Summary omitted.',
      authorName: authorName.trim() || profile?.displayName || 'Security Analyst',
      organization: profile?.organization || 'TraceLab Workspace',
      overallRisk,
      generatedDate: new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
      findings: selectedVulns,
    });
    setNotice('PDF report downloaded.');
  };

  const handleSaveAndExport = async () => {
    setError(null);
    setNotice(null);
    if (title.trim().length < 3 || executiveSummary.trim().length < 10) {
      setError('Please provide a report title and executive summary (at least 10 characters).');
      return;
    }
    setSaving(true);
    try {
      await onSaveReport({
        title: title.trim(),
        targetEnvironment: targetEnvironment.trim(),
        scope: scope.trim(),
        executiveSummary: executiveSummary.trim(),
        authorName: authorName.trim() || profile?.displayName || 'Security Analyst',
        overallRisk,
        findingCount: selectedVulns.length,
        criticalCount: counts.critical,
        highCount: counts.high,
        mediumCount: counts.medium,
        lowCount: counts.low,
        includedVulnIds: selectedVulns.map((v) => v.id),
      });
      handleExportPdf();
      setNotice('Report saved to Firestore and exported as PDF.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save report.');
    } finally {
      setSaving(false);
    }
  };

  const downloadSavedReport = (r: VaptReport) => {
    const matched = vulnerabilities.filter((v) => r.includedVulnIds.includes(v.id));
    exportVaptPdf({
      title: r.title,
      targetEnvironment: r.targetEnvironment,
      scope: r.scope,
      executiveSummary: r.executiveSummary,
      authorName: r.authorName,
      organization: profile?.organization || 'TraceLab Workspace',
      overallRisk: r.overallRisk,
      generatedDate: formatTimestamp(r.createdAt),
      findings: matched,
    });
  };

  return (
    <div className="space-y-8 view-enter">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
          VAPT Report Generator
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Assemble tracked vulnerabilities, draft an executive summary, save metadata, and export a formatted PDF report.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Builder Form */}
        <div className="xl:col-span-8 bg-[#0F1623] border border-slate-800/80 rounded-xl p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Report Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#090D16] border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-cyan-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Prepared By</label>
              <input
                type="text"
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#090D16] border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-cyan-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Target Environment</label>
            <input
              type="text"
              value={targetEnvironment}
              onChange={(e) => setTargetEnvironment(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#090D16] border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-cyan-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Scope &amp; Methodology</label>
            <textarea
              rows={2}
              value={scope}
              onChange={(e) => setScope(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#090D16] border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-cyan-500"
            />
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label className="text-xs font-medium text-slate-300">Executive Summary</label>
              <button
                type="button"
                onClick={handleDraftWithAi}
                disabled={draftingAi}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-400 hover:text-cyan-300 disabled:opacity-60 cursor-pointer"
              >
                <Bot className="w-3.5 h-3.5" />
                {draftingAi ? 'Drafting...' : 'Draft with Gemini'}
              </button>
            </div>
            <textarea
              rows={4}
              value={executiveSummary}
              onChange={(e) => setExecutiveSummary(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#090D16] border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-cyan-500 leading-relaxed"
            />
          </div>

          {/* Finding Selection */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-300">
                Include Vulnerabilities ({selectedIds.length} selected)
              </span>
              {vulnerabilities.length > 0 && (
                <div className="flex items-center gap-3 text-xs">
                  <button
                    type="button"
                    onClick={() => setSelectedIds(vulnerabilities.map((v) => v.id))}
                    className="text-cyan-400 hover:text-cyan-300 cursor-pointer"
                  >
                    Select all
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedIds([])}
                    className="text-slate-400 hover:text-slate-200 cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              )}
            </div>
            {vulnerabilities.length === 0 ? (
              <p className="text-xs text-slate-500 border border-dashed border-slate-800 rounded-lg p-4">
                No tracked vulnerabilities yet. You can still export a scope-only PDF or add findings first.
              </p>
            ) : (
              <div className="max-h-56 overflow-y-auto divide-y divide-slate-800/70 border border-slate-800 rounded-lg bg-[#090D16]">
                {vulnerabilities.map((v) => (
                  <label
                    key={v.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs hover:bg-[#141C2B] cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(v.id)}
                        onChange={() => toggleId(v.id)}
                        className="accent-cyan-500"
                      />
                      <span className="text-slate-200 truncate">{v.title}</span>
                    </div>
                    <SeverityText severity={v.severity} />
                  </label>
                ))}
              </div>
            )}
          </div>

          {error && (
            <div className="flex items-start gap-2 text-xs text-red-300 bg-red-950/30 border border-red-900/60 rounded-lg p-3">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
          {notice && (
            <div className="flex items-start gap-2 text-xs text-emerald-300 bg-emerald-950/30 border border-emerald-900/60 rounded-lg p-3">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{notice}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleSaveAndExport}
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium bg-cyan-600 hover:bg-cyan-500 disabled:opacity-60 text-white rounded-lg cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save & Export PDF'}
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium bg-[#141C2B] hover:bg-[#192234] border border-slate-700 text-slate-100 rounded-lg cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Download PDF Only
            </button>
          </div>
        </div>

        {/* Live Summary Preview */}
        <div className="xl:col-span-4 space-y-6">
          <div className="bg-[#0F1623] border border-slate-800/80 rounded-xl p-6 space-y-4">
            <h2 className="text-sm font-semibold text-slate-100">Report Posture Preview</h2>
            <div className="flex items-center justify-between text-sm pb-3 border-b border-slate-800">
              <span className="text-slate-400">Overall Rating</span>
              <SeverityText severity={overallRisk} />
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="bg-[#090D16] border border-slate-800/80 rounded-lg p-3">
                <div className="text-slate-500">Critical</div>
                <div className="text-xl font-semibold font-mono tabular-nums text-red-400 mt-1">{counts.critical}</div>
              </div>
              <div className="bg-[#090D16] border border-slate-800/80 rounded-lg p-3">
                <div className="text-slate-500">High</div>
                <div className="text-xl font-semibold font-mono tabular-nums text-orange-400 mt-1">{counts.high}</div>
              </div>
              <div className="bg-[#090D16] border border-slate-800/80 rounded-lg p-3">
                <div className="text-slate-500">Medium</div>
                <div className="text-xl font-semibold font-mono tabular-nums text-amber-400 mt-1">{counts.medium}</div>
              </div>
              <div className="bg-[#090D16] border border-slate-800/80 rounded-lg p-3">
                <div className="text-slate-500">Low</div>
                <div className="text-xl font-semibold font-mono tabular-nums text-sky-400 mt-1">{counts.low}</div>
              </div>
            </div>
          </div>

          <div className="bg-[#0F1623] border border-slate-800/80 rounded-xl p-6 space-y-4">
            <h2 className="text-sm font-semibold text-slate-100">Saved Report Archive</h2>
            {reports.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500">
                <FileText className="w-5 h-5 mx-auto mb-2 text-slate-600" />
                No reports saved yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-800/70">
                {reports.map((r) => (
                  <div key={r.id} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-200 truncate">{r.title}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {formatTimestamp(r.createdAt)} · {r.findingCount} findings · {r.overallRisk}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => downloadSavedReport(r)}
                        className="p-1.5 text-slate-400 hover:text-cyan-400 cursor-pointer"
                        title="Re-export PDF"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteReport(r.id)}
                        className="p-1.5 text-slate-400 hover:text-red-400 cursor-pointer"
                        title="Delete saved report"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
