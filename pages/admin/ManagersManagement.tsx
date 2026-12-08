import React, { useMemo, useState } from 'react';
import {
  Check, Eye, KeyRound, Plus, Power, PowerOff, Search, Shield,
  UserCheck, Users, X, Edit2, FolderKanban, Activity
} from 'lucide-react';
import { useFirebase } from '../../hooks/useFirebase';
import { ResultStatus, User, UserRole } from '../../types';
import { DEFAULT_MANAGER_ACTION_PERMISSIONS } from '../../constants';

const ManagersManagement: React.FC = () => {
  const {
    globalUsers,
    programmes,
    allProgrammesData,
    createManagerAccount,
    updateManagerAccount,
    toggleManagerStatus,
    assignProgrammeManagers,
    resetManagerAccess,
    openReadOnlyPreview,
    auditLogs,
  } = useFirebase();

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [selectedManagerId, setSelectedManagerId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<'profile' | 'programmes' | 'participants' | 'teams' | 'activity'>('profile');

  // Create / Edit Modal
  const [showModal, setShowModal] = useState(false);
  const [editingManager, setEditingManager] = useState<User | null>(null);
  const [formUsername, setFormUsername] = useState('');
  const [formFullName, setFormFullName] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formDepartment, setFormDepartment] = useState('');
  const [formNotes, setFormNotes] = useState('');
  const [formAssignedProgrammes, setFormAssignedProgrammes] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const managers = useMemo(() => {
    return globalUsers.filter(
      u => u.username.trim().toLowerCase() !== 'admin' && String(u.role || '').trim().toLowerCase() === 'manager'
    );
  }, [globalUsers]);

  const filteredManagers = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    return managers.filter(m => {
      const st = m.status || 'active';
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (!q) return true;
      return (
        m.username.toLowerCase().includes(q) ||
        (m.profile?.fullName || '').toLowerCase().includes(q) ||
        (m.email || '').toLowerCase().includes(q) ||
        (m.profile?.department || '').toLowerCase().includes(q)
      );
    });
  }, [managers, searchTerm, statusFilter]);

  const selectedManager = useMemo(
    () => managers.find(m => m.id === selectedManagerId) || null,
    [managers, selectedManagerId]
  );

  const getManagerProgrammes = (managerId: string) =>
    programmes.filter(p => (p.assignedManagerIds || []).includes(managerId));

  const getManagerStats = (managerId: string) => {
    const assigned = getManagerProgrammes(managerId);
    let participants = 0;
    let teams = 0;
    let categories = 0;
    let items = 0;
    let declared = 0;

    assigned.forEach(p => {
      const st = allProgrammesData[p.id];
      if (!st) return;
      participants += st.participants?.length || 0;
      teams += st.teams?.length || 0;
      categories += st.categories?.length || 0;
      items += st.items?.length || 0;
      declared += (st.results || []).filter(r => r.status === ResultStatus.DECLARED).length;
    });

    return {
      programmeCount: assigned.length,
      participants,
      teams,
      categories,
      items,
      declared,
      progressPct: items > 0 ? Math.round((declared / items) * 100) : 0,
    };
  };

  const openCreateModal = () => {
    setEditingManager(null);
    setFormUsername('');
    setFormFullName('');
    setFormPhone('');
    setFormDepartment('');
    setFormNotes('');
    setFormAssignedProgrammes([]);
    setShowModal(true);
  };

  const openEditModal = (m: User) => {
    setEditingManager(m);
    setFormUsername(m.username);
    setFormFullName(m.profile?.fullName || '');
    setFormPhone(m.profile?.phone || '');
    setFormDepartment(m.profile?.department || '');
    setFormNotes(m.profile?.notes || '');
    setFormAssignedProgrammes(getManagerProgrammes(m.id).map(p => p.id));
    setShowModal(true);
  };

  const handleSaveManager = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formUsername.trim()) return;
    setSaving(true);
    try {
      if (editingManager) {
        const updatedUser: User = {
          ...editingManager,
          username: formUsername.trim(),
          email: `${formUsername.trim().toLowerCase()}@artfest.com`,
          assignedProgrammeIds: formAssignedProgrammes,
          defaultProgrammeId: formAssignedProgrammes[0] || editingManager.defaultProgrammeId,
          profile: {
            fullName: formFullName.trim(),
            phone: formPhone.trim(),
            department: formDepartment.trim(),
            notes: formNotes.trim(),
          },
        };
        await updateManagerAccount(updatedUser);

        // Sync programme assignments
        for (const p of programmes) {
          const currentlyAssigned = (p.assignedManagerIds || []).includes(editingManager.id);
          const shouldBeAssigned = formAssignedProgrammes.includes(p.id);
          if (currentlyAssigned !== shouldBeAssigned) {
            const nextIds = shouldBeAssigned
              ? [...(p.assignedManagerIds || []), editingManager.id]
              : (p.assignedManagerIds || []).filter(id => id !== editingManager.id);
            await assignProgrammeManagers(p.id, nextIds, p.primaryManagerId);
          }
        }
        setFeedback(`Updated manager account "${updatedUser.username}".`);
      } else {
        const created = await createManagerAccount({
          username: formUsername.trim(),
          fullName: formFullName.trim(),
          phone: formPhone.trim(),
          department: formDepartment.trim(),
          notes: formNotes.trim(),
          assignedProgrammeIds: formAssignedProgrammes,
          actionPermissions: DEFAULT_MANAGER_ACTION_PERMISSIONS,
        });
        for (const progId of formAssignedProgrammes) {
          const p = programmes.find(pr => pr.id === progId);
          if (p) {
            await assignProgrammeManagers(
              progId,
              Array.from(new Set([...(p.assignedManagerIds || []), created.id])),
              p.primaryManagerId || created.id
            );
          }
        }
        setFeedback(`Created manager "${created.username}". Ensure "${created.email}" exists in Firebase Authentication for sign-in.`);
      }
      setShowModal(false);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (m: User) => {
    const next = (m.status || 'active') === 'active' ? 'inactive' : 'active';
    await toggleManagerStatus(m.id, next);
    setFeedback(`Manager "${m.username}" marked as ${next}. Programme records remain safely retained.`);
  };

  const handleResetAccess = async (m: User) => {
    await resetManagerAccess(m.id);
    setFeedback(`Access session & role timestamp reset for "${m.username}".`);
  };

  const selectedManagerProgrammes = selectedManager ? getManagerProgrammes(selectedManager.id) : [];
  const selectedManagerLogs = useMemo(() => {
    if (!selectedManager) return [];
    return auditLogs
      .filter(
        l =>
          l.actorId === selectedManager.id ||
          l.actor.toLowerCase() === selectedManager.username.toLowerCase() ||
          l.affectedRecord.toLowerCase().includes(selectedManager.username.toLowerCase())
      )
      .slice(0, 20);
  }, [auditLogs, selectedManager]);

  return (
    <div className="space-y-6 pb-20 animate-in fade-in duration-300">
      <div className="rounded-2xl bg-white dark:bg-[#141416] border border-[#EAE4DD] dark:border-zinc-800 p-5 sm:p-6 shadow-soft-card">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold font-serif text-[#1C1917] dark:text-white">Managers Management</h2>
            <p className="text-xs sm:text-sm text-[#6B645E] dark:text-zinc-400 mt-0.5">
              Create, configure, activate/deactivate managers, assign isolated programmes, and launch read-only previews.
            </p>
          </div>
          <button
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#385596] hover:bg-[#2E467D] text-white text-xs font-semibold transition-colors self-start sm:self-auto"
          >
            <Plus size={15} /> New Manager Account
          </button>
        </div>

        {feedback && (
          <div className="mt-4 px-4 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 text-xs font-medium text-emerald-800 dark:text-emerald-300 flex items-center justify-between gap-2">
            <span>{feedback}</span>
            <button onClick={() => setFeedback(null)} className="p-1 hover:opacity-70"><X size={14} /></button>
          </div>
        )}

        <div className="mt-5 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8E857E]" />
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="Search managers by handle, full name, department..."
              className="w-full pl-9 pr-3 py-2 rounded-full bg-[#FAF6F2] dark:bg-zinc-900 border border-[#EAE4DD] dark:border-zinc-800 text-xs font-medium text-[#1C1917] dark:text-white outline-none focus:border-[#385596]"
            />
          </div>
          <div className="flex items-center gap-1.5 bg-[#FAF6F2] dark:bg-zinc-900 p-1 rounded-full border border-[#EAE4DD] dark:border-zinc-800">
            {(['all', 'active', 'inactive'] as const).map(st => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1 rounded-full text-xs font-semibold capitalize transition-colors ${statusFilter === st ? 'bg-white dark:bg-zinc-800 text-[#385596] dark:text-blue-400 shadow-xs' : 'text-[#6B645E] dark:text-zinc-400'}`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Manager Directory Table */}
      <div className="rounded-2xl bg-white dark:bg-[#141416] border border-[#EAE4DD] dark:border-zinc-800 shadow-soft-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FAF6F2] dark:bg-zinc-900/70 border-b border-[#EAE4DD] dark:border-zinc-800 text-[#6B645E] dark:text-zinc-400">
                <th className="py-3 px-4 font-semibold">Manager Handle</th>
                <th className="py-3 px-4 font-semibold">Assigned Programmes</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Participants</th>
                <th className="py-3 px-4 font-semibold text-right">Teams / Cat</th>
                <th className="py-3 px-4 font-semibold text-right">Progress</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2EDE7] dark:divide-zinc-800/70">
              {filteredManagers.map(m => {
                const stats = getManagerStats(m.id);
                const assigned = getManagerProgrammes(m.id);
                const isActive = (m.status || 'active') === 'active';
                const isSelected = selectedManagerId === m.id;

                return (
                  <tr
                    key={m.id}
                    className={`transition-colors ${isSelected ? 'bg-[#EEF4FF]/45 dark:bg-blue-950/20' : 'hover:bg-[#FAF6F2]/60 dark:hover:bg-white/[0.02]'}`}
                  >
                    <td className="py-3.5 px-4">
                      <button onClick={() => setSelectedManagerId(m.id)} className="text-left group">
                        <p className="font-bold text-[#1C1917] dark:text-white group-hover:text-[#385596] dark:group-hover:text-blue-400">
                          {m.username}
                        </p>
                        <p className="text-[11px] text-[#78716C] dark:text-zinc-400">
                          {m.profile?.fullName || m.email || `${m.username.toLowerCase()}@artfest.com`}
                        </p>
                      </button>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex flex-wrap gap-1">
                        {assigned.length > 0 ? assigned.map(p => (
                          <span key={p.id} className="px-2 py-0.5 rounded-md bg-[#FAF6F2] dark:bg-zinc-800 border border-[#EAE4DD] dark:border-zinc-700 text-[11px] font-medium text-[#44403C] dark:text-zinc-300">
                            {p.name}
                          </span>
                        )) : (
                          <span className="text-[11px] italic text-[#8E857E]">No programme assigned</span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${isActive ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60' : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/60'}`}>
                        {isActive ? 'Active' : 'Deactivated'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-semibold tabular-nums text-[#1C1917] dark:text-zinc-200">{stats.participants}</td>
                    <td className="py-3.5 px-4 text-right font-semibold tabular-nums text-[#6B645E] dark:text-zinc-400">{stats.teams} / {stats.categories}</td>
                    <td className="py-3.5 px-4 text-right">
                      <span className="font-semibold tabular-nums text-[#1C1917] dark:text-zinc-200">{stats.progressPct}%</span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => setSelectedManagerId(m.id)}
                          className="p-1.5 rounded-lg hover:bg-[#FAF6F2] dark:hover:bg-zinc-800 text-[#385596] dark:text-blue-400"
                          title="Inspect Manager Profile & Progress"
                        >
                          <UserCheck size={15} />
                        </button>
                        <button
                          onClick={() => openEditModal(m)}
                          className="p-1.5 rounded-lg hover:bg-[#FAF6F2] dark:hover:bg-zinc-800 text-[#57534E] dark:text-zinc-300"
                          title="Edit Details & Programme Assignments"
                        >
                          <Edit2 size={15} />
                        </button>
                        {assigned[0] && (
                          <button
                            onClick={() => openReadOnlyPreview(assigned[0].id, m.id)}
                            className="p-1.5 rounded-lg hover:bg-[#EEF4FF] dark:hover:bg-blue-950/40 text-[#385596] dark:text-blue-400"
                            title="Open Read-Only Workspace Preview"
                          >
                            <Eye size={15} />
                          </button>
                        )}
                        <button
                          onClick={() => handleResetAccess(m)}
                          className="p-1.5 rounded-lg hover:bg-amber-50 dark:hover:bg-amber-950/30 text-amber-600"
                          title="Reset Access"
                        >
                          <KeyRound size={15} />
                        </button>
                        <button
                          onClick={() => handleToggleStatus(m)}
                          className={`p-1.5 rounded-lg ${isActive ? 'hover:bg-rose-50 text-rose-600' : 'hover:bg-emerald-50 text-emerald-600'}`}
                          title={isActive ? 'Deactivate Account (Retains Data)' : 'Activate Account'}
                        >
                          {isActive ? <PowerOff size={15} /> : <Power size={15} />}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredManagers.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-[#78716C] dark:text-zinc-500">
                    No matching manager accounts found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Manager Profile & Inspector Panel */}
      {selectedManager && (
        <div className="rounded-2xl bg-white dark:bg-[#141416] border border-[#EAE4DD] dark:border-zinc-800 p-5 sm:p-6 shadow-soft-card animate-in fade-in duration-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#EAE4DD] dark:border-zinc-800">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-bold text-[#1C1917] dark:text-white">{selectedManager.username}</h3>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#EEF4FF] dark:bg-blue-950/40 text-[#385596] dark:text-blue-300">
                  Manager Inspector
                </span>
              </div>
              <p className="text-xs text-[#6B645E] dark:text-zinc-400 mt-0.5">
                {selectedManager.email} · Last Login: {selectedManager.lastLoginAt ? new Date(selectedManager.lastLoginAt).toLocaleString() : 'Never recorded'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {selectedManagerProgrammes[0] && (
                <button
                  onClick={() => openReadOnlyPreview(selectedManagerProgrammes[0].id, selectedManager.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#385596] hover:bg-[#2E467D] text-white text-xs font-semibold"
                >
                  <Eye size={14} /> Open Read-Only Preview
                </button>
              )}
              <button
                onClick={() => setSelectedManagerId(null)}
                className="p-2 rounded-full border border-[#EAE4DD] dark:border-zinc-700 text-[#6B645E] hover:text-[#1C1917] dark:hover:text-white"
              >
                <X size={15} />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 mt-4 mb-5">
            {([
              { id: 'profile', label: 'Profile & Progress' },
              { id: 'programmes', label: `Programmes (${selectedManagerProgrammes.length})` },
              { id: 'participants', label: 'Assigned Participants' },
              { id: 'teams', label: 'Teams & Categories' },
              { id: 'activity', label: 'Activity History' },
            ] as const).map(tab => (
              <button
                key={tab.id}
                onClick={() => setDetailTab(tab.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${detailTab === tab.id ? 'bg-[#385596] text-white' : 'bg-[#FAF6F2] dark:bg-zinc-900 text-[#57534E] dark:text-zinc-400 border border-[#EAE4DD] dark:border-zinc-800'}`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {detailTab === 'profile' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-[#FAF6F2]/70 dark:bg-zinc-900/60 border border-[#EAE4DD] dark:border-zinc-800 space-y-2">
                <p className="font-bold text-[#1C1917] dark:text-white flex items-center gap-1.5"><Shield size={14} /> Identity & Contact</p>
                <p><span className="text-[#78716C]">Handle:</span> <strong>{selectedManager.username}</strong></p>
                <p><span className="text-[#78716C]">Full Name:</span> {selectedManager.profile?.fullName || '—'}</p>
                <p><span className="text-[#78716C]">Department:</span> {selectedManager.profile?.department || '—'}</p>
                <p><span className="text-[#78716C]">Phone:</span> {selectedManager.profile?.phone || '—'}</p>
                <p><span className="text-[#78716C]">Notes:</span> {selectedManager.profile?.notes || '—'}</p>
              </div>
              <div className="p-4 rounded-xl bg-[#FAF6F2]/70 dark:bg-zinc-900/60 border border-[#EAE4DD] dark:border-zinc-800 space-y-2">
                <p className="font-bold text-[#1C1917] dark:text-white flex items-center gap-1.5"><Activity size={14} /> Operational Progress</p>
                {(() => {
                  const st = getManagerStats(selectedManager.id);
                  return (
                    <div className="grid grid-cols-2 gap-3 pt-1">
                      <div><p className="text-lg font-bold tabular-nums">{st.programmeCount}</p><p className="text-[11px] text-[#78716C]">Programmes</p></div>
                      <div><p className="text-lg font-bold tabular-nums">{st.participants}</p><p className="text-[11px] text-[#78716C]">Participants</p></div>
                      <div><p className="text-lg font-bold tabular-nums">{st.teams} / {st.categories}</p><p className="text-[11px] text-[#78716C]">Teams / Categories</p></div>
                      <div><p className="text-lg font-bold tabular-nums">{st.declared} / {st.items}</p><p className="text-[11px] text-[#78716C]">Declared ({st.progressPct}%)</p></div>
                    </div>
                  );
                })()}
              </div>
            </div>
          )}

          {detailTab === 'programmes' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {selectedManagerProgrammes.map(p => (
                <div key={p.id} className="p-4 rounded-xl bg-[#FAF6F2]/70 dark:bg-zinc-900/60 border border-[#EAE4DD] dark:border-zinc-800 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-bold text-sm text-[#1C1917] dark:text-white">{p.name}</p>
                    <p className="text-xs text-[#6B645E] dark:text-zinc-400">Status: {p.status} · Ed. {p.editionNumber} ({p.editionYear})</p>
                  </div>
                  <button
                    onClick={() => openReadOnlyPreview(p.id, selectedManager.id)}
                    className="px-3 py-1.5 rounded-full bg-[#EEF4FF] dark:bg-blue-950/40 text-[#385596] dark:text-blue-300 text-xs font-semibold"
                  >
                    Preview
                  </button>
                </div>
              ))}
              {selectedManagerProgrammes.length === 0 && (
                <p className="text-xs text-[#78716C]">No programmes currently assigned to this manager.</p>
              )}
            </div>
          )}

          {detailTab === 'participants' && (
            <div className="space-y-3 max-h-80 overflow-y-auto">
              {selectedManagerProgrammes.map(prog => {
                const pState = allProgrammesData[prog.id];
                const list = pState?.participants || [];
                return (
                  <div key={prog.id} className="border border-[#EAE4DD] dark:border-zinc-800 rounded-xl p-3">
                    <p className="text-xs font-bold text-[#385596] dark:text-blue-400 mb-2 flex items-center gap-1.5">
                      <FolderKanban size={13} /> {prog.name} ({list.length})
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                      {list.slice(0, 24).map(part => (
                        <div key={part.id} className="px-3 py-2 rounded-lg bg-[#FAF6F2] dark:bg-zinc-900 text-xs">
                          <span className="font-mono font-bold text-[#385596] dark:text-blue-400 mr-1.5">{part.chestNumber}</span>
                          <span className="font-medium text-[#1C1917] dark:text-zinc-200">{part.name}</span>
                        </div>
                      ))}
                      {list.length === 0 && <p className="text-xs text-[#78716C]">No participants recorded.</p>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {detailTab === 'teams' && (
            <div className="space-y-3">
              {selectedManagerProgrammes.map(prog => {
                const pState = allProgrammesData[prog.id];
                return (
                  <div key={prog.id} className="p-4 rounded-xl border border-[#EAE4DD] dark:border-zinc-800 bg-[#FAF6F2]/60 dark:bg-zinc-900/50">
                    <p className="text-xs font-bold text-[#1C1917] dark:text-white mb-2">{prog.name}</p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      <div>
                        <p className="font-semibold text-[#6B645E] mb-1">Teams ({pState?.teams?.length || 0})</p>
                        <div className="flex flex-wrap gap-1.5">
                          {(pState?.teams || []).map(t => (
                            <span key={t.id} className="px-2.5 py-1 rounded-full bg-white dark:bg-zinc-800 border border-[#EAE4DD] dark:border-zinc-700">{t.name}</span>
                          ))}
                        </div>
                      </div>
                      <div>
                        <p className="font-semibold text-[#6B645E] mb-1">Categories ({pState?.categories?.length || 0})</p>
                        <div className="flex flex-wrap gap-1.5">
                          {(pState?.categories || []).map(c => (
                            <span key={c.id} className="px-2.5 py-1 rounded-full bg-white dark:bg-zinc-800 border border-[#EAE4DD] dark:border-zinc-700">{c.name}</span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {detailTab === 'activity' && (
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {selectedManagerLogs.map(log => (
                <div key={log.id} className="p-3 rounded-xl bg-[#FAF6F2]/70 dark:bg-zinc-900/60 border border-[#EAE4DD] dark:border-zinc-800 text-xs flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-[#1C1917] dark:text-zinc-200">{log.action} · {log.affectedRecord}</p>
                    <p className="text-[11px] text-[#78716C]">{log.programmeName || log.programmeId}</p>
                  </div>
                  <span className="text-[11px] text-[#78716C] tabular-nums shrink-0">{new Date(log.timestamp).toLocaleString()}</span>
                </div>
              ))}
              {selectedManagerLogs.length === 0 && (
                <p className="text-xs text-[#78716C]">No recent audit logs matched this manager.</p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Create / Edit Manager Modal */}
      {showModal && (
        <div className="fixed inset-0 z-[1000] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#141416] border border-[#EAE4DD] dark:border-zinc-800 p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold font-serif text-[#1C1917] dark:text-white">
                {editingManager ? `Edit Manager: ${editingManager.username}` : 'Create Manager Account'}
              </h3>
              <button onClick={() => setShowModal(false)} className="p-1.5 rounded-full hover:bg-stone-100 dark:hover:bg-zinc-800"><X size={16} /></button>
            </div>
            <form onSubmit={handleSaveManager} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-[#44403C] dark:text-zinc-300 mb-1">Account Handle *</label>
                <input
                  type="text"
                  required
                  value={formUsername}
                  onChange={e => setFormUsername(e.target.value)}
                  disabled={!!editingManager}
                  placeholder="e.g. CoordinatorWest"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF6F2] dark:bg-zinc-900 border border-[#EAE4DD] dark:border-zinc-800 text-sm font-medium outline-none focus:border-[#385596] disabled:opacity-60"
                />
                <p className="text-[11px] text-[#78716C] mt-1">Auth email: {(formUsername || 'handle').trim().toLowerCase()}@artfest.com</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#44403C] dark:text-zinc-300 mb-1">Full Name</label>
                  <input
                    type="text"
                    value={formFullName}
                    onChange={e => setFormFullName(e.target.value)}
                    placeholder="Display name"
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF6F2] dark:bg-zinc-900 border border-[#EAE4DD] dark:border-zinc-800 outline-none focus:border-[#385596]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#44403C] dark:text-zinc-300 mb-1">Phone</label>
                  <input
                    type="text"
                    value={formPhone}
                    onChange={e => setFormPhone(e.target.value)}
                    placeholder="Contact phone"
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF6F2] dark:bg-zinc-900 border border-[#EAE4DD] dark:border-zinc-800 outline-none focus:border-[#385596]"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] dark:text-zinc-300 mb-1">Department / Zone</label>
                <input
                  type="text"
                  value={formDepartment}
                  onChange={e => setFormDepartment(e.target.value)}
                  placeholder="e.g. Cultural Wing"
                  className="w-full px-3 py-2 rounded-xl bg-[#FAF6F2] dark:bg-zinc-900 border border-[#EAE4DD] dark:border-zinc-800 outline-none focus:border-[#385596]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] dark:text-zinc-300 mb-1.5">Assigned Programmes</label>
                <div className="space-y-1.5 max-h-40 overflow-y-auto p-2 rounded-xl bg-[#FAF6F2] dark:bg-zinc-900 border border-[#EAE4DD] dark:border-zinc-800">
                  {programmes.map(p => {
                    const checked = formAssignedProgrammes.includes(p.id);
                    return (
                      <label key={p.id} className="flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-white dark:hover:bg-zinc-800 cursor-pointer">
                        <span className="font-medium text-[#1C1917] dark:text-zinc-200">{p.name} <span className="text-[10px] text-[#78716C]">({p.status})</span></span>
                        <button
                          type="button"
                          onClick={() => setFormAssignedProgrammes(prev => checked ? prev.filter(id => id !== p.id) : [...prev, p.id])}
                          className={`w-5 h-5 rounded-md flex items-center justify-center border ${checked ? 'bg-[#385596] border-[#385596] text-white' : 'border-[#D6CFC9] dark:border-zinc-600'}`}
                        >
                          {checked && <Check size={12} />}
                        </button>
                      </label>
                    );
                  })}
                </div>
              </div>
              <div>
                <label className="block font-semibold text-[#44403C] dark:text-zinc-300 mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={formNotes}
                  onChange={e => setFormNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#FAF6F2] dark:bg-zinc-900 border border-[#EAE4DD] dark:border-zinc-800 outline-none focus:border-[#385596]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 rounded-full border border-[#EAE4DD] dark:border-zinc-700 font-semibold">Cancel</button>
                <button type="submit" disabled={saving} className="px-5 py-2 rounded-full bg-[#385596] hover:bg-[#2E467D] text-white font-semibold disabled:opacity-50">
                  {saving ? 'Saving...' : editingManager ? 'Save Changes' : 'Create Manager'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ManagersManagement;
