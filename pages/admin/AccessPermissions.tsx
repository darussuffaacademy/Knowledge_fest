import React, { useMemo, useState } from 'react';
import {
  Check, Copy, Eye, Layers, Plus, Save, Shield, Trash2, X
} from 'lucide-react';
import { useFirebase } from '../../hooks/useFirebase';
import {
  ALL_MANAGER_WORKSPACE_TABS,
  DEFAULT_MANAGER_ACTION_PERMISSIONS,
  MANAGER_PERMISSION_ACTIONS,
  SIDEBAR_GROUPS,
  TAB_DISPLAY_NAMES,
} from '../../constants';
import {
  ManagerActionPermissions,
  ManagerPermissionAction,
  RoleTemplate,
  UserRole,
} from '../../types';

const SETTINGS_SUBVIEWS = [
  { id: 'details', label: 'Event Details' },
  { id: 'display', label: 'Display & Layout' },
  { id: 'users', label: 'Users & Access' },
  { id: 'instructions', label: 'Instructions' },
  { id: 'data', label: 'Continuity & Reset' },
];

const AccessPermissions: React.FC = () => {
  const {
    globalUsers,
    roleTemplates,
    getEffectiveManagerPermissions,
    updateManagerPermissions,
    saveRoleTemplate,
    deleteRoleTemplate,
  } = useFirebase();

  const managers = useMemo(
    () => globalUsers.filter(u => u.username.toLowerCase() !== 'admin' && u.role === UserRole.MANAGER),
    [globalUsers]
  );

  const [selectedManagerId, setSelectedManagerId] = useState<string>(() => managers[0]?.id || '');
  const [draftPerms, setDraftPerms] = useState<ManagerActionPermissions | null>(null);
  const [savingManager, setSavingManager] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Template Modal
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<RoleTemplate | null>(null);
  const [tplName, setTplName] = useState('');
  const [tplDesc, setTplDesc] = useState('');

  const selectedManager = useMemo(
    () => managers.find(m => m.id === selectedManagerId) || managers[0] || null,
    [managers, selectedManagerId]
  );

  const effectivePerms: ManagerActionPermissions = useMemo(() => {
    if (draftPerms) return draftPerms;
    return selectedManager ? getEffectiveManagerPermissions(selectedManager) : DEFAULT_MANAGER_ACTION_PERMISSIONS;
  }, [draftPerms, selectedManager, getEffectiveManagerPermissions]);

  const handleSelectManager = (id: string) => {
    setSelectedManagerId(id);
    const mgr = managers.find(m => m.id === id);
    setDraftPerms(mgr ? getEffectiveManagerPermissions(mgr) : null);
    setStatusMsg(null);
  };

  const toggleAction = (action: ManagerPermissionAction) => {
    setDraftPerms({
      ...effectivePerms,
      actions: {
        ...effectivePerms.actions,
        [action]: !effectivePerms.actions[action],
      },
    });
  };

  const toggleTab = (tab: string) => {
    const exists = effectivePerms.visibleTabs.includes(tab);
    const nextTabs = exists
      ? effectivePerms.visibleTabs.filter(t => t !== tab)
      : [...effectivePerms.visibleTabs, tab];
    setDraftPerms({
      ...effectivePerms,
      visibleTabs: nextTabs,
    });
  };

  const toggleSettingsSubView = (subView: string) => {
    const current = effectivePerms.allowedSettingsSubViews || [];
    const exists = current.includes(subView);
    const next = exists ? current.filter(s => s !== subView) : [...current, subView];
    setDraftPerms({
      ...effectivePerms,
      allowedSettingsSubViews: next,
    });
  };

  const applyTemplate = (tpl: RoleTemplate) => {
    setDraftPerms({
      ...tpl.permissions,
      actions: { ...tpl.permissions.actions },
      visibleTabs: [...tpl.permissions.visibleTabs],
      allowedSettingsSubViews: [...(tpl.permissions.allowedSettingsSubViews || [])],
      templateId: tpl.id,
    });
    setStatusMsg(`Applied template "${tpl.name}" to draft. Click Save Manager Permissions to persist.`);
  };

  const handleSaveManagerPerms = async () => {
    if (!selectedManager) return;
    setSavingManager(true);
    try {
      await updateManagerPermissions(selectedManager.id, effectivePerms);
      setDraftPerms(null);
      setStatusMsg(`Saved granular permissions & sidebar layout for "${selectedManager.username}".`);
    } finally {
      setSavingManager(false);
    }
  };

  const openSaveAsTemplateModal = (tpl?: RoleTemplate) => {
    setEditingTemplate(tpl || null);
    setTplName(tpl ? tpl.name : '');
    setTplDesc(tpl ? tpl.description : '');
    setShowTemplateModal(true);
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tplName.trim()) return;
    const now = new Date().toISOString();
    const template: RoleTemplate = {
      id: editingTemplate?.id || `tpl_${Date.now()}`,
      name: tplName.trim(),
      description: tplDesc.trim() || 'Custom manager permission profile',
      createdAt: editingTemplate?.createdAt || now,
      updatedAt: now,
      permissions: editingTemplate ? editingTemplate.permissions : effectivePerms,
    };
    await saveRoleTemplate(template);
    setShowTemplateModal(false);
    setStatusMsg(`Saved Role Template "${template.name}".`);
  };

  return (
    <div className="space-y-6 pb-20 animate-in fade-in duration-300">
      <div className="rounded-2xl bg-white dark:bg-[#141416] border border-[#EAE4DD] dark:border-zinc-800 p-5 sm:p-6 shadow-soft-card">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold font-serif text-[#1C1917] dark:text-white">Access & Permissions</h2>
            <p className="text-xs sm:text-sm text-[#6B645E] dark:text-zinc-400 mt-0.5">
              Define reusable Role Templates, enforce 8-action permissions, toggle sidebar tabs & Settings access, and preview each manager's live navigation.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => openSaveAsTemplateModal()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#EAE4DD] dark:border-zinc-700 bg-[#FAF6F2] dark:bg-zinc-900 text-xs font-semibold hover:bg-[#F2EDE7]"
            >
              <Plus size={14} /> Save Draft as Template
            </button>
            <button
              onClick={handleSaveManagerPerms}
              disabled={!selectedManager || savingManager}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#385596] hover:bg-[#2E467D] text-white text-xs font-semibold disabled:opacity-50"
            >
              <Save size={14} /> {savingManager ? 'Saving...' : 'Save Manager Permissions'}
            </button>
          </div>
        </div>

        {statusMsg && (
          <div className="mt-4 px-4 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 text-xs font-medium text-emerald-800 dark:text-emerald-300 flex items-center justify-between">
            <span>{statusMsg}</span>
            <button onClick={() => setStatusMsg(null)}><X size={14} /></button>
          </div>
        )}
      </div>

      {/* Role Templates Strip */}
      <div className="rounded-2xl bg-white dark:bg-[#141416] border border-[#EAE4DD] dark:border-zinc-800 p-5 shadow-soft-card">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold text-[#1C1917] dark:text-white flex items-center gap-2">
            <Layers size={15} className="text-[#385596] dark:text-blue-400" /> Role Templates
          </h3>
          <span className="text-[11px] text-[#78716C]">Click "Apply" to load a template onto the selected manager</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {roleTemplates.map(tpl => (
            <div key={tpl.id} className="p-3.5 rounded-xl bg-[#FAF6F2]/75 dark:bg-zinc-900/60 border border-[#EAE4DD] dark:border-zinc-800 flex flex-col justify-between gap-2.5">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <p className="font-bold text-xs text-[#1C1917] dark:text-white">{tpl.name}</p>
                  {!tpl.id.startsWith('tpl_') || tpl.id.length > 18 ? (
                    <button onClick={() => deleteRoleTemplate(tpl.id)} className="text-rose-500 hover:text-rose-700" title="Delete Template"><Trash2 size={13} /></button>
                  ) : null}
                </div>
                <p className="text-[11px] text-[#6B645E] dark:text-zinc-400 mt-1 line-clamp-2">{tpl.description}</p>
              </div>
              <button
                onClick={() => applyTemplate(tpl)}
                className="w-full py-1.5 rounded-full bg-white dark:bg-zinc-800 border border-[#EAE4DD] dark:border-zinc-700 text-[11px] font-semibold text-[#385596] dark:text-blue-400 hover:bg-[#EEF4FF] flex items-center justify-center gap-1"
              >
                <Copy size={12} /> Apply to {selectedManager?.username || 'Manager'}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Main Editor + Live Sidebar Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Selector + Actions + Tabs */}
        <div className="lg:col-span-8 space-y-6">
          <div className="rounded-2xl bg-white dark:bg-[#141416] border border-[#EAE4DD] dark:border-zinc-800 p-5 shadow-soft-card">
            <label className="block text-xs font-bold text-[#44403C] dark:text-zinc-300 mb-2">Target Manager Account</label>
            <div className="flex flex-wrap gap-2">
              {managers.map(m => (
                <button
                  key={m.id}
                  onClick={() => handleSelectManager(m.id)}
                  className={`px-3.5 py-2 rounded-full text-xs font-semibold border transition-colors ${(selectedManager?.id === m.id) ? 'bg-[#385596] text-white border-[#385596]' : 'bg-[#FAF6F2] dark:bg-zinc-900 border-[#EAE4DD] dark:border-zinc-800 text-[#1C1917] dark:text-zinc-200'}`}
                >
                  {m.username}
                </button>
              ))}
              {managers.length === 0 && <p className="text-xs text-[#78716C]">No manager accounts available.</p>}
            </div>
          </div>

          {/* 8 Granular Actions */}
          <div className="rounded-2xl bg-white dark:bg-[#141416] border border-[#EAE4DD] dark:border-zinc-800 p-5 shadow-soft-card">
            <h3 className="text-sm font-bold text-[#1C1917] dark:text-white mb-3 flex items-center gap-2">
              <Shield size={15} className="text-[#385596] dark:text-blue-400" /> Action Capabilities
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {MANAGER_PERMISSION_ACTIONS.map(act => {
                const enabled = !!effectivePerms.actions[act.key];
                return (
                  <button
                    key={act.key}
                    type="button"
                    onClick={() => toggleAction(act.key)}
                    className={`p-3 rounded-xl border text-left transition-all flex items-start justify-between gap-3 ${enabled ? 'bg-[#EEF4FF]/60 dark:bg-blue-950/25 border-[#C7D8F5] dark:border-blue-800/60' : 'bg-[#FAF6F2]/60 dark:bg-zinc-900/50 border-[#EAE4DD] dark:border-zinc-800 opacity-75'}`}
                  >
                    <div>
                      <p className="text-xs font-bold text-[#1C1917] dark:text-white">{act.label}</p>
                      <p className="text-[11px] text-[#6B645E] dark:text-zinc-400 mt-0.5">{act.description}</p>
                    </div>
                    <span className={`w-5 h-5 rounded-md flex items-center justify-center border shrink-0 mt-0.5 ${enabled ? 'bg-[#385596] border-[#385596] text-white' : 'border-[#C7BFB8] dark:border-zinc-600'}`}>
                      {enabled && <Check size={12} />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sidebar Visibility & Settings Access */}
          <div className="rounded-2xl bg-white dark:bg-[#141416] border border-[#EAE4DD] dark:border-zinc-800 p-5 shadow-soft-card space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#1C1917] dark:text-white">Sidebar Pages Visibility</h3>
              <div className="flex gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => setDraftPerms({ ...effectivePerms, visibleTabs: [...ALL_MANAGER_WORKSPACE_TABS] })}
                  className="text-[#385596] dark:text-blue-400 font-semibold hover:underline"
                >
                  Enable All
                </button>
                <button
                  type="button"
                  onClick={() => setDraftPerms({ ...effectivePerms, visibleTabs: ['Dashboard'] })}
                  className="text-[#6B645E] font-semibold hover:underline"
                >
                  Minimal
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 text-xs">
              {ALL_MANAGER_WORKSPACE_TABS.map(tab => {
                const enabled = effectivePerms.visibleTabs.includes(tab);
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => toggleTab(tab)}
                    className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 transition-colors ${enabled ? 'bg-white dark:bg-zinc-900 border-[#385596]/40 text-[#1C1917] dark:text-white font-semibold' : 'bg-[#FAF6F2]/60 dark:bg-zinc-900/40 border-[#EAE4DD] dark:border-zinc-800 text-[#8E857E]'}`}
                  >
                    <span className="truncate">{TAB_DISPLAY_NAMES[tab] || tab}</span>
                    <span className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 ${enabled ? 'bg-[#385596] border-[#385596] text-white' : 'border-[#C7BFB8] dark:border-zinc-700'}`}>
                      {enabled && <Check size={10} />}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Settings Governance */}
            <div className="pt-4 border-t border-[#EAE4DD] dark:border-zinc-800 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-[#1C1917] dark:text-white">Programme Settings Access</p>
                  <p className="text-[11px] text-[#6B645E] dark:text-zinc-400">Allow manager to open the Settings page and specific sub-sections</p>
                </div>
                <button
                  type="button"
                  onClick={() => setDraftPerms({ ...effectivePerms, allowSettingsAccess: !effectivePerms.allowSettingsAccess })}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold ${effectivePerms.allowSettingsAccess ? 'bg-emerald-600 text-white' : 'bg-stone-200 dark:bg-zinc-800 text-stone-700 dark:text-zinc-300'}`}
                >
                  {effectivePerms.allowSettingsAccess ? 'Allowed' : 'Blocked'}
                </button>
              </div>
              {effectivePerms.allowSettingsAccess && (
                <div className="flex flex-wrap gap-2">
                  {SETTINGS_SUBVIEWS.map(sv => {
                    const allowed = (effectivePerms.allowedSettingsSubViews || []).includes(sv.id);
                    return (
                      <button
                        key={sv.id}
                        type="button"
                        onClick={() => toggleSettingsSubView(sv.id)}
                        className={`px-3 py-1 rounded-full text-[11px] font-semibold border ${allowed ? 'bg-[#EEF4FF] border-[#C7D8F5] text-[#385596] dark:bg-blue-950/40 dark:border-blue-800 dark:text-blue-300' : 'bg-[#FAF6F2] dark:bg-zinc-900 border-[#EAE4DD] dark:border-zinc-800 text-[#8E857E]'}`}
                      >
                        {sv.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: Live Manager Sidebar Preview */}
        <div className="lg:col-span-4">
          <div className="sticky top-6 rounded-2xl bg-white dark:bg-[#141416] border border-[#EAE4DD] dark:border-zinc-800 p-5 shadow-soft-card">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#EAE4DD] dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <Eye size={15} className="text-[#385596] dark:text-blue-400" />
                <h3 className="text-sm font-bold text-[#1C1917] dark:text-white">Manager Sidebar Preview</h3>
              </div>
              <span className="text-[11px] font-semibold text-[#6B645E]">{selectedManager?.username || '—'}</span>
            </div>

            <div className="space-y-4">
              {SIDEBAR_GROUPS.map(grp => {
                const visible = grp.tabs.filter(tab => {
                  if (tab === 'Settings' && !effectivePerms.allowSettingsAccess) return false;
                  return effectivePerms.visibleTabs.includes(tab);
                });
                if (visible.length === 0) return null;
                return (
                  <div key={grp.title}>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#8E857E] mb-1.5 px-2">{grp.title}</p>
                    <div className="space-y-1">
                      {visible.map(tab => (
                        <div key={tab} className="px-3 py-2 rounded-full bg-[#FAF6F2] dark:bg-zinc-900 text-xs font-medium text-[#1C1917] dark:text-zinc-200 flex items-center justify-between">
                          <span>{TAB_DISPLAY_NAMES[tab] || tab}</span>
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Save Role Template Modal */}
      {showTemplateModal && (
        <div className="fixed inset-0 z-[1000] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#141416] border border-[#EAE4DD] dark:border-zinc-800 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold font-serif">Save Role Template</h3>
              <button onClick={() => setShowTemplateModal(false)}><X size={16} /></button>
            </div>
            <form onSubmit={handleSaveTemplate} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Template Name *</label>
                <input
                  type="text"
                  required
                  value={tplName}
                  onChange={e => setTplName(e.target.value)}
                  placeholder="e.g. Regional Stage Director"
                  className="w-full px-3.5 py-2 rounded-xl bg-[#FAF6F2] dark:bg-zinc-900 border border-[#EAE4DD] dark:border-zinc-800 outline-none focus:border-[#385596]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Description</label>
                <textarea
                  rows={2}
                  value={tplDesc}
                  onChange={e => setTplDesc(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-[#FAF6F2] dark:bg-zinc-900 border border-[#EAE4DD] dark:border-zinc-800 outline-none focus:border-[#385596]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowTemplateModal(false)} className="px-4 py-2 rounded-full border border-[#EAE4DD] dark:border-zinc-700 font-semibold">Cancel</button>
                <button type="submit" className="px-5 py-2 rounded-full bg-[#385596] text-white font-semibold">Save Template</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AccessPermissions;
