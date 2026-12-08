import React, { useMemo } from 'react';
import {
  Activity, ArrowRight, CheckCircle2, ClipboardList, FolderKanban,
  Layers, PauseCircle, ShieldCheck, Trophy, Users, History, Database
} from 'lucide-react';
import { useFirebase } from '../../hooks/useFirebase';
import { ADMIN_TABS } from '../../constants';
import { ResultStatus, UserRole } from '../../types';

const STATUS_BADGE: Record<string, string> = {
  Active: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60',
  Draft: 'bg-stone-100 text-stone-700 border-stone-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700',
  Paused: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60',
  Completed: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800/60',
  Archived: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/60',
};

const AdminOverview: React.FC = () => {
  const {
    programmes,
    globalUsers,
    allProgrammesData,
    loadingAllProgrammes,
    auditLogs,
    programmeBackups,
    setAdminActiveTab,
    openReadOnlyPreview,
    refreshAllProgrammesData,
  } = useFirebase();

  const managers = useMemo(
    () => globalUsers.filter(u => u.username.toLowerCase() !== 'admin' && u.role === UserRole.MANAGER),
    [globalUsers]
  );

  const metrics = useMemo(() => {
    let totalParticipants = 0;
    let totalItems = 0;
    let totalDeclared = 0;
    let totalSchedules = 0;
    let totalTeams = 0;

    programmes.forEach(p => {
      const pState = allProgrammesData[p.id];
      if (!pState) return;
      totalParticipants += pState.participants?.length || 0;
      totalItems += pState.items?.length || 0;
      totalTeams += pState.teams?.length || 0;
      totalSchedules += pState.schedule?.length || 0;
      totalDeclared += (pState.results || []).filter(r => r.status === ResultStatus.DECLARED).length;
    });

    const activeProgrammes = programmes.filter(p => p.status === 'Active').length;
    const pausedProgrammes = programmes.filter(p => p.status === 'Paused').length;
    const activeManagers = managers.filter(m => (m.status || 'active') === 'active').length;

    return {
      totalProgrammes: programmes.length,
      activeProgrammes,
      pausedProgrammes,
      totalManagers: managers.length,
      activeManagers,
      totalParticipants,
      totalItems,
      totalTeams,
      totalDeclared,
      totalSchedules,
    };
  }, [programmes, managers, allProgrammesData]);

  return (
    <div className="space-y-6 pb-20 animate-in fade-in duration-300">
      {/* Header Banner */}
      <div className="rounded-2xl bg-white dark:bg-[#141416] border border-[#EAE4DD] dark:border-zinc-800 p-6 sm:p-8 shadow-soft-card">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EEF4FF] dark:bg-blue-950/40 border border-[#C7D8F5] dark:border-blue-900/60 text-[#385596] dark:text-blue-300 text-xs font-semibold mb-3">
              <ShieldCheck size={13} />
              Central Multi-Programme Governance
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold font-serif text-[#1C1917] dark:text-white tracking-tight">
              Admin Management Console
            </h2>
            <p className="text-sm text-[#6B645E] dark:text-zinc-400 mt-1 max-w-2xl">
              Oversee concurrent programmes, isolate manager workspaces, manage participant ownership transfers, and inspect continuity & audit history.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={refreshAllProgrammesData}
              className="px-4 py-2 rounded-full border border-[#EAE4DD] dark:border-zinc-700 bg-[#FAF6F2] dark:bg-zinc-900 text-xs font-semibold text-[#1C1917] dark:text-zinc-200 hover:bg-[#F2EDE7] dark:hover:bg-zinc-800 transition-colors"
            >
              {loadingAllProgrammes ? 'Syncing...' : 'Refresh Telemetry'}
            </button>
            <button
              onClick={() => setAdminActiveTab(ADMIN_TABS.MANAGER_CONTINUITY)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#385596] hover:bg-[#2E467D] text-white text-xs font-semibold transition-colors"
            >
              Manager Continuity <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Primary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          onClick={() => setAdminActiveTab(ADMIN_TABS.PROGRAMMES)}
          className="text-left p-5 rounded-2xl bg-white dark:bg-[#141416] border border-[#EAE4DD] dark:border-zinc-800 hover:border-[#385596]/40 transition-all shadow-soft-card"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="p-2.5 rounded-xl bg-[#EEF4FF] dark:bg-blue-950/40 text-[#385596] dark:text-blue-400">
              <FolderKanban size={18} />
            </span>
            <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">{metrics.activeProgrammes} Active</span>
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-[#1C1917] dark:text-white tabular-nums">{metrics.totalProgrammes}</p>
          <p className="text-xs font-medium text-[#6B645E] dark:text-zinc-400 mt-0.5">Programmes</p>
        </button>

        <button
          onClick={() => setAdminActiveTab(ADMIN_TABS.MANAGERS)}
          className="text-left p-5 rounded-2xl bg-white dark:bg-[#141416] border border-[#EAE4DD] dark:border-zinc-800 hover:border-[#385596]/40 transition-all shadow-soft-card"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400">
              <Users size={18} />
            </span>
            <span className="text-[11px] font-semibold text-[#6B645E] dark:text-zinc-400">{metrics.activeManagers} Active</span>
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-[#1C1917] dark:text-white tabular-nums">{metrics.totalManagers}</p>
          <p className="text-xs font-medium text-[#6B645E] dark:text-zinc-400 mt-0.5">Manager Accounts</p>
        </button>

        <button
          onClick={() => setAdminActiveTab(ADMIN_TABS.PARTICIPANTS_OWNERSHIP)}
          className="text-left p-5 rounded-2xl bg-white dark:bg-[#141416] border border-[#EAE4DD] dark:border-zinc-800 hover:border-[#385596]/40 transition-all shadow-soft-card"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400">
              <ClipboardList size={18} />
            </span>
            <span className="text-[11px] font-semibold text-[#6B645E] dark:text-zinc-400">{metrics.totalTeams} Teams</span>
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-[#1C1917] dark:text-white tabular-nums">{metrics.totalParticipants}</p>
          <p className="text-xs font-medium text-[#6B645E] dark:text-zinc-400 mt-0.5">Total Participants</p>
        </button>

        <button
          onClick={() => setAdminActiveTab(ADMIN_TABS.BACKUP_RESTORE)}
          className="text-left p-5 rounded-2xl bg-white dark:bg-[#141416] border border-[#EAE4DD] dark:border-zinc-800 hover:border-[#385596]/40 transition-all shadow-soft-card"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-amazio-primary dark:text-rose-400">
              <Trophy size={18} />
            </span>
            <span className="text-[11px] font-semibold text-[#6B645E] dark:text-zinc-400">{metrics.totalItems} Items</span>
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-[#1C1917] dark:text-white tabular-nums">{metrics.totalDeclared}</p>
          <p className="text-xs font-medium text-[#6B645E] dark:text-zinc-400 mt-0.5">Declared Results</p>
        </button>
      </div>

      {/* Programmes Overview Table & Recent Audit Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#141416] border border-[#EAE4DD] dark:border-zinc-800 p-5 sm:p-6 shadow-soft-card">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-[#1C1917] dark:text-white">Programme Workspaces</h3>
              <p className="text-xs text-[#6B645E] dark:text-zinc-400">Live status across isolated workspaces</p>
            </div>
            <button
              onClick={() => setAdminActiveTab(ADMIN_TABS.PROGRAMMES)}
              className="text-xs font-semibold text-[#385596] dark:text-blue-400 hover:underline flex items-center gap-1"
            >
              Manage All <ArrowRight size={13} />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#EAE4DD] dark:border-zinc-800 text-[#6B645E] dark:text-zinc-400">
                  <th className="py-2.5 pr-3 font-semibold">Programme</th>
                  <th className="py-2.5 px-3 font-semibold">Status</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Participants</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Declared</th>
                  <th className="py-2.5 pl-3 font-semibold text-right">Preview</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2EDE7] dark:divide-zinc-800/70">
                {programmes.map(prog => {
                  const pState = allProgrammesData[prog.id];
                  const pCount = pState?.participants?.length || 0;
                  const iCount = pState?.items?.length || 0;
                  const dCount = (pState?.results || []).filter(r => r.status === ResultStatus.DECLARED).length;
                  const assignedNames = managers
                    .filter(m => prog.assignedManagerIds.includes(m.id))
                    .map(m => m.username)
                    .join(', ') || 'Unassigned';

                  return (
                    <tr key={prog.id} className="hover:bg-[#FAF6F2]/60 dark:hover:bg-white/[0.02]">
                      <td className="py-3 pr-3">
                        <p className="font-semibold text-[#1C1917] dark:text-zinc-100">{prog.name}</p>
                        <p className="text-[11px] text-[#78716C] dark:text-zinc-400">Ed. {prog.editionNumber} ({prog.editionYear}) · {assignedNames}</p>
                      </td>
                      <td className="py-3 px-3">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${STATUS_BADGE[prog.status] || STATUS_BADGE.Draft}`}>
                          {prog.status}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-semibold tabular-nums text-[#1C1917] dark:text-zinc-200">{pCount}</td>
                      <td className="py-3 px-3 text-right font-semibold tabular-nums text-[#1C1917] dark:text-zinc-200">{dCount}/{iCount}</td>
                      <td className="py-3 pl-3 text-right">
                        <button
                          onClick={() => openReadOnlyPreview(prog.id)}
                          className="px-2.5 py-1 rounded-full bg-[#EEF4FF] dark:bg-blue-950/40 text-[#385596] dark:text-blue-300 hover:bg-[#E0EBFF] text-[11px] font-semibold"
                        >
                          Read-Only
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {programmes.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-[#78716C] dark:text-zinc-500">No programmes configured yet.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#141416] border border-[#EAE4DD] dark:border-zinc-800 p-5 sm:p-6 shadow-soft-card">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-[#1C1917] dark:text-white">Recent Audit Activity</h3>
              <p className="text-xs text-[#6B645E] dark:text-zinc-400">Immutable governance trail</p>
            </div>
            <button
              onClick={() => setAdminActiveTab(ADMIN_TABS.AUDIT_LOGS)}
              className="text-xs font-semibold text-[#385596] dark:text-blue-400 hover:underline flex items-center gap-1"
            >
              Full Log <ArrowRight size={13} />
            </button>
          </div>

          <div className="space-y-3">
            {auditLogs.slice(0, 6).map(log => (
              <div key={log.id} className="p-3 rounded-xl bg-[#FAF6F2]/75 dark:bg-zinc-900/60 border border-[#EAE4DD] dark:border-zinc-800">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-[#385596] dark:text-blue-400">{log.action}</span>
                  <span className="text-[10px] text-[#78716C] dark:text-zinc-500 tabular-nums">
                    {new Date(log.timestamp).toLocaleString()}
                  </span>
                </div>
                <p className="text-xs font-medium text-[#1C1917] dark:text-zinc-200 mt-1">{log.affectedRecord}</p>
                <p className="text-[11px] text-[#6B645E] dark:text-zinc-400 mt-0.5">
                  By {log.actor} ({log.actorRole}) {log.programmeName ? `· ${log.programmeName}` : ''}
                </p>
              </div>
            ))}
            {auditLogs.length === 0 && (
              <div className="py-10 text-center text-xs text-[#78716C] dark:text-zinc-500">
                No audit events recorded yet.
              </div>
            )}
          </div>

          <div className="mt-4 pt-4 border-t border-[#EAE4DD] dark:border-zinc-800 grid grid-cols-2 gap-2 text-xs">
            <div className="p-2.5 rounded-xl bg-[#FAF6F2] dark:bg-zinc-900 flex items-center gap-2">
              <Database size={14} className="text-[#385596] dark:text-blue-400" />
              <div>
                <p className="font-bold text-[#1C1917] dark:text-white tabular-nums">{programmeBackups.length}</p>
                <p className="text-[10px] text-[#6B645E] dark:text-zinc-400">Saved Snapshots</p>
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#FAF6F2] dark:bg-zinc-900 flex items-center gap-2">
              {metrics.pausedProgrammes > 0 ? <PauseCircle size={14} className="text-amber-600" /> : <CheckCircle2 size={14} className="text-emerald-600" />}
              <div>
                <p className="font-bold text-[#1C1917] dark:text-white tabular-nums">{metrics.pausedProgrammes}</p>
                <p className="text-[10px] text-[#6B645E] dark:text-zinc-400">Paused Programmes</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          onClick={() => setAdminActiveTab(ADMIN_TABS.ACCESS_PERMISSIONS)}
          className="p-4 rounded-2xl bg-white dark:bg-[#141416] border border-[#EAE4DD] dark:border-zinc-800 hover:border-[#385596]/40 text-left transition-all flex items-center justify-between"
        >
          <div>
            <p className="text-sm font-bold text-[#1C1917] dark:text-white">Access & Permissions</p>
            <p className="text-xs text-[#6B645E] dark:text-zinc-400 mt-0.5">Role templates & sidebar visibility</p>
          </div>
          <Layers size={18} className="text-[#385596] dark:text-blue-400 shrink-0" />
        </button>

        <button
          onClick={() => setAdminActiveTab(ADMIN_TABS.PARTICIPANTS_OWNERSHIP)}
          className="p-4 rounded-2xl bg-white dark:bg-[#141416] border border-[#EAE4DD] dark:border-zinc-800 hover:border-[#385596]/40 text-left transition-all flex items-center justify-between"
        >
          <div>
            <p className="text-sm font-bold text-[#1C1917] dark:text-white">Participants & Ownership</p>
            <p className="text-xs text-[#6B645E] dark:text-zinc-400 mt-0.5">Transfer records without data loss</p>
          </div>
          <Activity size={18} className="text-emerald-600 shrink-0" />
        </button>

        <button
          onClick={() => setAdminActiveTab(ADMIN_TABS.MANAGER_CONTINUITY)}
          className="p-4 rounded-2xl bg-white dark:bg-[#141416] border border-[#EAE4DD] dark:border-zinc-800 hover:border-[#385596]/40 text-left transition-all flex items-center justify-between"
        >
          <div>
            <p className="text-sm font-bold text-[#1C1917] dark:text-white">Manager Continuity</p>
            <p className="text-xs text-[#6B645E] dark:text-zinc-400 mt-0.5">Progress, handover notes & backups</p>
          </div>
          <History size={18} className="text-amber-600 shrink-0" />
        </button>
      </div>
    </div>
  );
};

export default AdminOverview;
