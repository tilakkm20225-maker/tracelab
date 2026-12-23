import { useEffect, useState } from 'react';
import {
  Globe,
  Save,
  ShieldPlus,
  Bot,
  AlertCircle,
  CheckCircle2,
  Info,
} from 'lucide-react';
import { SeverityText } from './SeverityText';
import type {
  AnalysisFinding,
  AssessmentResult,
  SimulatedTarget,
  Severity,
} from '../types';

interface HeaderAnalyzerViewProps {
  onSaveAssessment: (result: AssessmentResult) => Promise<void>;
  onCreateFinding: (prefill: {
    title: string;
    description: string;
    severity: Severity;
    asset: string;
    cvssScore: number;
    cwe: string;
    remediation: string;
  }) => void;
  onAskAssistant: (prompt: string) => void;
}

const SAMPLE_MANUAL_HEADERS = `HTTP/1.1 200 OK
Content-Type: text/html; charset=utf-8
Content-Security-Policy: default-src 'self' 'unsafe-inline';
Strict-Transport-Security: max-age=86400
X-Frame-Options: SAMEORIGIN
Referrer-Policy: no-referrer-when-downgrade`;

export function HeaderAnalyzerView({
  onSaveAssessment,
  onCreateFinding,
  onAskAssistant,
}: HeaderAnalyzerViewProps) {
  const [mode, setMode] = useState<'simulated' | 'manual'>('simulated');
  const [targets, setTargets] = useState<SimulatedTarget[]>([]);
  const [selectedTargetId, setSelectedTargetId] = useState('');
  const [targetLabel, setTargetLabel] = useState('my-staging-app.local');
  const [rawHeaders, setRawHeaders] = useState(SAMPLE_MANUAL_HEADERS);
  const [result, setResult] = useState<AssessmentResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/targets/headers')
      .then((r) => r.json())
      .then((data: { targets?: SimulatedTarget[] }) => {
        if (!active || !data.targets) return;
        setTargets(data.targets);
        if (data.targets.length > 0) {
          setSelectedTargetId(data.targets[0].id);
        }
      })
      .catch(() => {
        if (active) setError('Could not load simulated lab targets from backend.');
      });
    return () => {
      active = false;
    };
  }, []);

  const selectedTarget = targets.find((t) => t.id === selectedTargetId);

  const runAnalysis = async () => {
    setLoading(true);
    setError(null);
    setSavedNotice(false);
    try {
      const response = await fetch('/api/analyze/headers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          mode === 'simulated'
            ? { mode: 'simulated', targetId: selectedTargetId }
            : { mode: 'manual', targetLabel, rawHeaders },
        ),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Header analysis failed.');
      }
      setResult(data.result as AssessmentResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to analyze headers.');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!result) return;
    setSaving(true);
    setError(null);
    try {
      await onSaveAssessment(result);
      setSavedNotice(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save assessment.');
    } finally {
      setSaving(false);
    }
  };

  const promoteFinding = (f: AnalysisFinding) => {
    if (!result) return;
    const sev: Severity =
      f.severity === 'Critical' || f.severity === 'High' || f.severity === 'Medium' || f.severity === 'Low'
        ? f.severity
        : 'Low';
    const cvss = sev === 'Critical' ? 8.8 : sev === 'High' ? 7.2 : sev === 'Medium' ? 5.1 : 3.2;
    onCreateFinding({
      title: `${f.name} Misconfiguration`,
      description: `${f.message} Observed value: ${f.value}`,
      severity: sev,
      asset: result.target,
      cvssScore: cvss,
      cwe: f.id === 'csp' ? 'CWE-693' : f.id === 'hsts' ? 'CWE-319' : f.id === 'x-frame-options' ? 'CWE-1021' : 'CWE-16',
      remediation: f.recommendation,
    });
  };

  return (
    <div className="space-y-6 view-enter">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
            HTTP Security Header Analyzer
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Audit CSP, HSTS, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, and Permissions-Policy safely offline.
          </p>
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-[#0F1623] border border-slate-800 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setMode('simulated')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'simulated' ? 'bg-[#192234] text-slate-100' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Simulated Lab Targets
          </button>
          <button
            type="button"
            onClick={() => setMode('manual')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'manual' ? 'bg-[#192234] text-slate-100' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Paste Raw Headers
          </button>
        </div>

        <p className="inline-flex items-center gap-1.5 text-xs text-slate-400">
          <Info className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
          No live network scanning performed — safe local evaluation only.
        </p>
      </div>

      {/* Input Panel */}
      <div className="bg-[#0F1623] border border-slate-800/80 rounded-xl p-6 space-y-5">
        {mode === 'simulated' ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
              {targets.map((t) => {
                const active = t.id === selectedTargetId;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setSelectedTargetId(t.id);
                      setResult(null);
                      setSavedNotice(false);
                    }}
                    className={`text-left p-4 rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#141C2B] border-cyan-500/70'
                        : 'bg-[#0C121D] border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="text-sm font-medium text-slate-100">{t.label}</div>
                    <div className="text-xs font-mono text-cyan-400/90 mt-0.5 truncate">{t.hostname}</div>
                    <div className="text-xs text-slate-500 mt-2 line-clamp-2">{t.description}</div>
                  </button>
                );
              })}
            </div>

            {selectedTarget && (
              <div className="bg-[#090D16] border border-slate-800/80 rounded-lg p-4">
                <div className="text-xs text-slate-400 mb-2">
                  Simulated HTTP Response Headers · <span className="font-mono text-slate-300">{selectedTarget.environment}</span>
                </div>
                <pre className="text-xs font-mono text-slate-300 overflow-x-auto leading-relaxed whitespace-pre-wrap">
                  {selectedTarget.rawHeaders}
                </pre>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <label htmlFor="header-target-label" className="block text-xs font-medium text-slate-300 mb-1.5">
                Target Label / Environment
              </label>
              <input
                id="header-target-label"
                type="text"
                value={targetLabel}
                onChange={(e) => setTargetLabel(e.target.value)}
                placeholder="e.g. staging.myapp.internal"
                className="w-full max-w-md px-3 py-2 text-sm font-mono bg-[#090D16] border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
              />
            </div>
            <div>
              <label htmlFor="raw-headers-input" className="block text-xs font-medium text-slate-300 mb-1.5">
                Raw HTTP Response Headers (or JSON object)
              </label>
              <textarea
                id="raw-headers-input"
                rows={8}
                value={rawHeaders}
                onChange={(e) => setRawHeaders(e.target.value)}
                placeholder={'Content-Security-Policy: default-src \'self\'\nStrict-Transport-Security: max-age=31536000; includeSubDomains'}
                className="w-full px-3.5 py-3 text-xs font-mono bg-[#090D16] border border-slate-800 rounded-lg text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500 leading-relaxed"
              />
            </div>
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2.5 text-xs text-red-300 bg-red-950/30 border border-red-900/60 rounded-lg p-3">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-400 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={runAnalysis}
            disabled={loading || (mode === 'simulated' && !selectedTargetId)}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-cyan-600 hover:bg-cyan-500 disabled:opacity-60 text-white rounded-lg transition-colors cursor-pointer"
          >
            <Globe className="w-4 h-4" />
            {loading ? 'Analyzing...' : 'Analyze Headers'}
          </button>
        </div>
      </div>

      {/* Results Panel */}
      {result && (
        <div className="bg-[#0F1623] border border-slate-800/80 rounded-xl p-6 space-y-6 view-enter">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-5">
            <div>
              <p className="text-xs text-slate-400">
                Analysis Result · <span className="font-mono text-slate-200">{result.target}</span>
              </p>
              <div className="flex items-baseline gap-4 mt-2">
                <span className="text-4xl font-semibold font-mono tabular-nums text-slate-50">
                  {result.score}
                  <span className="text-lg text-slate-500">/100</span>
                </span>
                <span className="text-lg font-semibold text-cyan-400">Grade {result.grade}</span>
                <SeverityText severity={result.riskLevel} />
              </div>
              <p className="text-xs text-slate-400 mt-2">{result.summary}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleSave}
                disabled={saving || savedNotice}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-[#141C2B] hover:bg-[#192234] border border-slate-700 text-slate-100 rounded-lg transition-colors cursor-pointer disabled:opacity-70"
              >
                {savedNotice ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    Saved to History
                  </>
                ) : (
                  <>
                    <Save className="w-3.5 h-3.5 text-cyan-400" />
                    {saving ? 'Saving...' : 'Save Assessment'}
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() =>
                  onAskAssistant(
                    `Help me harden the HTTP security headers for ${result.target}. Current score: ${result.score}/100 (${result.grade}). Key findings: ${result.findings.filter((f) => f.status !== 'pass').map((f) => `${f.name}: ${f.value}`).join('; ')}. Provide copy-ready Nginx and Express configuration examples.`,
                  )
                }
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg transition-colors cursor-pointer"
              >
                <Bot className="w-3.5 h-3.5" />
                Ask AI to Harden
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-800 text-xs text-slate-400">
                  <th className="py-2.5 pr-4 font-medium">Header / Check</th>
                  <th className="py-2.5 px-3 font-medium">Status</th>
                  <th className="py-2.5 px-3 font-medium">Observed Value &amp; Guidance</th>
                  <th className="py-2.5 pl-3 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {result.findings.map((f) => (
                  <tr key={f.id} className="align-top">
                    <td className="py-4 pr-4 font-medium text-slate-100 whitespace-nowrap">
                      {f.name}
                    </td>
                    <td className="py-4 px-3 whitespace-nowrap">
                      <SeverityText severity={f.severity} />
                    </td>
                    <td className="py-4 px-3 space-y-1 max-w-xl">
                      <div className="font-mono text-xs text-slate-300 break-all">{f.value}</div>
                      <p className="text-xs text-slate-400 leading-relaxed">{f.message}</p>
                      <p className="text-xs text-cyan-300/90 leading-relaxed">
                        Recommendation: {f.recommendation}
                      </p>
                    </td>
                    <td className="py-4 pl-3 text-right whitespace-nowrap">
                      {f.status !== 'pass' && (
                        <button
                          type="button"
                          onClick={() => promoteFinding(f)}
                          className="inline-flex items-center gap-1.5 text-xs text-cyan-400 hover:text-cyan-300 font-medium cursor-pointer"
                        >
                          <ShieldPlus className="w-3.5 h-3.5" />
                          Log Finding
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
