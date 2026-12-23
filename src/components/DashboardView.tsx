import { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
  PieChart,
  Pie,
} from 'recharts';
import {
  ArrowRight,
  Database,
  Globe,
  Link2,
  ShieldAlert,
  FileText,
  BookOpen,
  History,
} from 'lucide-react';
import { formatTimestamp } from '../lib/data';
import { SeverityText } from './SeverityText';
import type {
  AssessmentRecord,
  LessonProgress,
  NavRoute,
  Vulnerability,
} from '../types';

interface DashboardViewProps {
  vulnerabilities: Vulnerability[];
  assessments: AssessmentRecord[];
  lessonProgress: Record<string, LessonProgress>;
  totalLessons: number;
  loading: boolean;
  onNavigate: (route: NavRoute) => void;
  onLoadSampleData: () => Promise<void>;
}

const SEVERITY_COLORS: Record<string, string> = {
  Critical: '#ef4444',
  High: '#f97316',
  Medium: '#eab308',
  Low: '#38bdf8',
};

const STATUS_COLORS: Record<string, string> = {
  Open: '#ef4444',
  'In Progress': '#f59e0b',
  Resolved: '#10b981',
  Accepted: '#64748b',
};

export function DashboardView({
  vulnerabilities,
  assessments,
  lessonProgress,
  totalLessons,
  loading,
  onNavigate,
  onLoadSampleData,
}: DashboardViewProps) {
  const [seeding, setSeeding] = useState(false);

  const stats = useMemo(() => {
    const openVulns = vulnerabilities.filter((v) => v.status === 'Open' || v.status === 'In Progress');
    const criticalHigh = openVulns.filter((v) => v.severity === 'Critical' || v.severity === 'High').length;
    const completedLessons = Object.values(lessonProgress).filter((p) => p.completed).length;

    const headerAssessments = assessments.filter((a) => a.type === 'header');
    const avgHeaderScore = headerAssessments.length
      ? Math.round(headerAssessments.reduce((sum, a) => sum + a.score, 0) / headerAssessments.length)
      : null;

    const severityData = (['Critical', 'High', 'Medium', 'Low'] as const).map((sev) => ({
      name: sev,
      count: vulnerabilities.filter((v) => v.severity === sev).length,
      color: SEVERITY_COLORS[sev],
    }));

    const statusData = (['Open', 'In Progress', 'Resolved', 'Accepted'] as const)
      .map((st) => ({
        name: st,
        value: vulnerabilities.filter((v) => v.status === st).length,
        color: STATUS_COLORS[st],
      }))
      .filter((d) => d.value > 0);

    return {
      totalVulns: vulnerabilities.length,
      openCount: openVulns.length,
      criticalHigh,
      assessmentCount: assessments.length,
      completedLessons,
      avgHeaderScore,
      severityData,
      statusData,
    };
  }, [vulnerabilities, assessments, lessonProgress]);

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await onLoadSampleData();
    } finally {
      setSeeding(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-28 rounded-xl bg-[#0F1623] border border-slate-800/80" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 h-72 rounded-xl bg-[#0F1623] border border-slate-800/80" />
          <div className="lg:col-span-5 h-72 rounded-xl bg-[#0F1623] border border-slate-800/80" />
        </div>
      </div>
    );
  }

  const isWorkspaceEmpty = vulnerabilities.length === 0 && assessments.length === 0;

  return (
    <div className="space-y-8 view-enter">
      {/* Page Title & Action Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
            Security Overview
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Posture summary across tracked vulnerabilities, saved assessments, and lab training.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {isWorkspaceEmpty && (
            <button
              type="button"
              onClick={handleSeed}
              disabled={seeding}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-200 bg-[#141C2B] hover:bg-[#192234] border border-slate-700/80 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <Database className="w-3.5 h-3.5 text-cyan-400" />
              {seeding ? 'Loading...' : 'Load Sample Lab Data'}
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('header-analyzer')}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-cyan-600 hover:bg-cyan-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            New Assessment
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('vulnerabilities')}
          className="text-left bg-[#0F1623] border border-slate-800/80 hover:border-slate-700 rounded-xl p-5 transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-slate-400">Open Findings</p>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-semibold text-slate-50 font-mono tabular-nums">
              {stats.openCount}
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              of {stats.totalVulns} tracked
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-400">
            <span className={stats.criticalHigh > 0 ? 'text-red-400 font-medium' : 'text-emerald-400 font-medium'}>
              {stats.criticalHigh} critical or high
            </span>
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('history')}
          className="text-left bg-[#0F1623] border border-slate-800/80 hover:border-slate-700 rounded-xl p-5 transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-slate-400">Saved Assessments</p>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-semibold text-slate-50 font-mono tabular-nums">
              {stats.assessmentCount}
            </span>
            <span className="text-xs text-slate-500">records</span>
          </div>
          <p className="mt-2 text-xs text-slate-400">
            Headers &amp; static URL checks
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('header-analyzer')}
          className="text-left bg-[#0F1623] border border-slate-800/80 hover:border-slate-700 rounded-xl p-5 transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-slate-400">Avg. Header Score</p>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-semibold text-slate-50 font-mono tabular-nums">
              {stats.avgHeaderScore !== null ? stats.avgHeaderScore : '—'}
            </span>
            {stats.avgHeaderScore !== null && (
              <span className="text-xs text-slate-500">/ 100</span>
            )}
          </div>
          <p className="mt-2 text-xs text-slate-400">
            {stats.avgHeaderScore !== null ? 'Across saved header analyses' : 'Run a header check to populate'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('learning-lab')}
          className="text-left bg-[#0F1623] border border-slate-800/80 hover:border-slate-700 rounded-xl p-5 transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-slate-400">Learning Lab</p>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-semibold text-slate-50 font-mono tabular-nums">
              {stats.completedLessons}
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              / {totalLessons} lessons
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-400">
            Interactive defensive modules
          </p>
        </button>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-[#0F1623] border border-slate-800/80 rounded-xl p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-base font-semibold text-slate-100">Vulnerabilities by Severity</h2>
              <p className="text-xs text-slate-400 mt-0.5">Distribution of all logged findings</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('vulnerabilities')}
              className="text-xs text-cyan-400 hover:text-cyan-300 font-medium cursor-pointer"
            >
              Manage findings
            </button>
          </div>
          {vulnerabilities.length === 0 ? (
            <div className="h-56 flex flex-col items-center justify-center text-center border border-dashed border-slate-800 rounded-lg p-6">
              <ShieldAlert className="w-6 h-6 text-slate-500 mb-2" />
              <p className="text-sm text-slate-300 font-medium">No vulnerabilities recorded yet</p>
              <p className="text-xs text-slate-500 mt-1 max-w-xs">
                Log findings manually, promote them from an analyzer run, or load the sample lab dataset.
              </p>
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.severityData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <XAxis
                    dataKey="name"
                    axisLine={{ stroke: '#1e293b' }}
                    tickLine={false}
                    tick={{ fill: '#94a3b8', fontSize: 12 }}
                  />
                  <YAxis
                    allowDecimals={false}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#64748b', fontSize: 12 }}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(148,163,184,0.06)' }}
                    contentStyle={{
                      backgroundColor: '#0F1623',
                      border: '1px solid #334155',
                      borderRadius: '8px',
                      color: '#f1f5f9',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={56}>
                    {stats.severityData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-[#0F1623] border border-slate-800/80 rounded-xl p-6">
          <div className="mb-6">
            <h2 className="text-base font-semibold text-slate-100">Remediation Status</h2>
            <p className="text-xs text-slate-400 mt-0.5">Lifecycle breakdown of findings</p>
          </div>
          {stats.statusData.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-500 border border-dashed border-slate-800 rounded-lg">
              Status chart populates once findings exist.
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-6">
              <div className="h-48 w-48 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={stats.statusData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={78}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {stats.statusData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0F1623',
                        border: '1px solid #334155',
                        borderRadius: '8px',
                        color: '#f1f5f9',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="w-full space-y-2.5">
                {stats.statusData.map((item) => (
                  <div key={item.name} className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2 text-slate-300">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: item.color }}
                        aria-hidden="true"
                      />
                      {item.name}
                    </span>
                    <span className="font-mono tabular-nums text-slate-200 font-medium">
                      {item.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Split: Recent Assessments + Quick Modules */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-[#0F1623] border border-slate-800/80 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-100">Recent Assessments</h2>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="text-xs text-cyan-400 hover:text-cyan-300 font-medium cursor-pointer"
            >
              View full history
            </button>
          </div>
          {assessments.length === 0 ? (
            <div className="py-10 text-center border border-dashed border-slate-800 rounded-lg">
              <History className="w-6 h-6 text-slate-500 mx-auto mb-2" />
              <p className="text-sm text-slate-300 font-medium">No assessments saved yet</p>
              <p className="text-xs text-slate-500 mt-1">
                Analyze a simulated HTTP target or inspect a URL to build your audit trail.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-800 text-xs text-slate-400">
                    <th className="py-2.5 pr-4 font-medium">Target</th>
                    <th className="py-2.5 px-3 font-medium">Module</th>
                    <th className="py-2.5 px-3 font-medium">Risk</th>
                    <th className="py-2.5 px-3 font-medium text-right">Score</th>
                    <th className="py-2.5 pl-3 font-medium text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {assessments.slice(0, 6).map((item) => (
                    <tr key={item.id} className="hover:bg-[#141C2B]/70 transition-colors">
                      <td className="py-3 pr-4 max-w-[260px]">
                        <span className="font-mono text-xs text-slate-200 block truncate">
                          {item.target}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-400 whitespace-nowrap">
                        {item.type === 'header' ? 'HTTP Headers' : 'URL Risk'}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <SeverityText severity={item.riskLevel} />
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-xs text-slate-200 whitespace-nowrap">
                        {item.score}/100 ({item.grade})
                      </td>
                      <td className="py-3 pl-3 text-right text-xs text-slate-500 whitespace-nowrap">
                        {formatTimestamp(item.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-4 bg-[#0F1623] border border-slate-800/80 rounded-xl p-6">
          <h2 className="text-base font-semibold text-slate-100 mb-4">Core Workbench</h2>
          <div className="divide-y divide-slate-800/70">
            {[
              {
                label: 'HTTP Header Analyzer',
                desc: 'CSP, HSTS, X-Frame-Options & more',
                route: 'header-analyzer' as NavRoute,
                Icon: Globe,
              },
              {
                label: 'URL Risk Analyzer',
                desc: 'Offline phishing & structure inspection',
                route: 'url-analyzer' as NavRoute,
                Icon: Link2,
              },
              {
                label: 'VAPT Report Generator',
                desc: 'Draft summaries & export PDF reports',
                route: 'reports' as NavRoute,
                Icon: FileText,
              },
              {
                label: 'Interactive Learning Lab',
                desc: 'Hands-on defensive lessons & quizzes',
                route: 'learning-lab' as NavRoute,
                Icon: BookOpen,
              },
            ].map(({ label, desc, route, Icon }) => (
              <button
                key={route}
                type="button"
                onClick={() => onNavigate(route)}
                className="w-full py-3.5 first:pt-1 last:pb-1 flex items-center justify-between gap-3 text-left group cursor-pointer"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <Icon className="w-4 h-4 text-cyan-400 mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-200 group-hover:text-cyan-300 transition-colors truncate">
                      {label}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5 truncate">{desc}</div>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-600 group-hover:text-cyan-400 shrink-0 transition-colors" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
