import React, { useMemo, useRef, useState } from 'react';
import { Database, Download, Plus, RotateCcw, Upload, X } from 'lucide-react';
import { useFirebase } from '../../hooks/useFirebase';
import { ProgrammeBackup } from '../../types';

const BackupRestorePage: React.FC = () => {
  const {
    programmes,
    programmeBackups,
    createProgrammeBackup,
    restoreProgrammeBackup,
    exportProgrammeJson,
    importProgrammeJson,
  } = useFirebase();

  const [selectedProgrammeId, setSelectedProgrammeId] = useState<string>(() => programmes[0]?.id || 'ALL');
  const [backupLabel, setBackupLabel] = useState('');
  const [creating, setCreating] = useState(false);
  const [confirmRestore, setConfirmRestore] = useState<ProgrammeBackup | null>(null);
  const [saveSafetySnapshot, setSaveSafetySnapshot] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeTargetId = selectedProgrammeId === 'ALL' ? (programmes[0]?.id || '') : selectedProgrammeId;

  const filteredBackups = useMemo(() => {
    if (selectedProgrammeId === 'ALL') return programmeBackups;
    return programmeBackups.filter(b => b.programmeId === selectedProgrammeId);
  }, [programmeBackups, selectedProgrammeId]);

  const handleCreateSnapshot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTargetId) return;
    setCreating(true);
    try {
      const label = backupLabel.trim() || `Manual Backup (${new Date().toLocaleString()})`;
      await createProgrammeBackup(activeTargetId, label, 'manual');
      setBackupLabel('');
      setFeedback(`Created isolated backup "${label}".`);
    } finally {
      setCreating(false);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeTargetId) return;
    const res = await importProgrammeJson(activeTargetId, file);
    if (res.ok) {
      setFeedback(`Imported JSON backup cleanly into target programme (pre-restore backup saved automatically).`);
    } else {
      setFeedback(res.error || 'Import failed.');
    }
    e.target.value = '';
  };

  const handleConfirmRestore = async () => {
    if (!confirmRestore) return;
    await restoreProgrammeBackup(confirmRestore.programmeId, confirmRestore, saveSafetySnapshot);
    setConfirmRestore(null);
    setFeedback(`Restored snapshot "${confirmRestore.label}" into "${confirmRestore.programmeName}".`);
  };

  return (
    <div className="space-y-6 pb-20 animate-in fade-in duration-300">
      <div className="rounded-2xl bg-white dark:bg-[#141416] border border-[#EAE4DD] dark:border-zinc-800 p-5 sm:p-6 shadow-soft-card">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold font-serif text-[#1C1917] dark:text-white">Backup & Restore</h2>
            <p className="text-xs sm:text-sm text-[#6B645E] dark:text-zinc-400 mt-0.5">
              Programme-scoped recovery points and JSON archive exports. Restores protect active state via pre-restore snapshots.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {activeTargetId && (
              <>
                <button
                  onClick={() => exportProgrammeJson(activeTargetId)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#EAE4DD] dark:border-zinc-700 bg-[#FAF6F2] dark:bg-zinc-900 text-xs font-semibold hover:bg-[#F2EDE7]"
                >
                  <Download size={14} /> Export JSON
                </button>
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#EAE4DD] dark:border-zinc-700 bg-[#FAF6F2] dark:bg-zinc-900 text-xs font-semibold hover:bg-[#F2EDE7]"
                >
                  <Upload size={14} /> Import JSON
                </button>
                <input ref={fileInputRef} type="file" accept=".json" className="hidden" onChange={handleImportFile} />
              </>
            )}
          </div>
        </div>

        {feedback && (
          <div className="mt-4 px-4 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 text-xs font-medium text-emerald-800 dark:text-emerald-300 flex items-center justify-between">
            <span>{feedback}</span>
            <button onClick={() => setFeedback(null)}><X size={14} /></button>
          </div>
        )}

        <form onSubmit={handleCreateSnapshot} className="mt-5 grid grid-cols-1 sm:grid-cols-12 gap-3 text-xs">
          <select
            value={selectedProgrammeId}
            onChange={e => setSelectedProgrammeId(e.target.value)}
            className="sm:col-span-4 px-3.5 py-2 rounded-full bg-[#FAF6F2] dark:bg-zinc-900 border border-[#EAE4DD] dark:border-zinc-800 outline-none"
          >
            <option value="ALL">All Programmes (Filter)</option>
            {programmes.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <input
            type="text"
            value={backupLabel}
            onChange={e => setBackupLabel(e.target.value)}
            placeholder="Snapshot label (optional)..."
            className="sm:col-span-5 px-3.5 py-2 rounded-full bg-[#FAF6F2] dark:bg-zinc-900 border border-[#EAE4DD] dark:border-zinc-800 outline-none focus:border-[#385596]"
          />
          <button
            type="submit"
            disabled={!activeTargetId || creating}
            className="sm:col-span-3 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[#385596] text-white font-semibold disabled:opacity-50"
          >
            <Plus size={14} /> {creating ? 'Snapshotting...' : 'Create Backup'}
          </button>
        </form>
      </div>

      <div className="rounded-2xl bg-white dark:bg-[#141416] border border-[#EAE4DD] dark:border-zinc-800 shadow-soft-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FAF6F2] dark:bg-zinc-900/70 border-b border-[#EAE4DD] dark:border-zinc-800 text-[#6B645E] dark:text-zinc-400">
                <th className="py-3 px-4 font-semibold">Snapshot Label</th>
                <th className="py-3 px-3 font-semibold">Programme</th>
                <th className="py-3 px-3 font-semibold">Type</th>
                <th className="py-3 px-3 font-semibold">Records</th>
                <th className="py-3 px-3 font-semibold">Created</th>
                <th className="py-3 px-4 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2EDE7] dark:divide-zinc-800/70">
              {filteredBackups.map(b => (
                <tr key={`${b.programmeId}_${b.id}`} className="hover:bg-[#FAF6F2]/60 dark:hover:bg-white/[0.02]">
                  <td className="py-3 px-4 font-bold text-[#1C1917] dark:text-white">{b.label}</td>
                  <td className="py-3 px-3 text-[#385596] dark:text-blue-400 font-medium">{b.programmeName}</td>
                  <td className="py-3 px-3">
                    <span className="px-2 py-0.5 rounded-full bg-[#FAF6F2] dark:bg-zinc-800 border border-[#EAE4DD] dark:border-zinc-700 text-[10px] font-semibold uppercase">
                      {b.type}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-[#6B645E] tabular-nums">
                    {b.summary ? `${b.summary.participants}p · ${b.summary.teams}t · ${b.summary.items}i · ${b.summary.results}r` : '—'}
                  </td>
                  <td className="py-3 px-3 text-[11px] text-[#78716C] tabular-nums">
                    {new Date(b.createdAt).toLocaleString()} ({b.createdBy})
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      onClick={() => { setConfirmRestore(b); setSaveSafetySnapshot(true); }}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 font-semibold"
                    >
                      <RotateCcw size={12} /> Restore
                    </button>
                  </td>
                </tr>
              ))}
              {filteredBackups.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#78716C]">
                    <Database size={28} className="mx-auto mb-2 opacity-40" />
                    No snapshots saved yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {confirmRestore && (
        <div className="fixed inset-0 z-[1000] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#141416] border border-[#EAE4DD] dark:border-zinc-800 p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-bold font-serif">Confirm Snapshot Restore</h3>
            <p className="text-xs text-[#57534E] dark:text-zinc-300">
              Restoring <strong>{confirmRestore.label}</strong> into <strong>{confirmRestore.programmeName}</strong>.
            </p>
            <label className="flex items-center gap-2 p-3 rounded-xl bg-[#FAF6F2] dark:bg-zinc-900 border border-[#EAE4DD] dark:border-zinc-800 text-xs cursor-pointer">
              <input type="checkbox" checked={saveSafetySnapshot} onChange={e => setSaveSafetySnapshot(e.target.checked)} />
              <span>Save pre-restore backup of current programme state first</span>
            </label>
            <div className="flex justify-end gap-2">
              <button onClick={() => setConfirmRestore(null)} className="px-4 py-2 rounded-full border border-[#EAE4DD] dark:border-zinc-700 text-xs font-semibold">Cancel</button>
              <button onClick={handleConfirmRestore} className="px-5 py-2 rounded-full bg-[#385596] text-white text-xs font-semibold">Restore Now</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BackupRestorePage;
