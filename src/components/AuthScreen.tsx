import { Shield, FileText, Globe, Bot, CheckCircle2, AlertCircle } from 'lucide-react';
import { useState } from 'react';

interface AuthScreenProps {
  onSignIn: () => Promise<void>;
  error: string | null;
}

const AUTH_VISUAL = '/src/assets/images/tracelab_auth_visual_1798021304405.jpg';

export function AuthScreen({ onSignIn, error }: AuthScreenProps) {
  const [signingIn, setSigningIn] = useState(false);

  const handleClick = async () => {
    setSigningIn(true);
    try {
      await onSignIn();
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#090D16] text-slate-100 grid lg:grid-cols-12">
      {/* Left Brand & Auth Column */}
      <div className="lg:col-span-5 flex flex-col justify-between p-8 sm:p-12 lg:p-14 border-r border-slate-800/80">
        <div className="flex items-center gap-2.5">
          <Shield className="w-6 h-6 text-cyan-400" strokeWidth={1.75} />
          <span className="text-xl font-semibold tracking-tight text-slate-100">TraceLab</span>
        </div>

        <div className="my-12 lg:my-0 max-w-md">
          <p className="text-xs font-medium tracking-wider text-cyan-400 uppercase mb-4">
            Defensive Security Workbench
          </p>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-50 leading-tight mb-4">
            Assess, track, and report web security posture.
          </h1>
          <p className="text-sm text-slate-400 leading-relaxed mb-8">
            Inspect HTTP security headers, analyze URL phishing indicators offline, manage vulnerabilities from triage to remediation, and export client-ready VAPT PDF reports from one workspace.
          </p>

          <button
            type="button"
            onClick={handleClick}
            disabled={signingIn}
            className="w-full flex items-center justify-center gap-3 px-5 py-3 bg-slate-100 hover:bg-white disabled:opacity-60 text-slate-950 font-semibold text-sm rounded-lg transition-colors cursor-pointer"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
            </svg>
            {signingIn ? 'Signing in...' : 'Continue with Google'}
          </button>

          {error && (
            <div className="mt-4 flex items-start gap-2.5 text-xs text-red-300 bg-red-950/30 border border-red-900/60 rounded-lg p-3">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-400 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="mt-8 pt-6 border-t border-slate-800/80 space-y-2.5 text-xs text-slate-400">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-cyan-500 shrink-0" />
              <span>Private analyst workspace isolated per Google account</span>
            </div>
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-cyan-500 shrink-0" />
              <span>Simulated lab targets only — zero unauthorized scanning</span>
            </div>
          </div>
        </div>

        <p className="text-xs text-slate-500">
          TraceLab · Authorized Defensive Testing &amp; Education
        </p>
      </div>

      {/* Right Visual Showcase Column */}
      <div className="hidden lg:flex lg:col-span-7 relative overflow-hidden bg-[#0B111E] items-end p-14">
        <img
          src={AUTH_VISUAL}
          alt="Layered dark architectural glass structure representing defensive security layers"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-80"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#090D16] via-[#090D16]/45 to-[#090D16]/20" />

        <div className="relative z-10 max-w-xl w-full space-y-6">
          <div className="grid grid-cols-3 gap-6 pt-6 border-t border-slate-700/60">
            <div>
              <Globe className="w-4 h-4 text-cyan-400 mb-2" />
              <div className="text-sm font-semibold text-slate-100">Header &amp; URL Analysis</div>
              <div className="text-xs text-slate-400 mt-1">CSP, HSTS, XFO, XCTO, Referrer &amp; static phishing signals.</div>
            </div>
            <div>
              <FileText className="w-4 h-4 text-cyan-400 mb-2" />
              <div className="text-sm font-semibold text-slate-100">VAPT PDF Reporting</div>
              <div className="text-xs text-slate-400 mt-1">Export structured findings with executive summaries.</div>
            </div>
            <div>
              <Bot className="w-4 h-4 text-cyan-400 mb-2" />
              <div className="text-sm font-semibold text-slate-100">Guided Security AI</div>
              <div className="text-xs text-slate-400 mt-1">Defensive triage help tailored to your findings.</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
