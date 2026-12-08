import React, { useEffect, useMemo, useState } from 'react';
import {
  Check, Copy, Eye, Layers, Plus, Save, Shield, Trash2, X
} from 'lucide-react';
import { useFirebase } from '../../hooks/useFirebase';
import { normalizeManagerPermissions } from '../../store/FirebaseContext';
import {
  ALL_MANAGER_WORKSPACE_TABS,
  DEFAULT_MANAGER_ACTION_PERMISSIONS,
  MANAGER_PERMISSION_ACTIONS,
  SIDEBAR_GROUPS,
  TAB_DISPLAY_NAMES,
  TABS,
} from '../../constants';
import {
  ManagerActionPermissions,
  ManagerPermissionAction,
  RoleTemplate,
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
    () =>
      globalUsers.filter(
        u =>
          u.username.trim().toLowerCase() !== 'admin' &&
          String(u.role || '').trim().toLowerCase() === 'manager'
      ),
    [globalUsers]
  );

  const [selectedManagerId, setSelectedManagerId] = useState<string>(() => managers[0]?.id || '');
  const [optimisticPerms, setOptimisticPerms] = useState<Record<string, ManagerActionPermissions>>({});
  const [savingManager, setSavingManager] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Template Modal
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<RoleTemplate | null>(null);
  const [tplName, setTplName] = useState('');
  const [tplDesc, setTplDesc] = useState('');

  useEffect(() => {
    if ((!selectedManagerId || !managers.some(m => m.id === selectedManagerId)) && managers[0]) {
      setSelectedManagerId(managers[0].id);
    }
  }, [managers, selectedManagerId]);

  const selectedManager = useMemo(
    () => managers.find(m => m.id === selectedManagerId) || managers[0] || null,
    [managers, selectedManagerId]
  );

  const effectivePerms: ManagerActionPermissions = useMemo(() => {
    if (!selectedManager) return DEFAULT_MANAGER_ACTION_PERMISSIONS;
    if (optimisticPerms[selectedManager.id]) return optimisticPerms[selectedManager.id];
    return getEffectiveManagerPermissions(selectedManager);
  }, [optimisticPerms, selectedManager, getEffectiveManagerPermissions]);

  const commitPermissionUpdate = async (rawNext: ManagerActionPermissions, customNotice?: string) => {
    if (!selectedManager) return;
    const normalized = normalizeManagerPermissions(rawNext, effectivePerms);
    const mgrId = selectedManager.id;
    const mgrName = selectedManager.username;
    setOptimisticPerms(prev => ({ ...prev, [mgrId]: normalized }));
    setSavingManager(true);
    try {
      await updateManagerPermissions(mgrId, normalized);
      setOptimisticPerms(prev => {
        const next = { ...prev };
        delete next[mgrId];
        return next;
      });
      setStatusMsg(customNotice || `Saved live permissions for "${mgrName}".`);
    } catch (err: any) {
      setOptimisticPerms(prev => {
        const next = { ...prev };
        delete next[mgrId];
        return next;
      });
      setStatusMsg(err?.message || 'Failed to update manager permissions.');
    } finally {
      setSavingManager(false);
    }
  };

  const handleSelectManager = (id: string) => {
    setSelectedManagerId(id);
    setStatusMsg(null);
  };

  const toggleAction = (action: ManagerPermissionAction) => {
    const nextEnabled = !effectivePerms.actions[action];
    const next: ManagerActionPermissions = {
      ...effectivePerms,
      actions: {
        ...effectivePerms.actions,
        [action]: nextEnabled,
      },
      ...(action === 'manage' && !nextEnabled
        ? {
            allowSettingsAccess: false,
            visibleTabs: effectivePerms.visibleTabs.filter(t => t !== TABS.GENERAL_SETTINGS),
          }
        : {}),
    };
    commitPermissionUpdate(next);
  };

  const toggleTab = (tab: string) => {
    const exists = effectivePerms.visibleTabs.includes(tab);
    const nextTabs = exists
      ? effectivePerms.visibleTabs.filter(t => t !== tab)
      : [...effectivePerms.visibleTabs, tab];
    const next: ManagerActionPermissions = {
      ...effectivePerms,
      visibleTabs: nextTabs,
      ...(tab === TABS.GENERAL_SETTINGS
        ? exists
          ? { allowSettingsAccess: false }
          : {
              allowSettingsAccess: true,
              actions: { ...effectivePerms.actions, manage: true },
              allowedSettingsSubViews:
                effectivePerms.allowedSettingsSubViews.length > 0
                  ? effectivePerms.allowedSettingsSubViews
                  : SETTINGS_SUBVIEWS.map(s => s.id),
            }
        : {}),
    };
    commitPermissionUpdate(next);
  };

  const toggleSettingsAccess = () => {
    const enabling = !effectivePerms.allowSettingsAccess;
    const next: ManagerActionPermissions = {
      ...effectivePerms,
      allowSettingsAccess: enabling,
      actions: {
        ...effectivePerms.actions,
        manage: enabling ? true : effectivePerms.actions.manage,
      },
      visibleTabs: enabling
        ? Array.from(new Set([...effectivePerms.visibleTabs, TABS.GENERAL_SETTINGS]))
        : effectivePerms.visibleTabs.filter(t => t !== TABS.GENERAL_SETTINGS),
      allowedSettingsSubViews: enabling
        ? (effectivePerms.allowedSettingsSubViews.length > 0
            ? effectivePerms.allowedSettingsSubViews
            : SETTINGS_SUBVIEWS.map(s => s.id))
        : [],
    };
    commitPermissionUpdate(
      next,
      enabling
        ? `Settings access Enabled for "${selectedManager?.username}".`
        : `Settings access Blocked immediately for "${selectedManager?.username}".`
    );
  };

  const toggleSettingsSubView = (subView: string) => {
    const current = effectivePerms.allowedSettingsSubViews || [];
    const exists = current.includes(subView);
    const nextSubViews = exists ? current.filter(s => s !== subView) : [...current, subView];
    commitPermissionUpdate({
      ...effectivePerms,
      allowSettingsAccess: nextSubViews.length > 0 && effectivePerms.actions.manage && effectivePerms.visibleTabs.includes(TABS.GENERAL_SETTINGS),
      allowedSettingsSubViews: nextSubViews,
    });
  };

  const applyTemplate = (tpl: RoleTemplate) => {
    commitPermissionUpdate(
      {
        ...tpl.permissions,
        actions: { ...tpl.permissions.actions },
        visibleTabs: [...tpl.permissions.visibleTabs],
        allowedSettingsSubViews: [...(tpl.permissions.allowedSettingsSubViews || [])],
        templateId: tpl.id,
      },
      `Applied template "${tpl.name}" live to "${selectedManager?.username}".`
    );
  };

  const handleSaveManagerPerms = async () => {
    await commitPermissionUpdate(effectivePerms);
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

  const isSettingsAllowed =
    effectivePerms.allowSettingsAccess &&
    effectivePerms.actions.manage &&
    effectivePerms.visibleTabs.includes(TABS.GENERAL_SETTINGS) &&
    (effectivePerms.allowedSettingsSubViews || []).length > 0;

  return (
    <div className="space-y-6 pb-20 animate-in fade-in duration-300">
      <div className="rounded-2xl bg-white dark:bg-[#141416] border border-[#EAE4DD] dark:border-zinc-800 p-5 sm:p-6 shadow-soft-card">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold font-serif text-[#1C1917] dark:text-white">Access & Permissions</h2>
            <p className="text-xs sm:text-sm text-[#6B645E] dark:text-zinc-400 mt-0.5">
              Define reusable Role Templates, enforce 8-action permissions, toggle sidebar tabs & Settings access (changes apply immediately), and preview each manager's live navigation.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => openSaveAsTemplateModal()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#EAE4DD] dark:border-zinc-700 bg-[#FAF6F2] dark:bg-zinc-900 text-xs font-semibold hover:bg-[#F2EDE7]"
            >
              <Plus size={14} /> Save Current as Template
            </button>
            <button
              onClick={handleSaveManagerPerms}
              disabled={!selectedManager || savingManager}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#385596] hover:bg-[#2E467D] text-white text-xs font-semibold disabled:opacity-50"
            >
              <Save size={14} /> {savingManager ? 'Syncing...' : 'Sync Permissions'}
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
          <span className="text-[11px] text-[#78716C]">Click "Apply" to enforce a template immediately onto the selected manager</span>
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
                  onClick={() =>
                    commitPermissionUpdate({
                      ...effectivePerms,
                      visibleTabs: [...ALL_MANAGER_WORKSPACE_TABS],
                      allowSettingsAccess: true,
                      actions: { ...effectivePerms.actions, manage: true },
                      allowedSettingsSubViews: SETTINGS_SUBVIEWS.map(s => s.id),
                    })
                  }
                  className="text-[#385596] dark:text-blue-400 font-semibold hover:underline"
                >
                  Enable All
                </button>
                <button
                  type="button"
                  onClick={() =>
                    commitPermissionUpdate({
                      ...effectivePerms,
                      visibleTabs: [TABS.DASHBOARD],
                      allowSettingsAccess: false,
                      allowedSettingsSubViews: [],
                    })
                  }
                  className="text-[#6B645E] font-semibold hover:underline"
                >
                  Minimal
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 text-xs">
              {ALL_MANAGER_WORKSPACE_TABS.map(tab => {
                const enabled =
                  tab === TABS.GENERAL_SETTINGS
                    ? isSettingsAllowed
                    : effectivePerms.visibleTabs.includes(tab);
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
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-[#1C1917] dark:text-white">Programme Settings Access</p>
                  <p className="text-[11px] text-[#6B645E] dark:text-zinc-400">
                    {isSettingsAllowed
                      ? 'Manager can open permitted Settings sub-sections.'
                      : 'Blocked — Settings is hidden and locked across sidebar, routes, URLs, and writes.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={toggleSettingsAccess}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold shrink-0 ${isSettingsAllowed ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'}`}
                >
                  {isSettingsAllowed ? 'Allowed' : 'Blocked'}
                </button>
              </div>
              {isSettingsAllowed && (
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
              {!effectivePerms.actions.view ? (
                <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
                  Workspace viewing is disabled ("View" capability is OFF). All workspace pages are hidden.
                </div>
              ) : (
                SIDEBAR_GROUPS.map(grp => {
                  const visible = grp.tabs.filter(tab => {
                    if (tab === TABS.GENERAL_SETTINGS && !isSettingsAllowed) return false;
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
                })
              )}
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
