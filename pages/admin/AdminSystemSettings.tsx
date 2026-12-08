import React, { useState } from 'react';
import { KeyRound, Lock, RefreshCw, ShieldCheck } from 'lucide-react';
import { useFirebase } from '../../hooks/useFirebase';

const AdminSystemSettings: React.FC = () => {
  const {
    state,
    updateSettings,
    programmes,
    globalUsers,
    refreshAllProgrammesData,
    loadingAllProgrammes,
  } = useFirebase();

  const [adminCode, setAdminCode] = useState(state?.settings.adminAccessCode || '1234');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const handleSaveAdminCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminCode.trim()) return;
    await updateSettings({ adminAccessCode: adminCode.trim() });
    setSavedNotice('Updated Admin Access Code for security-protected overrides.');
    setTimeout(() => setSavedNotice(null), 3500);
  };

  return (
    <div className="space-y-6 pb-20 animate-in fade-in duration-300">
      <div className="rounded-2xl bg-white dark:bg-[#141416] border border-[#EAE4DD] dark:border-zinc-800 p-5 sm:p-6 shadow-soft-card">
        <h2 className="text-xl sm:text-2xl font-bold font-serif text-[#1C1917] dark:text-white">System Settings</h2>
        <p className="text-xs sm:text-sm text-[#6B645E] dark:text-zinc-400 mt-0.5">
          Root-Admin security governance, cross-programme isolation status, and global operator credentials.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-white dark:bg-[#141416] border border-[#EAE4DD] dark:border-zinc-800 p-5 sm:p-6 shadow-soft-card space-y-4">
          <div className="flex items-center gap-2">
            <KeyRound size={17} className="text-[#385596] dark:text-blue-400" />
            <h3 className="text-base font-bold text-[#1C1917] dark:text-white">Admin Authorization Code</h3>
          </div>
          <p className="text-xs text-[#6B645E] dark:text-zinc-400">
            Only the root Admin handle can view or modify this code. Used for sensitive protected edits and security verifications.
          </p>
          <form onSubmit={handleSaveAdminCode} className="flex gap-2">
            <input
              type="text"
              value={adminCode}
              onChange={e => setAdminCode(e.target.value)}
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#FAF6F2] dark:bg-zinc-900 border border-[#EAE4DD] dark:border-zinc-800 text-sm font-mono outline-none focus:border-[#385596]"
            />
            <button type="submit" className="px-4 py-2.5 rounded-xl bg-[#385596] hover:bg-[#2E467D] text-white text-xs font-semibold">
              Update Code
            </button>
          </form>
          {savedNotice && <p className="text-xs font-medium text-emerald-600">{savedNotice}</p>}
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#141416] border border-[#EAE4DD] dark:border-zinc-800 p-5 sm:p-6 shadow-soft-card space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck size={17} className="text-emerald-600" />
            <h3 className="text-base font-bold text-[#1C1917] dark:text-white">Programme Isolation Architecture</h3>
          </div>
          <div className="space-y-2 text-xs text-[#57534E] dark:text-zinc-300">
            <p className="flex items-center gap-2"><Lock size={13} className="text-emerald-600 shrink-0" /> Strict Firestore path confinement: <span className="font-mono">/programmes/{'{programmeId}'}/data/*</span></p>
            <p className="flex items-center gap-2"><Lock size={13} className="text-emerald-600 shrink-0" /> Archived programmes locked against manager edits & reopen attempts</p>
            <p className="flex items-center gap-2"><Lock size={13} className="text-emerald-600 shrink-0" /> Active Workspaces: <strong>{programmes.length}</strong> · Global Registry Users: <strong>{globalUsers.length}</strong></p>
          </div>
          <button
            onClick={refreshAllProgrammesData}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#EAE4DD] dark:border-zinc-700 bg-[#FAF6F2] dark:bg-zinc-900 text-xs font-semibold hover:bg-[#F2EDE7]"
          >
            <RefreshCw size={13} /> {loadingAllProgrammes ? 'Resyncing...' : 'Re-sync All Programme Snapshots'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default AdminSystemSettings;
