import React, { useMemo, useState } from 'react';
import {
  Archive, ArrowRightLeft, Database, Eye, FileText, History, MessageSquarePlus,
  Pause, Play, RefreshCw, RotateCcw, Settings2, Trash2, X, CheckCircle2, Activity
} from 'lucide-react';
import { useFirebase } from '../../hooks/useFirebase';
import {
  ContinuityNote,
  ContinuityStatus,
  Programme,
  ProgrammeBackup,
  ProgrammeStatus,
  ResultStatus,
  User,
  UserRole,
} from '../../types';

interface ContinuityRow {
  manager: User | null;
  managerName: string;
  programme: Programme;
  participants: number;
  events: number;
  regProgress: number;
  judgeProgress: number;
  declProgress: number;
  lastActivity: string;
  lastSaved: string;
  continuityStatus: ContinuityStatus;
}

const CONTINUITY_BADGE: Record<ContinuityStatus, string> = {
  Healthy: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60',
  'Attention Needed': 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60',
  Paused: 'bg-stone-100 text-stone-700 border-stone-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700',
  'Handover Pending': 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800/60',
  Archived: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/60',
};

const PROG_STATUS_BADGE: Record<ProgrammeStatus, string> = {
  Draft: 'bg-stone-100 text-stone-700 dark:bg-zinc-800 dark:text-zinc-300',
  Active: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300',
  Paused: 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300',
  Completed: 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300',
  Archived: 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300',
};

type ContinuityDetailTab = 'overview' | 'workspace' | 'history' | 'backups' | 'notes' | 'actions';

const ManagerContinuity: React.FC = () => {
  const {
    programmes,
    globalUsers,
    allProgrammesData,
    auditLogs,
    programmeBackups,
    changeProgrammeStatus,
    assignProgrammeManagers,
    addContinuityNote,
    deleteContinuityNote,
    createProgrammeBackup,
    restoreProgrammeBackup,
    openReadOnlyPreview,
    refreshAllProgrammesData,
  } = useFirebase();

  const [selectedRowKey, setSelectedRowKey] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<ContinuityDetailTab>('overview');
  const [noteInput, setNoteInput] = useState('');
  const [noteCategory, setNoteCategory] = useState<ContinuityNote['category']>('status');
  const [transferManagerId, setTransferManagerId] = useState('');
  const [restoreConfirmBackup, setRestoreConfirmBackup] = useState<ProgrammeBackup | null>(null);
  const [createPreBackupOnRestore, setCreatePreBackupOnRestore] = useState(true);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const managers = useMemo(
    () => globalUsers.filter(u => u.username.toLowerCase() !== 'admin' && u.role === UserRole.MANAGER),
    [globalUsers]
  );

  const rows = useMemo<ContinuityRow[]>(() => {
    const list: ContinuityRow[] = [];

    const buildRow = (prog: Programme, mgr: User | null): ContinuityRow => {
      const pState = allProgrammesData[prog.id];
      const participants = pState?.participants?.length || 0;
      const items = pState?.items?.length || 0;
      const schedules = pState?.schedule?.length || 0;
      const eventsCount = schedules > 0 ? schedules : items;

      // Registration Progress: percentage of teams with participants OR participants enrolled in at least 1 item
      const enrolledParticipants = (pState?.participants || []).filter(p => (p.itemIds || []).length > 0).length;
      const regProgress = participants > 0 ? Math.round((enrolledParticipants / participants) * 100) : 0;

      // Judgement Progress: percentage of items that have marks uploaded/updated/declared
      const scoredItemsCount = (pState?.results || []).filter(
        r => r.status === ResultStatus.UPLOADED || r.status === ResultStatus.UPDATED || r.status === ResultStatus.DECLARED
      ).length;
      const judgeProgress = items > 0 ? Math.min(100, Math.round((scoredItemsCount / items) * 100)) : 0;

      // Declaration Progress: percentage of items officially declared
      const declaredCount = (pState?.results || []).filter(r => r.status === ResultStatus.DECLARED).length;
      const declProgress = items > 0 ? Math.min(100, Math.round((declaredCount / items) * 100)) : 0;

      let continuityStatus: ContinuityStatus = prog.continuityStatus || 'Healthy';
      if (prog.status === 'Archived') continuityStatus = 'Archived';
      else if (prog.status === 'Paused') continuityStatus = 'Paused';
      else if (!mgr || (mgr.status || 'active') === 'inactive') continuityStatus = 'Handover Pending';
      else if (items > 0 && participants === 0) continuityStatus = 'Attention Needed';

      return {
        manager: mgr,
        managerName: mgr ? `${mgr.username}${(mgr.status || 'active') === 'inactive' ? ' (Inactive)' : ''}` : 'Unassigned',
        programme: prog,
        participants,
        events: eventsCount,
        regProgress,
        judgeProgress,
        declProgress,
        lastActivity: prog.lastActivityAt || prog.updatedAt,
        lastSaved: prog.lastSavedAt || prog.updatedAt,
        continuityStatus,
      };
    };

    programmes.forEach(prog => {
      const assignedIds = prog.assignedManagerIds || [];
      if (assignedIds.length === 0) {
        list.push(buildRow(prog, null));
      } else {
        assignedIds.forEach(mgrId => {
          const mgr = managers.find(m => m.id === mgrId) || null;
          list.push(buildRow(prog, mgr));
        });
      }
    });

    return list;
  }, [programmes, managers, allProgrammesData]);

  const selectedRow = useMemo(() => {
    if (!selectedRowKey) return null;
    return rows.find(r => `${r.programme.id}::${r.manager?.id || 'unassigned'}` === selectedRowKey) || null;
  }, [rows, selectedRowKey]);

  const selectedProgrammeState = selectedRow ? allProgrammesData[selectedRow.programme.id] : undefined;
  const selectedProgrammeBackups = useMemo(
    () => selectedRow ? programmeBackups.filter(b => b.programmeId === selectedRow.programme.id) : [],
    [programmeBackups, selectedRow]
  );
  const selectedProgrammeLogs = useMemo(
    () => selectedRow ? auditLogs.filter(l => l.programmeId === selectedRow.programme.id) : [],
    [auditLogs, selectedRow]
  );

  const handleOpenRow = (row: ContinuityRow) => {
    setSelectedRowKey(`${row.programme.id}::${row.manager?.id || 'unassigned'}`);
    setDetailTab('overview');
    setTransferManagerId(managers.find(m => m.id !== row.manager?.id)?.id || managers[0]?.id || '');
    setActionMsg(null);
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRow || !noteInput.trim()) return;
    await addContinuityNote(selectedRow.programme.id, noteInput.trim(), noteCategory);
    setNoteInput('');
    setActionMsg('Continuity note saved.');
  };

  const handleTransferOwnership = async () => {
    if (!selectedRow || !transferManagerId) return;
    const current = selectedRow.programme.assignedManagerIds || [];
    const next = Array.from(new Set([...current.filter(id => id !== selectedRow.manager?.id), transferManagerId]));
    await assignProgrammeManagers(selectedRow.programme.id, next, transferManagerId);
    const targetName = managers.find(m => m.id === transferManagerId)?.username || transferManagerId;
    setActionMsg(`Programme ownership transferred to "${targetName}".`);
  };

  const handleConfirmRestore = async () => {
    if (!selectedRow || !restoreConfirmBackup) return;
    await restoreProgrammeBackup(selectedRow.programme.id, restoreConfirmBackup, createPreBackupOnRestore);
    setRestoreConfirmBackup(null);
    setActionMsg(
      createPreBackupOnRestore
        ? `Restored snapshot "${restoreConfirmBackup.label}" cleanly. A pre-restore safety snapshot of prior active data was preserved.`
        : `Restored snapshot "${restoreConfirmBackup.label}".`
    );
  };

  return (
    <div className="space-y-6 pb-20 animate-in fade-in duration-300">
      <div className="rounded-2xl bg-white dark:bg-[#141416] border border-[#EAE4DD] dark:border-zinc-800 p-5 sm:p-6 shadow-soft-card">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold font-serif text-[#1C1917] dark:text-white">Manager Continuity</h2>
            <p className="text-xs sm:text-sm text-[#6B645E] dark:text-zinc-400 mt-0.5">
              Monitor operational progress, workspace snapshots, handover notes, and programme continuity across every assigned manager.
            </p>
          </div>
          <button
            onClick={refreshAllProgrammesData}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#EAE4DD] dark:border-zinc-700 bg-[#FAF6F2] dark:bg-zinc-900 text-xs font-semibold hover:bg-[#F2EDE7] self-start sm:self-auto"
          >
            <RefreshCw size={14} /> Refresh Progress
          </button>
        </div>

        {actionMsg && (
          <div className="mt-4 px-4 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 text-xs font-medium text-emerald-800 dark:text-emerald-300 flex items-center justify-between">
            <span>{actionMsg}</span>
            <button onClick={() => setActionMsg(null)}><X size={14} /></button>
          </div>
        )}
      </div>

      {/* Required Continuity Table */}
      <div className="rounded-2xl bg-white dark:bg-[#141416] border border-[#EAE4DD] dark:border-zinc-800 shadow-soft-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FAF6F2] dark:bg-zinc-900/70 border-b border-[#EAE4DD] dark:border-zinc-800 text-[#6B645E] dark:text-zinc-400 whitespace-nowrap">
                <th className="py-3 px-3.5 font-semibold">Manager Name</th>
                <th className="py-3 px-3.5 font-semibold">Programme Name</th>
                <th className="py-3 px-3 font-semibold">Programme Status</th>
                <th className="py-3 px-3 font-semibold text-right">Participants</th>
                <th className="py-3 px-3 font-semibold text-right">Events</th>
                <th className="py-3 px-3 font-semibold">Registration Progress</th>
                <th className="py-3 px-3 font-semibold">Judgement Progress</th>
                <th className="py-3 px-3 font-semibold">Declaration Progress</th>
                <th className="py-3 px-3 font-semibold">Last Activity</th>
                <th className="py-3 px-3 font-semibold">Last Saved</th>
                <th className="py-3 px-3.5 font-semibold">Continuity Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2EDE7] dark:divide-zinc-800/70">
              {rows.map(row => {
                const key = `${row.programme.id}::${row.manager?.id || 'unassigned'}`;
                const isSelected = selectedRowKey === key;
                return (
                  <tr
                    key={key}
                    onClick={() => handleOpenRow(row)}
                    className={`cursor-pointer transition-colors ${isSelected ? 'bg-[#EEF4FF]/60 dark:bg-blue-950/25' : 'hover:bg-[#FAF6F2]/70 dark:hover:bg-white/[0.03]'}`}
                  >
                    <td className="py-3 px-3.5 font-bold text-[#1C1917] dark:text-white whitespace-nowrap">{row.managerName}</td>
                    <td className="py-3 px-3.5 font-semibold text-[#385596] dark:text-blue-400 whitespace-nowrap">{row.programme.name}</td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${PROG_STATUS_BADGE[row.programme.status]}`}>
                        {row.programme.status}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-semibold tabular-nums">{row.participants}</td>
                    <td className="py-3 px-3 text-right font-semibold tabular-nums">{row.events}</td>
                    <td className="py-3 px-3 min-w-[120px]">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 rounded-full bg-[#F2EDE7] dark:bg-zinc-800 overflow-hidden">
                          <div className="h-full bg-[#385596] rounded-full" style={{ width: `${row.regProgress}%` }} />
                        </div>
                        <span className="tabular-nums font-semibold w-8 text-right">{row.regProgress}%</span>
                      </div>
                    </td>
                    <td className="py-3 px-3 min-w-[120px]">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 rounded-full bg-[#F2EDE7] dark:bg-zinc-800 overflow-hidden">
                          <div className="h-full bg-amber-500 rounded-full" style={{ width: `${row.judgeProgress}%` }} />
                        </div>
                        <span className="tabular-nums font-semibold w-8 text-right">{row.judgeProgress}%</span>
                      </div>
                    </td>
                    <td className="py-3 px-3 min-w-[120px]">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 rounded-full bg-[#F2EDE7] dark:bg-zinc-800 overflow-hidden">
                          <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${row.declProgress}%` }} />
                        </div>
                        <span className="tabular-nums font-semibold w-8 text-right">{row.declProgress}%</span>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-[11px] text-[#6B645E] dark:text-zinc-400 whitespace-nowrap tabular-nums">
                      {new Date(row.lastActivity).toLocaleDateString()}
                    </td>
                    <td className="py-3 px-3 text-[11px] text-[#6B645E] dark:text-zinc-400 whitespace-nowrap tabular-nums">
                      {new Date(row.lastSaved).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${CONTINUITY_BADGE[row.continuityStatus]}`}>
                        {row.continuityStatus}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detailed Continuity View */}
      {selectedRow && (
        <div className="rounded-2xl bg-white dark:bg-[#141416] border border-[#EAE4DD] dark:border-zinc-800 p-5 sm:p-6 shadow-soft-card animate-in fade-in duration-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#EAE4DD] dark:border-zinc-800">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#385596] dark:text-blue-400">Continuity Dossier</p>
              <h3 className="text-lg sm:text-xl font-bold text-[#1C1917] dark:text-white">
                {selectedRow.managerName} · {selectedRow.programme.name}
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => openReadOnlyPreview(selectedRow.programme.id, selectedRow.manager?.id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#385596] text-white text-xs font-semibold hover:bg-[#2E467D]"
              >
                <Eye size={14} /> Open Read-Only Workspace Preview
              </button>
              <button onClick={() => setSelectedRowKey(null)} className="p-2 rounded-full border border-[#EAE4DD] dark:border-zinc-700"><X size={15} /></button>
            </div>
          </div>

          {/* 6 Required Tabs */}
          <div className="flex flex-wrap gap-1.5 mt-4 mb-5">
            {([
              { id: 'overview', label: 'Overview', icon: Activity },
              { id: 'workspace', label: 'Workspace State', icon: Settings2 },
              { id: 'history', label: 'History', icon: History },
              { id: 'backups', label: 'Backups', icon: Database },
              { id: 'notes', label: 'Continuity Notes', icon: FileText },
              { id: 'actions', label: 'Actions', icon: CheckCircle2 },
            ] as const).map(tab => (
              <button
                key={tab.id}
                onClick={() => setDetailTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${detailTab === tab.id ? 'bg-[#385596] text-white' : 'bg-[#FAF6F2] dark:bg-zinc-900 text-[#57534E] dark:text-zinc-400 border border-[#EAE4DD] dark:border-zinc-800'}`}
              >
                <tab.icon size={13} /> {tab.label}
              </button>
            ))}
          </div>

          {/* Overview Tab */}
          {detailTab === 'overview' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-[#FAF6F2]/75 dark:bg-zinc-900/60 border border-[#EAE4DD] dark:border-zinc-800 space-y-1.5">
                <p className="font-bold text-[#1C1917] dark:text-white mb-2">Programme Identity</p>
                <p><span className="text-[#78716C]">Programme ID:</span> <span className="font-mono">{selectedRow.programme.id}</span></p>
                <p><span className="text-[#78716C]">Edition:</span> {selectedRow.programme.editionNumber} ({selectedRow.programme.editionYear})</p>
                <p><span className="text-[#78716C]">Status:</span> {selectedRow.programme.status}</p>
                <p><span className="text-[#78716C]">Continuity:</span> {selectedRow.continuityStatus}</p>
              </div>
              <div className="p-4 rounded-xl bg-[#FAF6F2]/75 dark:bg-zinc-900/60 border border-[#EAE4DD] dark:border-zinc-800 space-y-1.5">
                <p className="font-bold text-[#1C1917] dark:text-white mb-2">Manager & Activity</p>
                <p><span className="text-[#78716C]">Manager:</span> {selectedRow.managerName}</p>
                <p><span className="text-[#78716C]">Last Activity:</span> {new Date(selectedRow.lastActivity).toLocaleString()}</p>
                <p><span className="text-[#78716C]">Last Saved:</span> {new Date(selectedRow.lastSaved).toLocaleString()}</p>
                <p><span className="text-[#78716C]">Summary:</span> {selectedRow.programme.lastActivitySummary || 'Operational'}</p>
              </div>
              <div className="p-4 rounded-xl bg-[#FAF6F2]/75 dark:bg-zinc-900/60 border border-[#EAE4DD] dark:border-zinc-800 space-y-2">
                <p className="font-bold text-[#1C1917] dark:text-white">Milestones</p>
                <p>Registration Completion: <strong>{selectedRow.regProgress}%</strong></p>
                <p>Judgement Completion: <strong>{selectedRow.judgeProgress}%</strong></p>
                <p>Declaration Completion: <strong>{selectedRow.declProgress}%</strong></p>
              </div>
            </div>
          )}

          {/* Workspace State Tab */}
          {detailTab === 'workspace' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-[#FAF6F2]/75 dark:bg-zinc-900/60 border border-[#EAE4DD] dark:border-zinc-800 space-y-2">
                <p className="font-bold text-[#1C1917] dark:text-white">Workspace Record Counts</p>
                <div className="grid grid-cols-2 gap-2">
                  <p>Participants: <strong>{selectedProgrammeState?.participants?.length || 0}</strong></p>
                  <p>Teams: <strong>{selectedProgrammeState?.teams?.length || 0}</strong></p>
                  <p>Categories: <strong>{selectedProgrammeState?.categories?.length || 0}</strong></p>
                  <p>Items: <strong>{selectedProgrammeState?.items?.length || 0}</strong></p>
                  <p>Judges: <strong>{selectedProgrammeState?.judges?.length || 0}</strong></p>
                  <p>Scheduled Events: <strong>{selectedProgrammeState?.schedule?.length || 0}</strong></p>
                  <p>Tabulations: <strong>{selectedProgrammeState?.tabulation?.length || 0}</strong></p>
                  <p>Results Docs: <strong>{selectedProgrammeState?.results?.length || 0}</strong></p>
                </div>
              </div>
              <div className="p-4 rounded-xl bg-[#FAF6F2]/75 dark:bg-zinc-900/60 border border-[#EAE4DD] dark:border-zinc-800 space-y-1.5">
                <p className="font-bold text-[#1C1917] dark:text-white">Current Configuration</p>
                <p><span className="text-[#78716C]">Heading:</span> {selectedProgrammeState?.settings?.heading || '—'}</p>
                <p><span className="text-[#78716C]">Organizing Team:</span> {selectedProgrammeState?.settings?.organizingTeam || '—'}</p>
                <p><span className="text-[#78716C]">Ranking Strategy:</span> {selectedProgrammeState?.settings?.rankingStrategy || 'highest_mark'}</p>
                <p><span className="text-[#78716C]">Event Days:</span> {(selectedProgrammeState?.settings?.eventDays || []).join(', ') || 'None configured'}</p>
                <p><span className="text-[#78716C]">Stages:</span> {(selectedProgrammeState?.settings?.stages || []).join(', ') || 'None configured'}</p>
              </div>
            </div>
          )}

          {/* History Tab */}
          {detailTab === 'history' && (
            <div className="space-y-2.5 max-h-80 overflow-y-auto text-xs">
              {(selectedRow.programme.activityHistory || []).map(act => (
                <div key={act.id} className="p-3 rounded-xl bg-[#FAF6F2]/75 dark:bg-zinc-900/60 border border-[#EAE4DD] dark:border-zinc-800 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-[#1C1917] dark:text-zinc-200">{act.action} — {act.summary}</p>
                    <p className="text-[11px] text-[#6B645E]">Actor: {act.actor} ({act.actorRole})</p>
                  </div>
                  <span className="text-[11px] text-[#78716C] tabular-nums shrink-0">{new Date(act.timestamp).toLocaleString()}</span>
                </div>
              ))}
              {selectedProgrammeLogs.map(log => (
                <div key={log.id} className="p-3 rounded-xl bg-white dark:bg-zinc-900 border border-[#EAE4DD] dark:border-zinc-800 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-[#385596] dark:text-blue-400">{log.action}: <span className="text-[#1C1917] dark:text-zinc-200">{log.affectedRecord}</span></p>
                    <p className="text-[11px] text-[#6B645E]">By {log.actor} ({log.actorRole})</p>
                  </div>
                  <span className="text-[11px] text-[#78716C] tabular-nums shrink-0">{new Date(log.timestamp).toLocaleString()}</span>
                </div>
              ))}
              {(selectedRow.programme.activityHistory || []).length === 0 && selectedProgrammeLogs.length === 0 && (
                <p className="text-center py-6 text-[#78716C]">No session or administrative history logged yet.</p>
              )}
            </div>
          )}

          {/* Backups Tab */}
          {detailTab === 'backups' && (
            <div className="space-y-4 text-xs">
              <div className="flex items-center justify-between">
                <p className="text-[#6B645E] dark:text-zinc-400">Programme-isolated recovery snapshots. Restoring creates an automatic safety backup of active data first.</p>
                <button
                  onClick={async () => {
                    await createProgrammeBackup(selectedRow.programme.id, `Continuity Snapshot (${new Date().toLocaleTimeString()})`, 'manual');
                    setActionMsg('Created manual programme continuity snapshot.');
                  }}
                  className="px-3.5 py-2 rounded-full bg-[#385596] text-white font-semibold"
                >
                  Create Snapshot Now
                </button>
              </div>
              <div className="space-y-2">
                {selectedProgrammeBackups.map(b => (
                  <div key={b.id} className="p-3.5 rounded-xl bg-[#FAF6F2]/75 dark:bg-zinc-900/60 border border-[#EAE4DD] dark:border-zinc-800 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-bold text-[#1C1917] dark:text-white">{b.label} <span className="text-[10px] uppercase px-2 py-0.5 rounded-full bg-white dark:bg-zinc-800 border ml-1">{b.type}</span></p>
                      <p className="text-[11px] text-[#6B645E] mt-0.5">
                        {new Date(b.createdAt).toLocaleString()} · By {b.createdBy} · {b.summary?.participants || 0} participants, {b.summary?.items || 0} items
                      </p>
                    </div>
                    <button
                      onClick={() => { setRestoreConfirmBackup(b); setCreatePreBackupOnRestore(true); }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 font-semibold"
                    >
                      <RotateCcw size={13} /> Restore
                    </button>
                  </div>
                ))}
                {selectedProgrammeBackups.length === 0 && (
                  <p className="text-center py-6 text-[#78716C]">No backups saved for this programme yet.</p>
                )}
              </div>
            </div>
          )}

          {/* Continuity Notes Tab */}
          {detailTab === 'notes' && (
            <div className="space-y-4 text-xs">
              <form onSubmit={handleAddNote} className="flex flex-col sm:flex-row gap-2">
                <select
                  value={noteCategory}
                  onChange={e => setNoteCategory(e.target.value as ContinuityNote['category'])}
                  className="px-3 py-2 rounded-xl bg-[#FAF6F2] dark:bg-zinc-900 border border-[#EAE4DD] dark:border-zinc-800 outline-none"
                >
                  <option value="status">Status Update</option>
                  <option value="handover">Handover</option>
                  <option value="interruption">Interruption</option>
                  <option value="future">Future Work</option>
                </select>
                <input
                  type="text"
                  value={noteInput}
                  onChange={e => setNoteInput(e.target.value)}
                  placeholder="Add administrative continuity or handover note..."
                  className="flex-1 px-3.5 py-2 rounded-xl bg-[#FAF6F2] dark:bg-zinc-900 border border-[#EAE4DD] dark:border-zinc-800 outline-none focus:border-[#385596]"
                />
                <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#385596] text-white font-semibold">
                  <MessageSquarePlus size={14} /> Add Note
                </button>
              </form>

              <div className="space-y-2">
                {(selectedRow.programme.continuityNotes || []).map(note => (
                  <div key={note.id} className="p-3.5 rounded-xl bg-[#FAF6F2]/75 dark:bg-zinc-900/60 border border-[#EAE4DD] dark:border-zinc-800 flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-full bg-white dark:bg-zinc-800 border border-[#EAE4DD] dark:border-zinc-700 text-[10px] font-semibold uppercase">{note.category || 'status'}</span>
                        <span className="text-[11px] font-semibold text-[#1C1917] dark:text-zinc-200">{note.authorName}</span>
                        <span className="text-[10px] text-[#78716C]">{new Date(note.createdAt).toLocaleString()}</span>
                      </div>
                      <p className="mt-1.5 text-[#1C1917] dark:text-zinc-200">{note.content}</p>
                    </div>
                    <button
                      onClick={() => deleteContinuityNote(selectedRow.programme.id, note.id)}
                      className="text-rose-500 hover:text-rose-700 p-1"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
                {(selectedRow.programme.continuityNotes || []).length === 0 && (
                  <p className="text-center py-6 text-[#78716C]">No continuity notes added yet.</p>
                )}
              </div>
            </div>
          )}

          {/* Actions Tab */}
          {detailTab === 'actions' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-[#FAF6F2]/75 dark:bg-zinc-900/60 border border-[#EAE4DD] dark:border-zinc-800 space-y-3">
                <p className="font-bold text-[#1C1917] dark:text-white">Programme Lifecycle Controls</p>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={async () => { await changeProgrammeStatus(selectedRow.programme.id, 'Active', 'Resumed from Manager Continuity'); setActionMsg('Programme resumed to Active.'); }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-emerald-600 text-white font-semibold"
                  >
                    <Play size={13} /> Resume Programme
                  </button>
                  <button
                    onClick={async () => { await changeProgrammeStatus(selectedRow.programme.id, 'Paused', 'Paused from Manager Continuity'); setActionMsg('Programme paused.'); }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-amber-600 text-white font-semibold"
                  >
                    <Pause size={13} /> Pause Programme
                  </button>
                  <button
                    onClick={async () => { await changeProgrammeStatus(selectedRow.programme.id, 'Archived', 'Archived from Manager Continuity'); setActionMsg('Programme archived.'); }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-rose-600 text-white font-semibold"
                  >
                    <Archive size={13} /> Archive Programme
                  </button>
                  <button
                    onClick={async () => { await changeProgrammeStatus(selectedRow.programme.id, 'Active', 'Reopened by Admin'); setActionMsg('Programme reopened.'); }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#385596] text-white font-semibold"
                  >
                    <RotateCcw size={13} /> Reopen Programme
                  </button>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#FAF6F2]/75 dark:bg-zinc-900/60 border border-[#EAE4DD] dark:border-zinc-800 space-y-3">
                <p className="font-bold text-[#1C1917] dark:text-white">Transfer Programme Ownership</p>
                <div className="flex gap-2">
                  <select
                    value={transferManagerId}
                    onChange={e => setTransferManagerId(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-zinc-800 border border-[#EAE4DD] dark:border-zinc-700"
                  >
                    {managers.map(m => <option key={m.id} value={m.id}>{m.username} ({m.status || 'active'})</option>)}
                  </select>
                  <button
                    onClick={handleTransferOwnership}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#385596] text-white font-semibold"
                  >
                    <ArrowRightLeft size={13} /> Transfer Ownership
                  </button>
                </div>
                <div className="pt-2 flex flex-wrap gap-2">
                  <button
                    onClick={() => setDetailTab('backups')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#EAE4DD] dark:border-zinc-700 bg-white dark:bg-zinc-800 font-semibold"
                  >
                    <Database size={13} /> Restore Backup
                  </button>
                  <button
                    onClick={() => openReadOnlyPreview(selectedRow.programme.id, selectedRow.manager?.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#EEF4FF] text-[#385596] font-semibold"
                  >
                    <Eye size={13} /> Open Read-Only Workspace Preview
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Non-Silent Restore Confirmation Dialog */}
      {restoreConfirmBackup && (
        <div className="fixed inset-0 z-[1000] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#141416] border border-[#EAE4DD] dark:border-zinc-800 p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-bold font-serif text-[#1C1917] dark:text-white">Confirm Backup Restoration</h3>
            <p className="text-xs text-[#57534E] dark:text-zinc-300">
              You are about to restore <strong>{restoreConfirmBackup.label}</strong> into <strong>{restoreConfirmBackup.programmeName}</strong>. Active programme state will be replaced with the snapshot from {new Date(restoreConfirmBackup.createdAt).toLocaleString()}.
            </p>
            <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[#FAF6F2] dark:bg-zinc-900 border border-[#EAE4DD] dark:border-zinc-800 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={createPreBackupOnRestore}
                onChange={e => setCreatePreBackupOnRestore(e.target.checked)}
                className="rounded accent-[#385596]"
              />
              <span>Automatically save a Pre-Restore Safety Backup of current active data first (recommended)</span>
            </label>
            <div className="flex justify-end gap-2">
              <button onClick={() => setRestoreConfirmBackup(null)} className="px-4 py-2 rounded-full border border-[#EAE4DD] dark:border-zinc-700 text-xs font-semibold">Cancel</button>
              <button onClick={handleConfirmRestore} className="px-5 py-2 rounded-full bg-[#385596] text-white text-xs font-semibold">Restore Snapshot</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ManagerContinuity;
