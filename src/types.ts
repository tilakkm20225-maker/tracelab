import type { Timestamp } from 'firebase/firestore';

export type NavRoute =
  | 'dashboard'
  | 'learning-lab'
  | 'header-analyzer'
  | 'url-analyzer'
  | 'vulnerabilities'
  | 'reports'
  | 'assistant'
  | 'history'
  | 'profile';

export type Severity = 'Critical' | 'High' | 'Medium' | 'Low';
export type RiskLevel = 'Critical' | 'High' | 'Medium' | 'Low' | 'Minimal';
export type VulnStatus = 'Open' | 'In Progress' | 'Resolved' | 'Accepted';
export type Grade = 'A+' | 'A' | 'B' | 'C' | 'D' | 'F';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  jobTitle: string;
  organization: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface LessonProgress {
  lessonId: string;
  completed: boolean;
  quizScore: number;
  completedAt: Timestamp | null;
}

export interface AnalysisFinding {
  id: string;
  name: string;
  status: 'pass' | 'warn' | 'fail' | 'info';
  severity: Severity | 'Pass' | 'Info';
  value: string;
  message: string;
  recommendation: string;
}

export interface SimulatedTarget {
  id: string;
  label: string;
  hostname: string;
  environment: string;
  description: string;
  rawHeaders: string;
}

export interface AssessmentResult {
  type: 'header' | 'url';
  target: string;
  sourceMode: 'simulated' | 'manual' | 'static';
  score: number;
  grade: Grade;
  riskLevel: RiskLevel;
  summary: string;
  findings: AnalysisFinding[];
  headerCount?: number;
  parsedHeaders?: Record<string, string>;
  parsedUrl?: {
    protocol: string;
    hostname: string;
    port: string;
    pathname: string;
    search: string;
  };
}

export interface AssessmentRecord {
  id: string;
  ownerId: string;
  type: 'header' | 'url';
  target: string;
  sourceMode: 'simulated' | 'manual' | 'static';
  score: number;
  grade: Grade;
  riskLevel: RiskLevel;
  summary: string;
  findings: AnalysisFinding[];
  createdAt: Timestamp | null;
}

export interface Vulnerability {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  severity: Severity;
  status: VulnStatus;
  asset: string;
  cvssScore: number;
  cwe: string;
  remediation: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface VaptReport {
  id: string;
  ownerId: string;
  title: string;
  targetEnvironment: string;
  scope: string;
  executiveSummary: string;
  authorName: string;
  overallRisk: RiskLevel;
  findingCount: number;
  criticalCount: number;
  highCount: number;
  mediumCount: number;
  lowCount: number;
  includedVulnIds: string[];
  createdAt: Timestamp | null;
}
