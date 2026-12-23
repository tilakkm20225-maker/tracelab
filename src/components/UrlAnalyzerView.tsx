import { useState } from 'react';
import {
  Link2,
  Save,
  ShieldPlus,
  Bot,
  AlertCircle,
  CheckCircle2,
  Info,
} from 'lucide-react';
import { SeverityText } from './SeverityText';
import type { AnalysisFinding, AssessmentResult, Severity } from '../types';

interface UrlAnalyzerViewProps {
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

const SAMPLE_URLS = [
  {
    label: 'Simulated Phishing URL',
    url: 'http://secure-login.account-verify.xn--pypal-4ve.zip/billing?next=https://malicious.example/steal',
  },
  {
    label: 'Direct IP Admin Link',
    url: 'http://192.168.1.42:8080/admin/invoice.pdf.exe',
  },
  {
    label: 'Shortened Link',
    url: 'https://bit.ly/3xSampleTraceLab',
  },
  {
    label: 'Clean HTTPS Domain',
    url: 'https://docs.tracelab.example/security/headers',
  },
];

export function UrlAnalyzerView({
  onSaveAssessment,
  onCreateFinding,
  onAskAssistant,
}: UrlAnalyzerViewProps) {
  const [urlInput, setUrlInput] = useState(SAMPLE_URLS[0].url);
  const [result, setResult] = useState<AssessmentResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const inspectUrl = async (overrideUrl?: string) => {
    const target = (overrideUrl ?? urlInput).trim();
    if (!target) {
      setError('Enter a URL to inspect.');
      return;
    }
    setLoading(true);
    setError(null);
    setSavedNotice(false);
    try {
      const response = await fetch('/api/analyze/url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: target }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'URL inspection failed.');
      }
      setResult(data.result as AssessmentResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to inspect URL.');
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
    onCreateFinding({
      title: `URL Risk Indicator: ${f.name}`,
      description: `${f.message} URL inspected: ${result.target}`,
      severity: sev,
      asset: result.parsedUrl?.hostname || result.target.slice(0, 120),
      cvssScore: sev === 'Critical' ? 9.0 : sev === 'High' ? 7.5 : sev === 'Medium' ? 5.3 : 3.0,
      cwe: f.id === 'open-redirect' ? 'CWE-601' : f.id === 'plaintext-http' ? 'CWE-319' : 'CWE-20',
      remediation: f.recommendation,
    });
  };

  const barColor =
    !result
      ? 'bg-slate-600'
      : result.score >= 75
      ? 'bg-red-500'
      : result.score >= 55
      ? 'bg-orange-500'
      : result.score >= 30
      ? 'bg-amber-500'
      : 'bg-emerald-500';

  return (
    <div className="space-y-6 view-enter">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
          URL Security Analyzer
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Inspect URLs for phishing signals, deceptive encodings, open redirects, and dangerous schemes — completely offline.
        </p>
      </div>

      {/* Input Card */}
      <div className="bg-[#0F1623] border border-slate-800/80 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Link2 className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void inspectUrl();
              }}
              placeholder="https://example.com/path?query=value"
              className="w-full pl-10 pr-4 py-2.5 text-sm font-mono bg-[#090D16] border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
            />
          </div>
          <button
            type="button"
            onClick={() => void inspectUrl()}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium bg-cyan-600 hover:bg-cyan-500 disabled:opacity-60 text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {loading ? 'Inspecting...' : 'Inspect URL'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-400">
          <span className="text-slate-500">Test samples:</span>
          {SAMPLE_URLS.map((sample) => (
            <button
              key={sample.label}
              type="button"
              onClick={() => {
                setUrlInput(sample.url);
                void inspectUrl(sample.url);
              }}
              className="text-cyan-400 hover:text-cyan-300 underline-offset-4 hover:underline cursor-pointer"
            >
              {sample.label}
            </button>
          ))}
        </div>

        <p className="inline-flex items-center gap-1.5 text-xs text-slate-500 pt-1">
          <Info className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          Static structural parsing only — TraceLab never sends outbound requests to inspected URLs.
        </p>

        {error && (
          <div className="flex items-start gap-2.5 text-xs text-red-300 bg-red-950/30 border border-red-900/60 rounded-lg p-3">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-400 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Results */}
      {result && (
        <div className="bg-[#0F1623] border border-slate-800/80 rounded-xl p-6 space-y-6 view-enter">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800 pb-5">
            <div className="space-y-2 flex-1 max-w-2xl">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs text-slate-400">Risk Assessment</span>
                <SeverityText severity={result.riskLevel} />
                <span className="text-xs text-slate-500">· Safety Grade {result.grade}</span>
              </div>
              <div className="flex items-baseline gap-3">
                <span className="text-3xl font-semibold font-mono tabular-nums text-slate-50">
                  {result.score}
                  <span className="text-base text-slate-500">/100 Risk</span>
                </span>
              </div>
              <div className="h-2 w-full max-w-md bg-slate-800 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${barColor}`}
                  style={{ width: `${Math.max(4, result.score)}%` }}
                />
              </div>
              <p className="text-xs text-slate-400">{result.summary}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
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
                    `Analyze this URL statically inspected in TraceLab: "${result.target}". Risk score: ${result.score}/100 (${result.riskLevel}). Flagged indicators: ${result.findings.filter((f) => f.status !== 'pass').map((f) => f.name).join(', ')}. Explain the phishing or security risk clearly for an analyst.`,
                  )
                }
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg transition-colors cursor-pointer"
              >
                <Bot className="w-3.5 h-3.5" />
                Explain with AI
              </button>
            </div>
          </div>

          {/* URL Anatomy */}
          {result.parsedUrl && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pb-5 border-b border-slate-800/80 text-xs">
              <div>
                <span className="text-slate-500 block mb-1">Scheme</span>
                <span className="font-mono text-slate-200">{result.parsedUrl.protocol || '—'}</span>
              </div>
              <div>
                <span className="text-slate-500 block mb-1">Hostname</span>
                <span className="font-mono text-slate-200 break-all">{result.parsedUrl.hostname || '—'}</span>
              </div>
              <div>
                <span className="text-slate-500 block mb-1">Path</span>
                <span className="font-mono text-slate-200 break-all">{result.parsedUrl.pathname || '/'}</span>
              </div>
              <div>
                <span className="text-slate-500 block mb-1">Port / Query</span>
                <span className="font-mono text-slate-200 break-all">
                  {result.parsedUrl.port ? `:${result.parsedUrl.port} ` : ''}
                  {result.parsedUrl.search || '(none)'}
                </span>
              </div>
            </div>
          )}

          {/* Indicators List */}
          <div className="divide-y divide-slate-800/70">
            {result.findings.map((f) => (
              <div key={f.id} className="py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-1 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-sm font-medium text-slate-100">{f.name}</span>
                    <SeverityText severity={f.severity} />
                  </div>
                  <div className="font-mono text-xs text-slate-400 break-all">{f.value}</div>
                  <p className="text-xs text-slate-300 leading-relaxed">{f.message}</p>
                  <p className="text-xs text-cyan-300/90 leading-relaxed">
                    Guidance: {f.recommendation}
                  </p>
                </div>
                {f.status !== 'pass' && f.status !== 'info' && (
                  <button
                    type="button"
                    onClick={() => promoteFinding(f)}
                    className="inline-flex items-center gap-1.5 text-xs text-cyan-400 hover:text-cyan-300 font-medium whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ShieldPlus className="w-3.5 h-3.5" />
                    Log Finding
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
