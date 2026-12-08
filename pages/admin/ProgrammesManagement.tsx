import React, { useMemo, useState } from 'react';
import {
  Archive, Check, Edit2, Eye, FolderKanban, Pause, Play, Plus, Trash2, X, CheckCircle2
} from 'lucide-react';
import { useFirebase } from '../../hooks/useFirebase';
import { Programme, ProgrammeStatus, ResultStatus, UserRole } from '../../types';

const STATUS_STYLES: Record<ProgrammeStatus, string> = {
  Draft: 'bg-stone-100 text-stone-700 border-stone-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700',
  Active: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60',
  Paused: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60',
  Completed: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800/60',
  Archived: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/60',
};

const ALL_STATUSES: ProgrammeStatus[] = ['Draft', 'Active', 'Paused', 'Completed', 'Archived'];

const ProgrammesManagement: React.FC = () => {
  const {
    programmes,
    globalUsers,
    allProgrammesData,
    createProgramme,
    updateProgramme,
    changeProgrammeStatus,
    assignProgrammeManagers,
    deleteProgramme,
    openReadOnlyPreview,
  } = useFirebase();

  const [statusFilter, setStatusFilter] = useState<'ALL' | ProgrammeStatus>('ALL');
  const [showModal, setShowModal] = useState(false);
  const [editingProg, setEditingProg] = useState<Programme | null>(null);
  const [formName, setFormName] = useState('');
  const [formEditionNumber, setFormEditionNumber] = useState(1);
  const [formEditionYear, setFormEditionYear] = useState('2026');
  const [formDescription, setFormDescription] = useState('');
  const [formStatus, setFormStatus] = useState<ProgrammeStatus>('Active');
  const [formManagerIds, setFormManagerIds] = useState<string[]>([]);
  const [formTemplateSourceId, setFormTemplateSourceId] = useState<string>('');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Programme | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');

  const managers = useMemo(
    () => globalUsers.filter(u => u.username.toLowerCase() !== 'admin' && u.role === UserRole.MANAGER),
    [globalUsers]
  );

  const filtered = useMemo(() => {
    if (statusFilter === 'ALL') return programmes;
    return programmes.filter(p => p.status === statusFilter);
  }, [programmes, statusFilter]);

  const openCreateModal = () => {
    setEditingProg(null);
    setFormName('');
    setFormEditionNumber(programmes.length + 1);
    setFormEditionYear('2026');
    setFormDescription('');
    setFormStatus('Active');
    setFormManagerIds([]);
    setFormTemplateSourceId('');
    setShowModal(true);
  };

  const openEditModal = (p: Programme) => {
    setEditingProg(p);
    setFormName(p.name);
    setFormEditionNumber(p.editionNumber);
    setFormEditionYear(p.editionYear);
    setFormDescription(p.description || '');
    setFormStatus(p.status);
    setFormManagerIds(p.assignedManagerIds || []);
    setFormTemplateSourceId('');
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;
    setSaving(true);
    try {
      if (editingProg) {
        await updateProgramme({
          ...editingProg,
          name: formName.trim(),
          editionNumber: Number(formEditionNumber) || 1,
          editionYear: formEditionYear.trim() || '2026',
          description: formDescription.trim(),
          status: formStatus,
        }, `Updated programme configuration for ${formName.trim()}`);
        await assignProgrammeManagers(editingProg.id, formManagerIds, formManagerIds[0]);
      } else {
        await createProgramme({
          name: formName.trim(),
          editionNumber: Number(formEditionNumber) || 1,
          editionYear: formEditionYear.trim() || '2026',
          description: formDescription.trim(),
          status: formStatus,
          assignedManagerIds: formManagerIds,
          templateSourceProgrammeId: formTemplateSourceId || undefined,
        });
      }
      setShowModal(false);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    if (deleteConfirmText.trim() !== deleteTarget.name.trim()) return;
    await deleteProgramme(deleteTarget.id);
    setDeleteTarget(null);
    setDeleteConfirmText('');
  };

  return (
    <div className="space-y-6 pb-20 animate-in fade-in duration-300">
      <div className="rounded-2xl bg-white dark:bg-[#141416] border border-[#EAE4DD] dark:border-zinc-800 p-5 sm:p-6 shadow-soft-card">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold font-serif text-[#1C1917] dark:text-white">Programmes Management</h2>
            <p className="text-xs sm:text-sm text-[#6B645E] dark:text-zinc-400 mt-0.5">
              Provision isolated programme workspaces, control lifecycle statuses, and assign manager ownership.
            </p>
          </div>
          <button
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#385596] hover:bg-[#2E467D] text-white text-xs font-semibold transition-colors self-start sm:self-auto"
          >
            <Plus size={15} /> Create Programme
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5">
          {(['ALL', ...ALL_STATUSES] as const).map(st => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${statusFilter === st ? 'bg-[#385596] text-white' : 'bg-[#FAF6F2] dark:bg-zinc-900 text-[#57534E] dark:text-zinc-400 border border-[#EAE4DD] dark:border-zinc-800'}`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {filtered.map(prog => {
          const pState = allProgrammesData[prog.id];
          const pCount = pState?.participants?.length || 0;
          const iCount = pState?.items?.length || 0;
          const tCount = pState?.teams?.length || 0;
          const dCount = (pState?.results || []).filter(r => r.status === ResultStatus.DECLARED).length;
          const assigned = managers.filter(m => (prog.assignedManagerIds || []).includes(m.id));

          return (
            <div key={prog.id} className="rounded-2xl bg-white dark:bg-[#141416] border border-[#EAE4DD] dark:border-zinc-800 p-5 shadow-soft-card flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <FolderKanban size={16} className="text-[#385596] dark:text-blue-400 shrink-0" />
                      <h3 className="text-base font-bold text-[#1C1917] dark:text-white">{prog.name}</h3>
                    </div>
                    <p className="text-xs text-[#6B645E] dark:text-zinc-400 mt-0.5">
                      ID: <span className="font-mono">{prog.id}</span> · Edition {prog.editionNumber} ({prog.editionYear})
                    </p>
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${STATUS_STYLES[prog.status]}`}>
                    {prog.status}
                  </span>
                </div>

                {prog.description && (
                  <p className="text-xs text-[#57534E] dark:text-zinc-400 mt-2.5">{prog.description}</p>
                )}

                <div className="mt-4 grid grid-cols-4 gap-2 text-center p-3 rounded-xl bg-[#FAF6F2] dark:bg-zinc-900/70 border border-[#EAE4DD] dark:border-zinc-800">
                  <div><p className="text-sm font-bold tabular-nums">{pCount}</p><p className="text-[10px] text-[#78716C]">Participants</p></div>
                  <div><p className="text-sm font-bold tabular-nums">{tCount}</p><p className="text-[10px] text-[#78716C]">Teams</p></div>
                  <div><p className="text-sm font-bold tabular-nums">{iCount}</p><p className="text-[10px] text-[#78716C]">Items</p></div>
                  <div><p className="text-sm font-bold tabular-nums">{dCount}</p><p className="text-[10px] text-[#78716C]">Declared</p></div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="text-[#78716C] font-medium">Managers:</span>
                  {assigned.length > 0 ? assigned.map(m => (
                    <span key={m.id} className="px-2 py-0.5 rounded-full bg-[#EEF4FF] dark:bg-blue-950/40 text-[#385596] dark:text-blue-300 text-[11px] font-semibold">
                      {m.username}
                    </span>
                  )) : (
                    <span className="text-[11px] italic text-amber-600">Unassigned</span>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-[#F2EDE7] dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    onClick={() => openReadOnlyPreview(prog.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#EEF4FF] dark:bg-blue-950/40 text-[#385596] dark:text-blue-300 text-xs font-semibold hover:bg-[#E0EBFF]"
                  >
                    <Eye size={13} /> Preview
                  </button>
                  <button
                    onClick={() => openEditModal(prog)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#FAF6F2] dark:bg-zinc-900 border border-[#EAE4DD] dark:border-zinc-700 text-xs font-semibold hover:bg-[#F2EDE7]"
                  >
                    <Edit2 size={13} /> Edit
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  {prog.status !== 'Active' && (
                    <button
                      onClick={() => changeProgrammeStatus(prog.id, 'Active', 'Activated from Programmes Management')}
                      className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                      title="Activate / Reopen Programme"
                    >
                      <Play size={15} />
                    </button>
                  )}
                  {prog.status === 'Active' && (
                    <button
                      onClick={() => changeProgrammeStatus(prog.id, 'Paused', 'Paused from Programmes Management')}
                      className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/30"
                      title="Pause Programme"
                    >
                      <Pause size={15} />
                    </button>
                  )}
                  {prog.status !== 'Completed' && prog.status !== 'Archived' && (
                    <button
                      onClick={() => changeProgrammeStatus(prog.id, 'Completed', 'Marked Completed')}
                      className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/30"
                      title="Mark Completed"
                    >
                      <CheckCircle2 size={15} />
                    </button>
                  )}
                  {prog.status !== 'Archived' && (
                    <button
                      onClick={() => changeProgrammeStatus(prog.id, 'Archived', 'Archived by Admin')}
                      className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                      title="Archive Programme"
                    >
                      <Archive size={15} />
                    </button>
                  )}
                  <button
                    onClick={() => { setDeleteTarget(prog); setDeleteConfirmText(''); }}
                    className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                    title="Delete Programme"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Create / Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-[1000] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#141416] border border-[#EAE4DD] dark:border-zinc-800 p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold font-serif text-[#1C1917] dark:text-white">
                {editingProg ? `Edit Programme: ${editingProg.name}` : 'Create Programme Workspace'}
              </h3>
              <button onClick={() => setShowModal(false)} className="p-1.5 rounded-full hover:bg-stone-100 dark:hover:bg-zinc-800"><X size={16} /></button>
            </div>
            <form onSubmit={handleSave} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold mb-1">Programme Name *</label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={e => setFormName(e.target.value)}
                  placeholder="e.g. Sahityotsav Central Zone 2026"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF6F2] dark:bg-zinc-900 border border-[#EAE4DD] dark:border-zinc-800 text-sm outline-none focus:border-[#385596]"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Edition #</label>
                  <input
                    type="number"
                    min={1}
                    value={formEditionNumber}
                    onChange={e => setFormEditionNumber(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF6F2] dark:bg-zinc-900 border border-[#EAE4DD] dark:border-zinc-800 outline-none focus:border-[#385596]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Year</label>
                  <input
                    type="text"
                    value={formEditionYear}
                    onChange={e => setFormEditionYear(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF6F2] dark:bg-zinc-900 border border-[#EAE4DD] dark:border-zinc-800 outline-none focus:border-[#385596]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Status</label>
                  <select
                    value={formStatus}
                    onChange={e => setFormStatus(e.target.value as ProgrammeStatus)}
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF6F2] dark:bg-zinc-900 border border-[#EAE4DD] dark:border-zinc-800 outline-none focus:border-[#385596]"
                  >
                    {ALL_STATUSES.map(st => <option key={st} value={st}>{st}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Description</label>
                <textarea
                  rows={2}
                  value={formDescription}
                  onChange={e => setFormDescription(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#FAF6F2] dark:bg-zinc-900 border border-[#EAE4DD] dark:border-zinc-800 outline-none focus:border-[#385596]"
                />
              </div>
              {!editingProg && programmes.length > 0 && (
                <div>
                  <label className="block font-semibold mb-1">Copy Structure From Existing Programme (Optional)</label>
                  <select
                    value={formTemplateSourceId}
                    onChange={e => setFormTemplateSourceId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF6F2] dark:bg-zinc-900 border border-[#EAE4DD] dark:border-zinc-800 outline-none focus:border-[#385596]"
                  >
                    <option value="">Start clean (blank workspace)</option>
                    {programmes.map(p => (
                      <option key={p.id} value={p.id}>{p.name} (categories, grade tiers, scoring settings)</option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block font-semibold mb-1.5">Assign Managers</label>
                <div className="space-y-1.5 max-h-36 overflow-y-auto p-2 rounded-xl bg-[#FAF6F2] dark:bg-zinc-900 border border-[#EAE4DD] dark:border-zinc-800">
                  {managers.map(m => {
                    const checked = formManagerIds.includes(m.id);
                    return (
                      <label key={m.id} className="flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-white dark:hover:bg-zinc-800 cursor-pointer">
                        <span className="font-medium">{m.username} <span className="text-[10px] text-[#78716C]">({m.status || 'active'})</span></span>
                        <button
                          type="button"
                          onClick={() => setFormManagerIds(prev => checked ? prev.filter(id => id !== m.id) : [...prev, m.id])}
                          className={`w-5 h-5 rounded-md flex items-center justify-center border ${checked ? 'bg-[#385596] border-[#385596] text-white' : 'border-[#D6CFC9] dark:border-zinc-600'}`}
                        >
                          {checked && <Check size={12} />}
                        </button>
                      </label>
                    );
                  })}
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 rounded-full border border-[#EAE4DD] dark:border-zinc-700 font-semibold">Cancel</button>
                <button type="submit" disabled={saving} className="px-5 py-2 rounded-full bg-[#385596] hover:bg-[#2E467D] text-white font-semibold disabled:opacity-50">
                  {saving ? 'Saving...' : editingProg ? 'Save Programme' : 'Create Programme'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Explicit Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-[1000] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#141416] border border-rose-200 dark:border-rose-900/60 p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-bold text-rose-600 dark:text-rose-400">Delete Programme Workspace?</h3>
            <p className="text-xs text-[#57534E] dark:text-zinc-300">
              This will permanently remove <strong>{deleteTarget.name}</strong> and its isolated workspace records. Global user accounts and other programmes will remain intact. Type the exact programme name to confirm:
            </p>
            <input
              type="text"
              value={deleteConfirmText}
              onChange={e => setDeleteConfirmText(e.target.value)}
              placeholder={deleteTarget.name}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF6F2] dark:bg-zinc-900 border border-[#EAE4DD] dark:border-zinc-800 text-sm outline-none focus:border-rose-500"
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setDeleteTarget(null)} className="px-4 py-2 rounded-full border border-[#EAE4DD] dark:border-zinc-700 text-xs font-semibold">Cancel</button>
              <button
                onClick={handleConfirmDelete}
                disabled={deleteConfirmText.trim() !== deleteTarget.name.trim()}
                className="px-4 py-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-40"
              >
                Permanently Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProgrammesManagement;
