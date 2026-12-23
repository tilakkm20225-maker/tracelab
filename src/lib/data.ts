import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import { z } from 'zod';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  AssessmentRecord,
  AssessmentResult,
  LessonProgress,
  Severity,
  UserProfile,
  VaptReport,
  VulnStatus,
  Vulnerability,
} from '../types';

function createId(prefix: string): string {
  const rand = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
    : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${rand}`;
}

export function formatTimestamp(ts: Timestamp | null | undefined): string {
  if (!ts) return 'Just now';
  try {
    const date = ts.toDate();
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return 'Just now';
  }
}

export function formatDateTime(ts: Timestamp | null | undefined): string {
  if (!ts) return 'Just now';
  try {
    const date = ts.toDate();
    return date.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Just now';
  }
}

export function sortByTimestampDesc<T extends { createdAt: Timestamp | null }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const ta = a.createdAt?.toMillis?.() ?? Date.now();
    const tb = b.createdAt?.toMillis?.() ?? Date.now();
    return tb - ta;
  });
}

// ---------- User Profile ----------
export const ProfileUpdateSchema = z.object({
  displayName: z.string().trim().min(1, 'Name is required.').max(100, 'Max 100 characters.'),
  jobTitle: z.string().trim().max(80, 'Max 80 characters.'),
  organization: z.string().trim().max(100, 'Max 100 characters.'),
});

export async function ensureUserProfile(user: {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const payload = {
      uid: user.uid,
      displayName: (user.displayName || user.email?.split('@')[0] || 'Security Analyst').slice(0, 100),
      email: (user.email || '').slice(0, 200),
      photoURL: (user.photoURL || '').slice(0, 500),
      jobTitle: 'Security Analyst',
      organization: 'TraceLab Workspace',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    const fresh = await getDoc(ref);
    return fresh.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: { displayName: string; jobTitle: string; organization: string; photoURL?: string },
): Promise<void> {
  const parsed = ProfileUpdateSchema.parse(updates);
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: parsed.displayName.slice(0, 100),
      jobTitle: parsed.jobTitle.slice(0, 80),
      organization: parsed.organization.slice(0, 100),
      ...(updates.photoURL !== undefined ? { photoURL: updates.photoURL.slice(0, 500) } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------- Lesson Progress ----------
export async function fetchLessonProgress(uid: string): Promise<Record<string, LessonProgress>> {
  const path = `users/${uid}/lessonProgress`;
  try {
    const snap = await getDocs(query(collection(db, 'users', uid, 'lessonProgress'), limit(50)));
    const map: Record<string, LessonProgress> = {};
    snap.forEach((d) => {
      map[d.id] = d.data() as LessonProgress;
    });
    return map;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveLessonProgress(
  uid: string,
  lessonId: string,
  completed: boolean,
  quizScore: number,
): Promise<void> {
  const safeId = lessonId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  const safeScore = Math.max(0, Math.min(100, Math.round(quizScore)));
  const path = `users/${uid}/lessonProgress/${safeId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'lessonProgress', safeId), {
      lessonId: safeId,
      completed,
      quizScore: safeScore,
      completedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---------- Assessments ----------
export async function fetchAssessments(uid: string): Promise<AssessmentRecord[]> {
  const path = 'assessments';
  try {
    const q = query(collection(db, 'assessments'), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    const items: AssessmentRecord[] = [];
    snap.forEach((d) => {
      items.push({ id: d.id, ...(d.data() as Omit<AssessmentRecord, 'id'>) });
    });
    return sortByTimestampDesc(items);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveAssessment(
  uid: string,
  result: AssessmentResult,
): Promise<AssessmentRecord> {
  const id = createId('asm');
  const path = `assessments/${id}`;
  const cleanFindings = result.findings.slice(0, 20).map((f) => ({
    id: String(f.id).slice(0, 64),
    name: String(f.name).slice(0, 120),
    status: f.status,
    severity: f.severity,
    value: String(f.value).slice(0, 240),
    message: String(f.message).slice(0, 400),
    recommendation: String(f.recommendation).slice(0, 400),
  }));

  const payload = {
    ownerId: uid,
    type: result.type,
    target: result.target.slice(0, 500),
    sourceMode: result.sourceMode,
    score: Math.max(0, Math.min(100, Math.round(result.score))),
    grade: result.grade,
    riskLevel: result.riskLevel,
    summary: result.summary.slice(0, 600),
    findings: cleanFindings,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'assessments', id), payload);
    const snap = await getDoc(doc(db, 'assessments', id));
    return { id, ...(snap.data() as Omit<AssessmentRecord, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteAssessment(id: string): Promise<void> {
  const path = `assessments/${id}`;
  try {
    await deleteDoc(doc(db, 'assessments', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- Vulnerabilities ----------
export const VulnerabilityInputSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters.').max(160, 'Max 160 characters.'),
  description: z.string().trim().min(5, 'Description must be at least 5 characters.').max(2000, 'Max 2000 characters.'),
  severity: z.enum(['Critical', 'High', 'Medium', 'Low']),
  status: z.enum(['Open', 'In Progress', 'Resolved', 'Accepted']),
  asset: z.string().trim().min(1, 'Asset is required.').max(200, 'Max 200 characters.'),
  cvssScore: z.coerce.number().min(0, 'CVSS must be 0.0–10.0').max(10, 'CVSS must be 0.0–10.0'),
  cwe: z.string().trim().max(40, 'Max 40 characters.'),
  remediation: z.string().trim().min(5, 'Remediation must be at least 5 characters.').max(2000, 'Max 2000 characters.'),
});

export type VulnerabilityInput = z.infer<typeof VulnerabilityInputSchema>;

export async function fetchVulnerabilities(uid: string): Promise<Vulnerability[]> {
  const path = 'vulnerabilities';
  try {
    const q = query(collection(db, 'vulnerabilities'), where('ownerId', '==', uid), limit(100));
    const snap = await getDocs(q);
    const items: Vulnerability[] = [];
    snap.forEach((d) => {
      items.push({ id: d.id, ...(d.data() as Omit<Vulnerability, 'id'>) });
    });
    return sortByTimestampDesc(items);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createVulnerability(
  uid: string,
  input: VulnerabilityInput,
): Promise<Vulnerability> {
  const parsed = VulnerabilityInputSchema.parse(input);
  const id = createId('vul');
  const path = `vulnerabilities/${id}`;
  const payload = {
    ownerId: uid,
    title: parsed.title,
    description: parsed.description,
    severity: parsed.severity as Severity,
    status: parsed.status as VulnStatus,
    asset: parsed.asset,
    cvssScore: Number(parsed.cvssScore.toFixed(1)),
    cwe: parsed.cwe,
    remediation: parsed.remediation,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'vulnerabilities', id), payload);
    const snap = await getDoc(doc(db, 'vulnerabilities', id));
    return { id, ...(snap.data() as Omit<Vulnerability, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateVulnerability(
  id: string,
  input: VulnerabilityInput,
): Promise<void> {
  const parsed = VulnerabilityInputSchema.parse(input);
  const path = `vulnerabilities/${id}`;
  try {
    await updateDoc(doc(db, 'vulnerabilities', id), {
      title: parsed.title,
      description: parsed.description,
      severity: parsed.severity,
      status: parsed.status,
      asset: parsed.asset,
      cvssScore: Number(parsed.cvssScore.toFixed(1)),
      cwe: parsed.cwe,
      remediation: parsed.remediation,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateVulnerabilityStatus(
  id: string,
  status: VulnStatus,
): Promise<void> {
  const path = `vulnerabilities/${id}`;
  try {
    await updateDoc(doc(db, 'vulnerabilities', id), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteVulnerability(id: string): Promise<void> {
  const path = `vulnerabilities/${id}`;
  try {
    await deleteDoc(doc(db, 'vulnerabilities', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- VAPT Reports ----------
export async function fetchReports(uid: string): Promise<VaptReport[]> {
  const path = 'reports';
  try {
    const q = query(collection(db, 'reports'), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    const items: VaptReport[] = [];
    snap.forEach((d) => {
      items.push({ id: d.id, ...(d.data() as Omit<VaptReport, 'id'>) });
    });
    return sortByTimestampDesc(items);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createReport(
  uid: string,
  report: Omit<VaptReport, 'id' | 'ownerId' | 'createdAt'>,
): Promise<VaptReport> {
  const id = createId('rpt');
  const path = `reports/${id}`;
  const payload = {
    ownerId: uid,
    title: report.title.trim().slice(0, 160),
    targetEnvironment: report.targetEnvironment.trim().slice(0, 160),
    scope: report.scope.trim().slice(0, 1000),
    executiveSummary: report.executiveSummary.trim().slice(0, 4000),
    authorName: report.authorName.trim().slice(0, 100),
    overallRisk: report.overallRisk,
    findingCount: report.findingCount,
    criticalCount: report.criticalCount,
    highCount: report.highCount,
    mediumCount: report.mediumCount,
    lowCount: report.lowCount,
    includedVulnIds: report.includedVulnIds.slice(0, 50),
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'reports', id), payload);
    const snap = await getDoc(doc(db, 'reports', id));
    return { id, ...(snap.data() as Omit<VaptReport, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteReport(id: string): Promise<void> {
  const path = `reports/${id}`;
  try {
    await deleteDoc(doc(db, 'reports', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- User-triggered Starter Sample Workspace (<= 7 docs) ----------
export async function loadSampleLabData(uid: string): Promise<void> {
  const batch = writeBatch(db);
  const sampleVulns: Array<Omit<Vulnerability, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>> = [
    {
      title: 'Missing Content-Security-Policy Allows Inline Script Execution',
      description: 'The simulated storefront omits a Content-Security-Policy response header, leaving authenticated pages exposed to reflected or stored XSS payloads.',
      severity: 'High',
      status: 'Open',
      asset: 'shop.lab.tracelab.local',
      cvssScore: 7.4,
      cwe: 'CWE-693',
      remediation: "Deploy a strict Content-Security-Policy starting in Report-Only mode, removing 'unsafe-inline' and restricting script-src to trusted origins or cryptographic nonces.",
    },
    {
      title: 'Session Cookie Missing HttpOnly, Secure, and SameSite Flags',
      description: 'Authentication cookies issued by the legacy shop can be read via document.cookie and transmitted over plaintext connections during downgrade attempts.',
      severity: 'Critical',
      status: 'Open',
      asset: 'shop.lab.tracelab.local',
      cvssScore: 8.8,
      cwe: 'CWE-614',
      remediation: 'Configure Set-Cookie with Secure; HttpOnly; SameSite=Lax (or Strict) and terminate all traffic over TLS 1.3 with HSTS enabled.',
    },
    {
      title: 'Weak HSTS max-age Enables Transport Downgrade Window',
      description: 'The admin portal sets Strict-Transport-Security with max-age=300 (5 minutes) and omits includeSubDomains.',
      severity: 'Medium',
      status: 'In Progress',
      asset: 'portal.lab.tracelab.local',
      cvssScore: 5.9,
      cwe: 'CWE-319',
      remediation: 'Increase max-age to at least 31536000 seconds (1 year) and append includeSubDomains once all internal hosts serve valid HTTPS certificates.',
    },
    {
      title: 'Server & Runtime Version Banner Disclosure',
      description: 'HTTP responses expose Apache/2.4.41 and PHP/7.4.3 banners, making passive reconnaissance and version-specific exploit lookups trivial.',
      severity: 'Low',
      status: 'Resolved',
      asset: 'shop.lab.tracelab.local',
      cvssScore: 3.1,
      cwe: 'CWE-200',
      remediation: 'Set ServerTokens Prod, ServerSignature Off, and expose_php = Off in server configuration files.',
    },
    {
      title: 'Missing X-Content-Type-Options on File Download Responses',
      description: 'User-facing HTML and JSON responses omit X-Content-Type-Options: nosniff, allowing MIME sniffing on older user agents.',
      severity: 'Medium',
      status: 'Open',
      asset: 'portal.lab.tracelab.local',
      cvssScore: 4.7,
      cwe: 'CWE-16',
      remediation: 'Configure the reverse proxy to inject X-Content-Type-Options: nosniff globally across all responses.',
    },
  ];

  for (const v of sampleVulns) {
    const ref = doc(db, 'vulnerabilities', createId('vul'));
    batch.set(ref, {
      ownerId: uid,
      ...v,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  batch.set(doc(db, 'assessments', createId('asm')), {
    ownerId: uid,
    type: 'header',
    target: 'shop.lab.tracelab.local',
    sourceMode: 'simulated',
    score: 12,
    grade: 'F',
    riskLevel: 'Critical',
    summary: 'Scored 12/100 (F) across 6 parsed headers — 0 passed, 3 warnings, 5 missing critical headers.',
    findings: [
      {
        id: 'csp',
        name: 'Content-Security-Policy',
        status: 'fail',
        severity: 'High',
        value: 'Missing',
        message: 'No Content-Security-Policy header detected.',
        recommendation: "Add default-src 'self'; object-src 'none'; frame-ancestors 'none';",
      },
      {
        id: 'hsts',
        name: 'Strict-Transport-Security',
        status: 'fail',
        severity: 'High',
        value: 'Missing',
        message: 'HSTS is not enforced.',
        recommendation: 'Set Strict-Transport-Security: max-age=31536000; includeSubDomains',
      },
    ],
    createdAt: serverTimestamp(),
  });

  batch.set(doc(db, 'assessments', createId('asm')), {
    ownerId: uid,
    type: 'url',
    target: 'http://login.verify-account.tracelab-demo.zip/session?next=https://evil.example',
    sourceMode: 'static',
    score: 71,
    grade: 'D',
    riskLevel: 'High',
    summary: 'Risk score 71/100 (High) across static URL inspection — 4 risk indicator(s) flagged.',
    findings: [
      {
        id: 'plaintext-http',
        name: 'Transport Protocol (HTTP)',
        status: 'fail',
        severity: 'High',
        value: 'http://',
        message: 'Unencrypted HTTP protocol transmits credentials in plaintext.',
        recommendation: 'Enforce HTTPS.',
      },
      {
        id: 'suspicious-tld',
        name: 'High-Abuse Top-Level Domain',
        status: 'warn',
        severity: 'Medium',
        value: '.zip',
        message: 'The .zip TLD experiences elevated phishing abuse.',
        recommendation: 'Cross-check domain ownership before visiting.',
      },
    ],
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch_sample_workspace');
  }
}
