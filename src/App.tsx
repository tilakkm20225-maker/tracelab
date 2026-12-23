import { useCallback, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  LayoutDashboard,
  BookOpen,
  Globe,
  Link2,
  ShieldAlert,
  FileText,
  Bot,
  History,
  User,
  Shield,
  Menu,
  X,
  AlertCircle,
} from 'lucide-react';
import { auth, googleProvider } from './lib/firebase';
import {
  createReport,
  createVulnerability,
  deleteAssessment,
  deleteReport,
  deleteVulnerability,
  ensureUserProfile,
  fetchAssessments,
  fetchLessonProgress,
  fetchReports,
  fetchVulnerabilities,
  loadSampleLabData,
  saveAssessment,
  saveLessonProgress,
  updateUserProfile,
  updateVulnerability,
  updateVulnerabilityStatus,
  type VulnerabilityInput,
} from './lib/data';
import { LESSONS } from './data/lessons';
import { AuthScreen } from './components/AuthScreen';
import { DashboardView } from './components/DashboardView';
import { LearningLabView } from './components/LearningLabView';
import { HeaderAnalyzerView } from './components/HeaderAnalyzerView';
import { UrlAnalyzerView } from './components/UrlAnalyzerView';
import {
  VulnerabilitiesView,
  type FindingPrefill,
} from './components/VulnerabilitiesView';
import { ReportsView } from './components/ReportsView';
import { AssistantView } from './components/AssistantView';
import { HistoryView } from './components/HistoryView';
import { ProfileView } from './components/ProfileView';
import type {
  AssessmentRecord,
  AssessmentResult,
  LessonProgress,
  NavRoute,
  UserProfile,
  VaptReport,
  VulnStatus,
  Vulnerability,
} from './types';

interface NavItem {
  id: NavRoute;
  label: string;
  section: string;
  Icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', section: 'Workspace', Icon: LayoutDashboard },
  { id: 'header-analyzer', label: 'Header Analyzer', section: 'Analyzers', Icon: Globe },
  { id: 'url-analyzer', label: 'URL Analyzer', section: 'Analyzers', Icon: Link2 },
  { id: 'vulnerabilities', label: 'Vulnerabilities', section: 'Operations', Icon: ShieldAlert },
  { id: 'reports', label: 'VAPT Reports', section: 'Operations', Icon: FileText },
  { id: 'history', label: 'Assessment History', section: 'Operations', Icon: History },
  { id: 'learning-lab', label: 'Learning Lab', section: 'Resources', Icon: BookOpen },
  { id: 'assistant', label: 'AI Assistant', section: 'Resources', Icon: Bot },
];

const ROUTE_TITLES: Record<NavRoute, string> = {
  dashboard: 'Dashboard',
  'learning-lab': 'Learning Lab',
  'header-analyzer': 'HTTP Header Analyzer',
  'url-analyzer': 'URL Security Analyzer',
  vulnerabilities: 'Vulnerabilities',
  reports: 'VAPT Reports',
  assistant: 'AI Assistant',
  history: 'Assessment History',
  profile: 'Analyst Profile',
};

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  const [route, setRoute] = useState<NavRoute>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [dataLoading, setDataLoading] = useState(false);
  const [appError, setAppError] = useState<string | null>(null);
  const [vulnerabilities, setVulnerabilities] = useState<Vulnerability[]>([]);
  const [assessments, setAssessments] = useState<AssessmentRecord[]>([]);
  const [reports, setReports] = useState<VaptReport[]>([]);
  const [lessonProgress, setLessonProgress] = useState<Record<string, LessonProgress>>({});

  // Cross-module handoffs
  const [findingPrefill, setFindingPrefill] = useState<FindingPrefill | null>(null);
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null);

  const loadWorkspace = useCallback(async (fbUser: FirebaseUser) => {
    setDataLoading(true);
    setAppError(null);
    try {
      const prof = await ensureUserProfile({
        uid: fbUser.uid,
        displayName: fbUser.displayName,
        email: fbUser.email,
        photoURL: fbUser.photoURL,
      });
      setProfile(prof);

      const [vulns, asms, rpts, prog] = await Promise.all([
        fetchVulnerabilities(fbUser.uid),
        fetchAssessments(fbUser.uid),
        fetchReports(fbUser.uid),
        fetchLessonProgress(fbUser.uid),
      ]);

      setVulnerabilities(vulns);
      setAssessments(asms);
      setReports(rpts);
      setLessonProgress(prog);
    } catch (err) {
      let message = 'Unable to load workspace data from Firestore.';
      if (err instanceof Error) {
        try {
          const parsed = JSON.parse(err.message) as { error?: string };
          message = parsed.error || err.message;
        } catch {
          message = err.message;
        }
      }
      setAppError(message);
    } finally {
      setDataLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      setUser(fbUser);
      setAuthReady(true);
      if (fbUser) {
        void loadWorkspace(fbUser);
      } else {
        setProfile(null);
        setVulnerabilities([]);
        setAssessments([]);
        setReports([]);
        setLessonProgress({});
      }
    });
    return unsubscribe;
  }, [loadWorkspace]);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in failed.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setRoute('dashboard');
    setMobileMenuOpen(false);
  };

  const navigate = (next: NavRoute) => {
    setRoute(next);
    setMobileMenuOpen(false);
    setAppError(null);
  };

  const handleAskAssistant = (prompt: string) => {
    setPendingPrompt(prompt);
    navigate('assistant');
  };

  const handlePromoteFinding = (prefill: FindingPrefill) => {
    setFindingPrefill(prefill);
    navigate('vulnerabilities');
  };

  const handleSaveAssessment = async (result: AssessmentResult) => {
    if (!user) return;
    const saved = await saveAssessment(user.uid, result);
    setAssessments((prev) => [saved, ...prev]);
  };

  const handleDeleteAssessment = async (id: string) => {
    await deleteAssessment(id);
    setAssessments((prev) => prev.filter((a) => a.id !== id));
  };

  const handleCreateVuln = async (input: VulnerabilityInput) => {
    if (!user) return;
    const created = await createVulnerability(user.uid, input);
    setVulnerabilities((prev) => [created, ...prev]);
  };

  const handleUpdateVuln = async (id: string, input: VulnerabilityInput) => {
    await updateVulnerability(id, input);
    setVulnerabilities((prev) =>
      prev.map((v) =>
        v.id === id
          ? {
              ...v,
              ...input,
              cvssScore: Number(input.cvssScore.toFixed(1)),
            }
          : v,
      ),
    );
  };

  const handleStatusChange = async (id: string, status: VulnStatus) => {
    await updateVulnerabilityStatus(id, status);
    setVulnerabilities((prev) =>
      prev.map((v) => (v.id === id ? { ...v, status } : v)),
    );
  };

  const handleDeleteVuln = async (id: string) => {
    await deleteVulnerability(id);
    setVulnerabilities((prev) => prev.filter((v) => v.id !== id));
  };

  const handleSaveReport = async (
    report: Omit<VaptReport, 'id' | 'ownerId' | 'createdAt'>,
  ) => {
    if (!user) return;
    const created = await createReport(user.uid, report);
    setReports((prev) => [created, ...prev]);
  };

  const handleDeleteReport = async (id: string) => {
    await deleteReport(id);
    setReports((prev) => prev.filter((r) => r.id !== id));
  };

  const handleSaveLessonProgress = async (
    lessonId: string,
    completed: boolean,
    quizScore: number,
  ) => {
    if (!user) return;
    await saveLessonProgress(user.uid, lessonId, completed, quizScore);
    setLessonProgress((prev) => ({
      ...prev,
      [lessonId]: {
        lessonId,
        completed,
        quizScore,
        completedAt: prev[lessonId]?.completedAt ?? null,
      },
    }));
  };

  const handleSaveProfile = async (updates: {
    displayName: string;
    jobTitle: string;
    organization: string;
  }) => {
    if (!user) return;
    await updateUserProfile(user.uid, updates);
    setProfile((prev) =>
      prev ? { ...prev, ...updates } : prev,
    );
  };

  const handleLoadSampleData = async () => {
    if (!user) return;
    await loadSampleLabData(user.uid);
    const [vulns, asms] = await Promise.all([
      fetchVulnerabilities(user.uid),
      fetchAssessments(user.uid),
    ]);
    setVulnerabilities(vulns);
    setAssessments(asms);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#090D16] flex items-center justify-center">
        <div className="flex items-center gap-3 text-slate-400 text-sm">
          <Shield className="w-5 h-5 text-cyan-400 animate-pulse" />
          <span>Loading TraceLab...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen onSignIn={handleSignIn} error={authError} />;
  }

  const sections = ['Workspace', 'Analyzers', 'Operations', 'Resources'];

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800/80 shrink-0">
        <button
          type="button"
          onClick={() => navigate('dashboard')}
          className="flex items-center gap-2.5 text-slate-100 cursor-pointer"
        >
          <Shield className="w-5 h-5 text-cyan-400 shrink-0" strokeWidth={1.8} />
          <span className="text-base font-semibold tracking-tight whitespace-nowrap">TraceLab</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1 text-slate-400 hover:text-slate-100 cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
        {sections.map((section) => {
          const items = NAV_ITEMS.filter((n) => n.section === section);
          return (
            <div key={section}>
              <p className="px-3 mb-2 text-[11px] font-medium text-slate-500 tracking-wide">
                {section}
              </p>
              <div className="space-y-0.5">
                {items.map(({ id, label, Icon }) => {
                  const active = route === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => navigate(id)}
                      className={`w-full flex items-center gap-3 px-3 py-2 text-sm rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-[#141C2B] text-cyan-300 font-medium'
                          : 'text-slate-400 hover:text-slate-100 hover:bg-[#141C2B]/50'
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 ${active ? 'text-cyan-400' : 'text-slate-500'}`}
                        strokeWidth={1.75}
                      />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Analyst Profile Anchor */}
      <div className="p-3 border-t border-slate-800/80 shrink-0">
        <button
          type="button"
          onClick={() => navigate('profile')}
          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors text-left cursor-pointer ${
            route === 'profile' ? 'bg-[#141C2B]' : 'hover:bg-[#141C2B]/60'
          }`}
        >
          {profile?.photoURL ? (
            <img
              src={profile.photoURL}
              alt={profile.displayName}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-full object-cover border border-slate-700 shrink-0"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-[#192234] border border-slate-700 flex items-center justify-center shrink-0">
              <User className="w-4 h-4 text-slate-400" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="text-xs font-medium text-slate-200 truncate">
              {profile?.displayName || user.displayName || 'Analyst'}
            </div>
            <div className="text-[11px] text-slate-500 truncate">
              {profile?.jobTitle || 'Security Analyst'}
            </div>
          </div>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#090D16] text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-60 bg-[#0F1623] border-r border-slate-800/80 fixed inset-y-0 left-0 z-30">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/65 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            className="w-64 max-w-[82vw] h-full bg-[#0F1623] border-r border-slate-800"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-60 flex flex-col min-w-0">
        {/* Top Bar Contract: Breadcrumb Left / Single Action Right */}
        <header className="h-16 bg-[#090D16]/90 backdrop-blur-md border-b border-slate-800/80 sticky top-0 z-20 px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-400 hover:text-slate-100 cursor-pointer"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-500 hidden sm:inline whitespace-nowrap">TraceLab</span>
              <span className="text-slate-600 hidden sm:inline" aria-hidden="true">/</span>
              <span className="font-medium text-slate-100 truncate whitespace-nowrap">
                {ROUTE_TITLES[route]}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate(route === 'assistant' ? 'reports' : 'assistant')}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-100 bg-[#141C2B] hover:bg-[#192234] border border-slate-800 hover:border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {route === 'assistant' ? (
              <>
                <FileText className="w-3.5 h-3.5 text-cyan-400" />
                <span>VAPT Reports</span>
              </>
            ) : (
              <>
                <Bot className="w-3.5 h-3.5 text-cyan-400" />
                <span>AI Assistant</span>
              </>
            )}
          </button>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-6 sm:py-8 max-w-[1440px] w-full mx-auto">
          {appError && (
            <div className="mb-6 flex items-start justify-between gap-3 text-xs text-red-300 bg-red-950/30 border border-red-900/60 rounded-lg p-3.5">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <span>{appError}</span>
              </div>
              <button
                type="button"
                onClick={() => setAppError(null)}
                className="text-red-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {route === 'dashboard' && (
            <DashboardView
              vulnerabilities={vulnerabilities}
              assessments={assessments}
              lessonProgress={lessonProgress}
              totalLessons={LESSONS.length}
              loading={dataLoading}
              onNavigate={navigate}
              onLoadSampleData={handleLoadSampleData}
            />
          )}

          {route === 'learning-lab' && (
            <LearningLabView
              progress={lessonProgress}
              onSaveProgress={handleSaveLessonProgress}
              onAskAssistant={handleAskAssistant}
            />
          )}

          {route === 'header-analyzer' && (
            <HeaderAnalyzerView
              onSaveAssessment={handleSaveAssessment}
              onCreateFinding={handlePromoteFinding}
              onAskAssistant={handleAskAssistant}
            />
          )}

          {route === 'url-analyzer' && (
            <UrlAnalyzerView
              onSaveAssessment={handleSaveAssessment}
              onCreateFinding={handlePromoteFinding}
              onAskAssistant={handleAskAssistant}
            />
          )}

          {route === 'vulnerabilities' && (
            <VulnerabilitiesView
              vulnerabilities={vulnerabilities}
              loading={dataLoading}
              prefill={findingPrefill}
              onClearPrefill={() => setFindingPrefill(null)}
              onCreate={handleCreateVuln}
              onUpdate={handleUpdateVuln}
              onStatusChange={handleStatusChange}
              onDelete={handleDeleteVuln}
            />
          )}

          {route === 'reports' && (
            <ReportsView
              profile={profile}
              vulnerabilities={vulnerabilities}
              reports={reports}
              onSaveReport={handleSaveReport}
              onDeleteReport={handleDeleteReport}
            />
          )}

          {route === 'assistant' && (
            <AssistantView
              vulnerabilities={vulnerabilities}
              assessments={assessments}
              pendingPrompt={pendingPrompt}
              onClearPendingPrompt={() => setPendingPrompt(null)}
            />
          )}

          {route === 'history' && (
            <HistoryView
              assessments={assessments}
              loading={dataLoading}
              onDelete={handleDeleteAssessment}
              onAskAssistant={handleAskAssistant}
            />
          )}

          {route === 'profile' && (
            <ProfileView
              profile={profile}
              stats={{
                vulnerabilities: vulnerabilities.length,
                assessments: assessments.length,
                reports: reports.length,
                lessonsCompleted: Object.values(lessonProgress).filter((p) => p.completed).length,
              }}
              onSaveProfile={handleSaveProfile}
              onSignOut={handleSignOut}
            />
          )}
        </main>
      </div>
    </div>
  );
}
