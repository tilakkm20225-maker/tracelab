import {
  AlertOctagon,
  AlertTriangle,
  Info,
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Circle,
} from 'lucide-react';
import type { RiskLevel, Severity, VulnStatus } from '../types';

export function SeverityText({ severity }: { severity: Severity | RiskLevel | 'Pass' | 'Info' }) {
  const styles: Record<string, { color: string; Icon: typeof AlertOctagon }> = {
    Critical: { color: 'text-red-400', Icon: AlertOctagon },
    High: { color: 'text-orange-400', Icon: ShieldAlert },
    Medium: { color: 'text-amber-400', Icon: AlertTriangle },
    Low: { color: 'text-sky-400', Icon: Info },
    Minimal: { color: 'text-emerald-400', Icon: ShieldCheck },
    Pass: { color: 'text-emerald-400', Icon: CheckCircle2 },
    Info: { color: 'text-slate-400', Icon: Info },
  };
  const cfg = styles[severity] ?? styles.Info;
  const Icon = cfg.Icon;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${cfg.color}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{severity}</span>
    </span>
  );
}

export function StatusText({ status }: { status: VulnStatus }) {
  const styles: Record<VulnStatus, { color: string; Icon: typeof Circle }> = {
    Open: { color: 'text-red-300', Icon: Circle },
    'In Progress': { color: 'text-amber-300', Icon: Clock },
    Resolved: { color: 'text-emerald-400', Icon: CheckCircle2 },
    Accepted: { color: 'text-slate-400', Icon: Info },
  };
  const cfg = styles[status];
  const Icon = cfg.Icon;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${cfg.color}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{status}</span>
    </span>
  );
}

export function severityWeight(severity: Severity): number {
  switch (severity) {
    case 'Critical': return 4;
    case 'High': return 3;
    case 'Medium': return 2;
    case 'Low': return 1;
  }
}

export function computeOverallRisk(counts: {
  critical: number;
  high: number;
  medium: number;
  low: number;
}): RiskLevel {
  if (counts.critical > 0) return 'Critical';
  if (counts.high > 0) return 'High';
  if (counts.medium > 0) return 'Medium';
  if (counts.low > 0) return 'Low';
  return 'Minimal';
}
