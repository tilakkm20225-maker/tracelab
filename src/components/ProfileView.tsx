import { useState } from 'react';
import { CheckCircle2, LogOut, AlertCircle, User } from 'lucide-react';
import { formatTimestamp } from '../lib/data';
import type { UserProfile } from '../types';

interface ProfileViewProps {
  profile: UserProfile | null;
  stats: {
    vulnerabilities: number;
    assessments: number;
    reports: number;
    lessonsCompleted: number;
  };
  onSaveProfile: (updates: {
    displayName: string;
    jobTitle: string;
    organization: string;
  }) => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function ProfileView({
  profile,
  stats,
  onSaveProfile,
  onSignOut,
}: ProfileViewProps) {
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [jobTitle, setJobTitle] = useState(profile?.jobTitle || '');
  const [organization, setOrganization] = useState(profile?.organization || '');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setError(null);
    try {
      await onSaveProfile({ displayName, jobTitle, organization });
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6 view-enter">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-50">Analyst Profile</h1>
        <p className="text-sm text-slate-400 mt-1">
          Manage your identity metadata used across TraceLab and exported VAPT reports.
        </p>
      </div>

      {/* Overview Card */}
      <div className="bg-[#0F1623] border border-slate-800/80 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4 min-w-0">
          {profile?.photoURL ? (
            <img
              src={profile.photoURL}
              alt={profile.displayName}
              referrerPolicy="no-referrer"
              className="w-14 h-14 rounded-full object-cover border border-slate-700 shrink-0"
            />
          ) : (
            <div className="w-14 h-14 rounded-full bg-[#141C2B] border border-slate-700 flex items-center justify-center shrink-0">
              <User className="w-6 h-6 text-slate-400" />
            </div>
          )}
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-100 truncate">
              {profile?.displayName || 'Security Analyst'}
            </h2>
            <p className="text-xs text-slate-400 truncate">{profile?.email}</p>
            <p className="text-xs text-slate-500 mt-1">
              Joined {formatTimestamp(profile?.createdAt)}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void onSignOut()}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-200 hover:text-red-300 bg-[#141C2B] hover:bg-red-950/30 border border-slate-700 rounded-lg transition-colors self-start sm:self-center cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>

      {/* Stats Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Vulnerabilities', value: stats.vulnerabilities },
          { label: 'Assessments', value: stats.assessments },
          { label: 'Saved Reports', value: stats.reports },
          { label: 'Lessons Done', value: stats.lessonsCompleted },
        ].map((item) => (
          <div key={item.label} className="bg-[#0F1623] border border-slate-800/80 rounded-xl p-4">
            <div className="text-xs text-slate-400">{item.label}</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-slate-50 mt-1">
              {item.value}
            </div>
          </div>
        ))}
      </div>

      {/* Edit Profile Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-[#0F1623] border border-slate-800/80 rounded-xl p-6 space-y-5"
      >
        <h2 className="text-base font-semibold text-slate-100">Profile Details</h2>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Display Name</label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#090D16] border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-cyan-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Role / Job Title</label>
              <input
                type="text"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="Security Analyst"
                className="w-full px-3 py-2 text-sm bg-[#090D16] border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-cyan-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Organization</label>
              <input
                type="text"
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                placeholder="TraceLab Workspace"
                className="w-full px-3 py-2 text-sm bg-[#090D16] border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-cyan-500"
              />
            </div>
          </div>
        </div>

        {error && (
          <div className="flex items-start gap-2 text-xs text-red-300 bg-red-950/30 border border-red-900/60 rounded-lg p-3">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
        {saved && (
          <div className="flex items-center gap-2 text-xs text-emerald-400">
            <CheckCircle2 className="w-4 h-4" />
            Profile updated in Firestore.
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2 text-xs font-medium bg-cyan-600 hover:bg-cyan-500 disabled:opacity-60 text-white rounded-lg cursor-pointer"
        >
          {saving ? 'Saving...' : 'Save Profile'}
        </button>
      </form>
    </div>
  );
}
