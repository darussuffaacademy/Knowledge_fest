import React, { useMemo, useState } from 'react';
import { History, Search, ShieldCheck } from 'lucide-react';
import { useFirebase } from '../../hooks/useFirebase';

const AuditLogsPage: React.FC = () => {
  const { auditLogs, programmes } = useFirebase();
  const [searchTerm, setSearchTerm] = useState('');
  const [programmeFilter, setProgrammeFilter] = useState('ALL');
  const [actionFilter, setActionFilter] = useState('ALL');

  const uniqueActions = useMemo(
    () => Array.from(new Set(auditLogs.map(l => l.action))).sort(),
    [auditLogs]
  );

  const filtered = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    return auditLogs.filter(log => {
      if (programmeFilter !== 'ALL' && log.programmeId !== programmeFilter) return false;
      if (actionFilter !== 'ALL' && log.action !== actionFilter) return false;
      if (!q) return true;
      return (
        log.actor.toLowerCase().includes(q) ||
        log.action.toLowerCase().includes(q) ||
        log.affectedRecord.toLowerCase().includes(q) ||
        (log.programmeName || log.programmeId).toLowerCase().includes(q)
      );
    });
  }, [auditLogs, programmeFilter, actionFilter, searchTerm]);

  return (
    <div className="space-y-6 pb-20 animate-in fade-in duration-300">
      <div className="rounded-2xl bg-white dark:bg-[#141416] border border-[#EAE4DD] dark:border-zinc-800 p-5 sm:p-6 shadow-soft-card">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold font-serif text-[#1C1917] dark:text-white">Activity & Audit Logs</h2>
            <p className="text-xs sm:text-sm text-[#6B645E] dark:text-zinc-400 mt-0.5">
              Immutable governance ledger covering programme creation, transfers, permission edits, resets, backups, and result modifications.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold self-start">
            <ShieldCheck size={13} /> Tamper-Protected (Read-Only)
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="relative">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8E857E]" />
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="Search actor, action, affected record..."
              className="w-full pl-9 pr-3 py-2 rounded-full bg-[#FAF6F2] dark:bg-zinc-900 border border-[#EAE4DD] dark:border-zinc-800 outline-none focus:border-[#385596]"
            />
          </div>
          <select
            value={programmeFilter}
            onChange={e => setProgrammeFilter(e.target.value)}
            className="px-3.5 py-2 rounded-full bg-[#FAF6F2] dark:bg-zinc-900 border border-[#EAE4DD] dark:border-zinc-800 outline-none"
          >
            <option value="ALL">All Programmes</option>
            <option value="global">Global / Console</option>
            {programmes.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <select
            value={actionFilter}
            onChange={e => setActionFilter(e.target.value)}
            className="px-3.5 py-2 rounded-full bg-[#FAF6F2] dark:bg-zinc-900 border border-[#EAE4DD] dark:border-zinc-800 outline-none"
          >
            <option value="ALL">All Action Types</option>
            {uniqueActions.map(a => <option key={a} value={a}>{a}</option>)}
          </select>
        </div>
      </div>

      <div className="rounded-2xl bg-white dark:bg-[#141416] border border-[#EAE4DD] dark:border-zinc-800 shadow-soft-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FAF6F2] dark:bg-zinc-900/70 border-b border-[#EAE4DD] dark:border-zinc-800 text-[#6B645E] dark:text-zinc-400">
                <th className="py-3 px-4 font-semibold">Timestamp</th>
                <th className="py-3 px-3 font-semibold">Actor</th>
                <th className="py-3 px-3 font-semibold">Programme</th>
                <th className="py-3 px-3 font-semibold">Action</th>
                <th className="py-3 px-3 font-semibold">Affected Record</th>
                <th className="py-3 px-4 font-semibold">Metadata</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2EDE7] dark:divide-zinc-800/70">
              {filtered.map(log => (
                <tr key={log.id} className="hover:bg-[#FAF6F2]/60 dark:hover:bg-white/[0.02]">
                  <td className="py-3 px-4 text-[11px] text-[#6B645E] dark:text-zinc-400 tabular-nums whitespace-nowrap">
                    {new Date(log.timestamp).toLocaleString()}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <span className="font-semibold text-[#1C1917] dark:text-white">{log.actor}</span>
                    <span className="ml-1.5 text-[10px] px-2 py-0.5 rounded-full bg-[#FAF6F2] dark:bg-zinc-800 border border-[#EAE4DD] dark:border-zinc-700 text-[#6B645E]">
                      {log.actorRole}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-[#385596] dark:text-blue-400 font-medium whitespace-nowrap">
                    {log.programmeName || log.programmeId}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <span className="px-2 py-0.5 rounded-md bg-[#EEF4FF] dark:bg-blue-950/40 text-[#385596] dark:text-blue-300 font-semibold text-[11px]">
                      {log.action}
                    </span>
                  </td>
                  <td className="py-3 px-3 font-medium text-[#1C1917] dark:text-zinc-200">{log.affectedRecord}</td>
                  <td className="py-3 px-4 text-[11px] text-[#78716C] font-mono max-w-xs truncate">
                    {log.metadata ? JSON.stringify(log.metadata) : '—'}
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#78716C]">
                    <History size={28} className="mx-auto mb-2 opacity-40" />
                    No audit records found for the current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default AuditLogsPage;
