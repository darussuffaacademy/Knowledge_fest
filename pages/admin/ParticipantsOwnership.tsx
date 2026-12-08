import React, { useMemo, useState } from 'react';
import {
  ArrowRightLeft, Check, History, Search, UserCheck, Users, AlertTriangle, X
} from 'lucide-react';
import { useFirebase } from '../../hooks/useFirebase';
import { OwnershipRecord, Participant, UserRole } from '../../types';

interface EnrichedParticipant {
  participant: Participant;
  programmeId: string;
  programmeName: string;
  teamName: string;
  categoryName: string;
  managerName: string;
  isUnassigned: boolean;
}

const ParticipantsOwnership: React.FC = () => {
  const {
    programmes,
    globalUsers,
    allProgrammesData,
    transferParticipants,
    assignParticipantOwnership,
  } = useFirebase();

  const [searchTerm, setSearchTerm] = useState('');
  const [programmeFilter, setProgrammeFilter] = useState<string>('ALL');
  const [managerFilter, setManagerFilter] = useState<string>('ALL');
  const [onlyUnassigned, setOnlyUnassigned] = useState(false);

  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [targetProgrammeId, setTargetProgrammeId] = useState<string>('');
  const [targetManagerId, setTargetManagerId] = useState<string>('');
  const [transferReason, setTransferReason] = useState('');
  const [transferring, setTransferring] = useState(false);
  const [resultBanner, setResultBanner] = useState<{ text: string; warnings: string[] } | null>(null);

  const [historyTarget, setHistoryTarget] = useState<EnrichedParticipant | null>(null);

  const managers = useMemo(
    () => globalUsers.filter(u => u.username.toLowerCase() !== 'admin' && u.role === UserRole.MANAGER),
    [globalUsers]
  );

  const managerMap = useMemo(() => new Map<string, string>(managers.map(m => [m.id, m.username])), [managers]);

  const allRows = useMemo<EnrichedParticipant[]>(() => {
    const rows: EnrichedParticipant[] = [];
    programmes.forEach(prog => {
      const pState = allProgrammesData[prog.id];
      if (!pState) return;
      const teamsMap = new Map<string, string>((pState.teams || []).map(t => [t.id, t.name]));
      const catsMap = new Map<string, string>((pState.categories || []).map(c => [c.id, c.name]));
      const fallbackManagerId = prog.primaryManagerId || prog.assignedManagerIds?.[0];

      (pState.participants || []).forEach(part => {
        const effectiveManagerId = part.managerId || fallbackManagerId;
        const managerName: string = effectiveManagerId ? (managerMap.get(effectiveManagerId) || effectiveManagerId) : 'Unassigned';
        rows.push({
          participant: part,
          programmeId: prog.id,
          programmeName: prog.name,
          teamName: teamsMap.get(part.teamId) || '—',
          categoryName: catsMap.get(part.categoryId) || '—',
          managerName,
          isUnassigned: !part.managerId && !fallbackManagerId,
        });
      });
    });
    return rows;
  }, [programmes, allProgrammesData, managerMap]);

  const filteredRows = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    return allRows.filter(row => {
      if (programmeFilter !== 'ALL' && row.programmeId !== programmeFilter) return false;
      if (managerFilter !== 'ALL' && (row.participant.managerId || '') !== managerFilter && row.managerName !== managerMap.get(managerFilter)) return false;
      if (onlyUnassigned && !row.isUnassigned) return false;
      if (!q) return true;
      return (
        row.participant.name.toLowerCase().includes(q) ||
        row.participant.chestNumber.toLowerCase().includes(q) ||
        row.programmeName.toLowerCase().includes(q) ||
        row.teamName.toLowerCase().includes(q) ||
        row.managerName.toLowerCase().includes(q)
      );
    });
  }, [allRows, programmeFilter, managerFilter, onlyUnassigned, searchTerm, managerMap]);

  const rowKey = (r: EnrichedParticipant) => `${r.programmeId}::${r.participant.id}`;

  const toggleKey = (key: string) => {
    setSelectedKeys(prev => prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]);
  };

  const toggleAllFiltered = () => {
    const keys = filteredRows.map(rowKey);
    const allSelected = keys.length > 0 && keys.every(k => selectedKeys.includes(k));
    if (allSelected) {
      setSelectedKeys(prev => prev.filter(k => !keys.includes(k)));
    } else {
      setSelectedKeys(Array.from(new Set([...selectedKeys, ...keys])));
    }
  };

  const openTransfer = () => {
    if (selectedKeys.length === 0) return;
    const firstKey = selectedKeys[0];
    const [firstProgId] = firstKey.split('::');
    setTargetProgrammeId(firstProgId || programmes[0]?.id || '');
    setTargetManagerId(managers[0]?.id || '');
    setTransferReason('');
    setShowTransferModal(true);
  };

  const handleConfirmTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetProgrammeId || selectedKeys.length === 0) return;
    setTransferring(true);

    try {
      // Group selected participants by source programmeId
      const grouped = new Map<string, string[]>();
      selectedKeys.forEach(k => {
        const [progId, partId] = k.split('::');
        if (!grouped.has(progId)) grouped.set(progId, []);
        grouped.get(progId)!.push(partId);
      });

      let totalMoved = 0;
      const allWarnings: string[] = [];
      const skipped: string[] = [];

      for (const [fromProgrammeId, participantIds] of grouped.entries()) {
        if (fromProgrammeId === targetProgrammeId && targetManagerId) {
          await assignParticipantOwnership({
            programmeId: targetProgrammeId,
            participantIds,
            managerId: targetManagerId,
            reason: transferReason || 'Bulk manager ownership assignment',
          });
          totalMoved += participantIds.length;
        } else {
          const res = await transferParticipants({
            participantIds,
            fromProgrammeId,
            toProgrammeId: targetProgrammeId,
            toManagerId: targetManagerId || undefined,
            reason: transferReason || 'Admin ownership transfer',
          });
          totalMoved += res.transferred;
          skipped.push(...res.skippedDuplicates);
          allWarnings.push(...res.warnings);
        }
      }

      const targetProgName = programmes.find(p => p.id === targetProgrammeId)?.name || targetProgrammeId;
      setResultBanner({
        text: `Processed ${totalMoved} participant(s) into "${targetProgName}".${skipped.length > 0 ? ` Skipped duplicate chest numbers: ${skipped.join(', ')}.` : ''}`,
        warnings: allWarnings,
      });
      setSelectedKeys([]);
      setShowTransferModal(false);
    } finally {
      setTransferring(false);
    }
  };

  return (
    <div className="space-y-6 pb-20 animate-in fade-in duration-300">
      <div className="rounded-2xl bg-white dark:bg-[#141416] border border-[#EAE4DD] dark:border-zinc-800 p-5 sm:p-6 shadow-soft-card">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold font-serif text-[#1C1917] dark:text-white">Participants & Ownership</h2>
            <p className="text-xs sm:text-sm text-[#6B645E] dark:text-zinc-400 mt-0.5">
              Central registry across all programmes. Assign owners or transfer participants cleanly while preserving enrollments, tabulations, results, and ownership history.
            </p>
          </div>
          <button
            onClick={openTransfer}
            disabled={selectedKeys.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#385596] hover:bg-[#2E467D] text-white text-xs font-semibold transition-colors disabled:opacity-40 self-start sm:self-auto"
          >
            <ArrowRightLeft size={15} />
            Assign / Transfer Selected ({selectedKeys.length})
          </button>
        </div>

        {resultBanner && (
          <div className="mt-4 p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 text-xs text-emerald-800 dark:text-emerald-300 space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-semibold">{resultBanner.text}</span>
              <button onClick={() => setResultBanner(null)}><X size={14} /></button>
            </div>
            {resultBanner.warnings.map((w, idx) => (
              <p key={idx} className="text-[11px] text-amber-700 dark:text-amber-300 flex items-center gap-1">
                <AlertTriangle size={12} /> {w}
              </p>
            ))}
          </div>
        )}

        {/* Filters */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="relative">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8E857E]" />
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="Search name, chest #, team..."
              className="w-full pl-9 pr-3 py-2 rounded-full bg-[#FAF6F2] dark:bg-zinc-900 border border-[#EAE4DD] dark:border-zinc-800 outline-none focus:border-[#385596]"
            />
          </div>
          <select
            value={programmeFilter}
            onChange={e => setProgrammeFilter(e.target.value)}
            className="px-3.5 py-2 rounded-full bg-[#FAF6F2] dark:bg-zinc-900 border border-[#EAE4DD] dark:border-zinc-800 outline-none focus:border-[#385596]"
          >
            <option value="ALL">All Programmes ({allRows.length})</option>
            {programmes.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <select
            value={managerFilter}
            onChange={e => setManagerFilter(e.target.value)}
            className="px-3.5 py-2 rounded-full bg-[#FAF6F2] dark:bg-zinc-900 border border-[#EAE4DD] dark:border-zinc-800 outline-none focus:border-[#385596]"
          >
            <option value="ALL">All Managers</option>
            {managers.map(m => <option key={m.id} value={m.id}>{m.username}</option>)}
          </select>
          <button
            type="button"
            onClick={() => setOnlyUnassigned(v => !v)}
            className={`px-3.5 py-2 rounded-full border font-semibold transition-colors ${onlyUnassigned ? 'bg-amber-50 border-amber-300 text-amber-800 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-300' : 'bg-[#FAF6F2] dark:bg-zinc-900 border-[#EAE4DD] dark:border-zinc-800 text-[#57534E] dark:text-zinc-300'}`}
          >
            {onlyUnassigned ? 'Showing Unassigned Only' : 'Filter: Unassigned Only'}
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-white dark:bg-[#141416] border border-[#EAE4DD] dark:border-zinc-800 shadow-soft-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FAF6F2] dark:bg-zinc-900/70 border-b border-[#EAE4DD] dark:border-zinc-800 text-[#6B645E] dark:text-zinc-400">
                <th className="py-3 px-4 w-10">
                  <button
                    type="button"
                    onClick={toggleAllFiltered}
                    className="w-4 h-4 rounded border border-[#C7BFB8] dark:border-zinc-600 flex items-center justify-center bg-white dark:bg-zinc-900"
                  >
                    {filteredRows.length > 0 && filteredRows.every(r => selectedKeys.includes(rowKey(r))) && <Check size={11} className="text-[#385596]" />}
                  </button>
                </th>
                <th className="py-3 px-3 font-semibold">Chest #</th>
                <th className="py-3 px-3 font-semibold">Participant</th>
                <th className="py-3 px-3 font-semibold">Programme</th>
                <th className="py-3 px-3 font-semibold">Owner Manager</th>
                <th className="py-3 px-3 font-semibold">Team / Category</th>
                <th className="py-3 px-3 font-semibold text-right">Enrollments</th>
                <th className="py-3 px-4 font-semibold text-right">History</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2EDE7] dark:divide-zinc-800/70">
              {filteredRows.map(row => {
                const key = rowKey(row);
                const checked = selectedKeys.includes(key);
                return (
                  <tr key={key} className={`transition-colors ${checked ? 'bg-[#EEF4FF]/45 dark:bg-blue-950/20' : 'hover:bg-[#FAF6F2]/60 dark:hover:bg-white/[0.02]'}`}>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => toggleKey(key)}
                        className={`w-4 h-4 rounded border flex items-center justify-center ${checked ? 'bg-[#385596] border-[#385596] text-white' : 'border-[#C7BFB8] dark:border-zinc-600 bg-white dark:bg-zinc-900'}`}
                      >
                        {checked && <Check size={11} />}
                      </button>
                    </td>
                    <td className="py-3 px-3 font-mono font-bold text-[#385596] dark:text-blue-400">{row.participant.chestNumber}</td>
                    <td className="py-3 px-3 font-semibold text-[#1C1917] dark:text-zinc-100">{row.participant.name}</td>
                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded-md bg-[#FAF6F2] dark:bg-zinc-800 border border-[#EAE4DD] dark:border-zinc-700 text-[11px]">
                        {row.programmeName}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${row.isUnassigned ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300' : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'}`}>
                        <UserCheck size={11} /> {row.managerName}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-[#6B645E] dark:text-zinc-400">{row.teamName} · {row.categoryName}</td>
                    <td className="py-3 px-3 text-right font-semibold tabular-nums">{row.participant.itemIds?.length || 0}</td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => setHistoryTarget(row)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FAF6F2] dark:bg-zinc-900 border border-[#EAE4DD] dark:border-zinc-700 text-[11px] font-semibold hover:bg-[#F2EDE7]"
                      >
                        <History size={12} /> {(row.participant.ownershipHistory || []).length}
                      </button>
                    </td>
                  </tr>
                );
              })}
              {filteredRows.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-[#78716C] dark:text-zinc-500">
                    <Users size={28} className="mx-auto mb-2 opacity-40" />
                    No participants match the current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Transfer / Assign Modal */}
      {showTransferModal && (
        <div className="fixed inset-0 z-[1000] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#141416] border border-[#EAE4DD] dark:border-zinc-800 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold font-serif text-[#1C1917] dark:text-white">Transfer / Assign Ownership</h3>
              <button onClick={() => setShowTransferModal(false)}><X size={16} /></button>
            </div>
            <p className="text-xs text-[#6B645E] dark:text-zinc-400">
              Transferring <strong>{selectedKeys.length}</strong> participant(s). Duplicate chest numbers in the target programme are automatically protected, and teams, categories, enrollments, tabulations, and declared results are carried safely.
            </p>
            <form onSubmit={handleConfirmTransfer} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Target Programme *</label>
                <select
                  value={targetProgrammeId}
                  onChange={e => setTargetProgrammeId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#FAF6F2] dark:bg-zinc-900 border border-[#EAE4DD] dark:border-zinc-800 outline-none focus:border-[#385596]"
                >
                  {programmes.map(p => (
                    <option key={p.id} value={p.id}>{p.name} ({p.status})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Assign Owner Manager</label>
                <select
                  value={targetManagerId}
                  onChange={e => setTargetManagerId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#FAF6F2] dark:bg-zinc-900 border border-[#EAE4DD] dark:border-zinc-800 outline-none focus:border-[#385596]"
                >
                  <option value="">Default Programme Primary Manager</option>
                  {managers.map(m => (
                    <option key={m.id} value={m.id}>{m.username} ({m.status || 'active'})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Audit Reason / Handover Note</label>
                <input
                  type="text"
                  value={transferReason}
                  onChange={e => setTransferReason(e.target.value)}
                  placeholder="e.g. Zone reallocation or coordinator handover"
                  className="w-full px-3 py-2 rounded-xl bg-[#FAF6F2] dark:bg-zinc-900 border border-[#EAE4DD] dark:border-zinc-800 outline-none focus:border-[#385596]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowTransferModal(false)} className="px-4 py-2 rounded-full border border-[#EAE4DD] dark:border-zinc-700 font-semibold">Cancel</button>
                <button type="submit" disabled={transferring} className="px-5 py-2 rounded-full bg-[#385596] hover:bg-[#2E467D] text-white font-semibold disabled:opacity-50">
                  {transferring ? 'Processing...' : 'Confirm Transfer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Ownership History Modal */}
      {historyTarget && (
        <div className="fixed inset-0 z-[1000] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#141416] border border-[#EAE4DD] dark:border-zinc-800 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[#1C1917] dark:text-white">{historyTarget.participant.name}</h3>
                <p className="text-xs text-[#6B645E]">Chest #{historyTarget.participant.chestNumber} · Ownership History</p>
              </div>
              <button onClick={() => setHistoryTarget(null)}><X size={16} /></button>
            </div>
            <div className="space-y-2 max-h-72 overflow-y-auto text-xs">
              {(historyTarget.participant.ownershipHistory || []).map((rec: OwnershipRecord) => (
                <div key={rec.id} className="p-3 rounded-xl bg-[#FAF6F2] dark:bg-zinc-900 border border-[#EAE4DD] dark:border-zinc-800">
                  <p className="font-semibold text-[#1C1917] dark:text-zinc-200">
                    {rec.fromProgrammeId || 'Origin'} → {rec.toProgrammeId}
                  </p>
                  <p className="text-[11px] text-[#6B645E] mt-0.5">
                    Manager: {rec.fromManagerId ? (managerMap.get(rec.fromManagerId) || rec.fromManagerId) : '—'} → {rec.toManagerId ? (managerMap.get(rec.toManagerId) || rec.toManagerId) : '—'}
                  </p>
                  {rec.reason && <p className="text-[11px] italic text-[#57534E] mt-1">"{rec.reason}"</p>}
                  <p className="text-[10px] text-[#8E857E] mt-1">By {rec.transferredBy} · {new Date(rec.timestamp).toLocaleString()}</p>
                </div>
              ))}
              {(historyTarget.participant.ownershipHistory || []).length === 0 && (
                <p className="text-center py-6 text-[#78716C]">No ownership transfers recorded for this participant yet.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ParticipantsOwnership;
