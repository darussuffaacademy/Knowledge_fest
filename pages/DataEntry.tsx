import { AlertTriangle, Check, Edit3, Plus, Search, User as UserIcon, Users as UsersIcon, X, MapPin, UserPlus, Crown, UserCheck, ArrowRight, Save, Zap, RotateCcw } from 'lucide-react';
import React, { useMemo, useState, useEffect } from 'react';
import ReactDOM from 'react-dom';
import Card from '../components/Card';
import { ConfirmModal } from '../components/ConfirmModal';
import { useFirebase } from '../hooks/useFirebase';
import { Item, ItemType, Participant, User, UserRole } from '../types';

// --- Visual Helpers ---

const getCategoryTheme = (name: string) => {
    if (!name) return { text: 'text-zinc-500', bg: 'bg-zinc-50', border: 'border-zinc-200' };
    const hash = name.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const themes = [
        { text: 'text-indigo-600', bg: 'bg-indigo-50 dark:bg-indigo-900/20', border: 'border-indigo-100 dark:border-indigo-800' },
        { text: 'text-emerald-600', bg: 'bg-emerald-50 dark:bg-emerald-900/20', border: 'border-emerald-100 dark:border-emerald-800' },
        { text: 'text-amber-600', bg: 'bg-amber-50 dark:bg-amber-900/20', border: 'border-amber-100 dark:border-amber-800' },
        { text: 'text-rose-600', bg: 'bg-rose-50 dark:bg-rose-900/20', border: 'border-rose-100 dark:border-rose-800' },
    ];
    return themes[hash % themes.length];
};

const getTeamColor = (name: string) => {
    if (!name) return 'bg-zinc-500';
    const hash = name.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const colors = ['bg-indigo-500', 'bg-emerald-500', 'bg-amber-500', 'bg-rose-500', 'bg-purple-500', 'bg-sky-500', 'bg-teal-500', 'bg-orange-500'];
    return colors[hash % colors.length];
};

// --- Selection Modals ---

const EntitySelectorModal: React.FC<{
    isOpen: boolean;
    onClose: () => void;
    onSelect: (entity: any) => void;
    type: 'ITEM' | 'PARTICIPANT';
}> = ({ isOpen, onClose, onSelect, type }) => {
    const { state, currentUser } = useFirebase();
    const [search, setSearch] = useState('');

    if (!isOpen || !state) return null;

    const scopedTeamId = currentUser?.role === UserRole.TEAM_LEADER && currentUser?.teamId ? currentUser.teamId : null;

    const list = type === 'ITEM'
        ? (state.items || []).filter(i => i.name.toLowerCase().includes(search.toLowerCase()))
        : (state.participants || [])
            .filter(p => !scopedTeamId || p.teamId === scopedTeamId)
            .filter(p => p.name.toLowerCase().includes(search.toLowerCase()) || p.chestNumber.toLowerCase().includes(search.toLowerCase()));

    return ReactDOM.createPortal(
        <div className="fixed inset-0 z-[1100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200" onClick={onClose}>
            <div className="bg-white dark:bg-[#141416] w-full max-w-lg rounded-3xl shadow-2xl border border-[#EAE4DD] dark:border-zinc-800 flex flex-col max-h-[75vh] overflow-hidden" onClick={e => e.stopPropagation()}>
                <div className="px-6 py-5 border-b border-[#F2EDE7] dark:border-zinc-800 flex justify-between items-center bg-[#FAF6F2]/60 dark:bg-white/[0.02]">
                    <div>
                        <h3 className="text-xl font-bold font-serif tracking-tight text-amazio-primary dark:text-rose-500">Select {type === 'ITEM' ? 'Event' : 'Delegate'}</h3>
                        <p className="text-xs text-[#6B645E] dark:text-zinc-400 mt-0.5">Choose an entry to manage enrollment</p>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-stone-100 dark:hover:bg-white/5 rounded-full transition-colors text-stone-400"><X size={20} /></button>
                </div>
                <div className="p-6">
                    <div className="relative group mb-4">
                        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400 group-focus-within:text-[#385596]" size={16} />
                        <input
                            type="text"
                            placeholder="Quick search..."
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            className="w-full pl-10 pr-4 py-2.5 bg-[#FAF8F6] dark:bg-zinc-900 border border-[#E5DFD8] dark:border-zinc-800 rounded-full text-sm font-medium outline-none focus:bg-[#EEF4FF]/40 focus:border-[#385596] focus:ring-2 focus:ring-[#385596]/15 transition-all"
                            autoFocus
                        />
                    </div>
                    <div className="space-y-2 overflow-y-auto custom-scrollbar max-h-[42vh] pr-1">
                        {(list || []).map(entity => (
                            <button
                                key={entity.id}
                                onClick={() => {
                                    if (type === 'PARTICIPANT' && scopedTeamId && entity.teamId !== scopedTeamId) return;
                                    onSelect(entity);
                                    onClose();
                                }}
                                className="w-full flex items-center justify-between p-3.5 bg-white dark:bg-zinc-900 border border-[#EAE4DD] dark:border-zinc-800 rounded-2xl hover:border-[#385596]/40 hover:bg-[#EEF4FF]/30 dark:hover:bg-zinc-800/70 transition-all text-left group"
                            >
                                <div className="min-w-0 pr-4">
                                    <h5 className="text-sm font-bold text-[#1C1917] dark:text-zinc-100 truncate group-hover:text-[#385596] dark:group-hover:text-blue-400 transition-colors">{entity.name}</h5>
                                    <p className="text-xs text-[#6B645E] dark:text-zinc-400 mt-0.5">
                                        {type === 'ITEM'
                                            ? (state.categories || []).find(c => c.id === entity.categoryId)?.name
                                            : `#${entity.chestNumber} · ${(state.teams || []).find(t => t.id === entity.teamId)?.name} · ${(state.categories || []).find(c => c.id === entity.categoryId)?.name}`}
                                    </p>
                                </div>
                                <ArrowRight size={16} className="text-stone-300 group-hover:text-[#385596] transition-all shrink-0" />
                            </button>
                        ))}
                        {(!list || list.length === 0) && <div className="py-10 text-center text-xs text-stone-400">No matching results found</div>}
                    </div>
                </div>
            </div>
        </div>,
        document.body
    );
};

// --- Modals ---

const ItemManagementModal: React.FC<{
    isOpen: boolean;
    onClose: () => void;
    item: Item;
}> = ({ isOpen, onClose, item }) => {
    const { state, updateMultipleParticipants, currentUser } = useFirebase();
    const [search, setSearch] = useState('');
    const [localParticipants, setLocalParticipants] = useState<Participant[]>([]);
    const [isSaving, setIsSaving] = useState(false);

    const scopedTeamId = currentUser?.role === UserRole.TEAM_LEADER && currentUser?.teamId ? currentUser.teamId : null;

    useEffect(() => {
        if (isOpen && state) {
            setLocalParticipants([...state.participants]);
        }
    }, [isOpen, state]);

    const categorizedAvailable = useMemo<Record<string, Participant[]>>(() => {
        if (!state) return {};
        const isGeneralItem = (state.categories || []).find(c => c.id === item.categoryId)?.isGeneralCategory;

        const filtered = (localParticipants || [])
            .filter(p => !scopedTeamId || p.teamId === scopedTeamId)
            .filter(p => (isGeneralItem || p.categoryId === item.categoryId) && !(p.itemIds || []).includes(item.id))
            .filter(p => (p.name || '').toLowerCase().includes(search.toLowerCase()) || (p.chestNumber || '').toLowerCase().includes(search.toLowerCase()));

        const groups: Record<string, Participant[]> = {};
        filtered.forEach(p => {
            const catName = (state.categories || []).find(c => c.id === p.categoryId)?.name || 'Uncategorized';
            if (!groups[catName]) groups[catName] = [];
            groups[catName].push(p);
        });
        return groups;
    }, [localParticipants, item.id, item.categoryId, state, search, scopedTeamId]);

    if (!isOpen || !state) return null;

    const category = (state.categories || []).find(c => c.id === item.categoryId);
    const isGroup = item.type === ItemType.GROUP;
    const totalEnrolledForItem = (scopedTeamId ? (localParticipants || []).filter(p => p.teamId === scopedTeamId) : (localParticipants || []))
        .filter(p => (p.itemIds || []).includes(item.id)).length;

    const handleAssign = (participant: Participant, groupIndex?: number) => {
        if (scopedTeamId && participant.teamId !== scopedTeamId) return;
        setLocalParticipants(prev => (prev || []).map(p => {
            if (p.id !== participant.id) return p;
            const nextItemIds = Array.from(new Set([...(p.itemIds || []), item.id]));
            const nextItemGroups = { ...(p.itemGroups || {}) };
            if (isGroup && groupIndex !== undefined) nextItemGroups[item.id] = groupIndex;
            else delete nextItemGroups[item.id];

            const updated: Participant = { ...p, itemIds: nextItemIds, itemGroups: nextItemGroups };
            if (isGroup && groupIndex !== undefined) {
                const existingInGroup = (prev || []).filter(other =>
                    other.teamId === p.teamId &&
                    (other.itemIds || []).includes(item.id) &&
                    (other.itemGroups?.[item.id] || 1) === groupIndex
                );
                if (!existingInGroup.some(m => (m.groupLeaderItemIds || []).includes(item.id))) {
                    updated.groupLeaderItemIds = Array.from(new Set([...(p.groupLeaderItemIds || []), item.id]));
                }
            }
            return updated;
        }));
    };

    const handleUnassign = (participant: Participant) => {
        if (scopedTeamId && participant.teamId !== scopedTeamId) return;
        setLocalParticipants(prev => (prev || []).map(p => {
            if (p.id !== participant.id) return p;
            const nextItemIds = (p.itemIds || []).filter(id => id !== item.id);
            const nextItemGroups = { ...(p.itemGroups || {}) };
            delete nextItemGroups[item.id];
            const nextLeaders = (p.groupLeaderItemIds || []).filter(id => id !== item.id);
            const nextChestNumbers = { ...(p.groupChestNumbers || {}) };
            delete nextChestNumbers[item.id];
            return { ...p, itemIds: nextItemIds, itemGroups: nextItemGroups, groupLeaderItemIds: nextLeaders, groupChestNumbers: nextChestNumbers };
        }));
    };

    const handleSetLeader = (participant: Participant, groupIndex: number) => {
        if (!isGroup) return;
        if (scopedTeamId && participant.teamId !== scopedTeamId) return;
        setLocalParticipants(prev => {
            const membersInGroup = (prev || []).filter(p => p.teamId === participant.teamId && (p.itemIds || []).includes(item.id) && (p.itemGroups?.[item.id] || 1) === groupIndex);
            return (prev || []).map(p => {
                if (!membersInGroup.some(m => m.id === p.id)) return p;
                const isNewLeader = p.id === participant.id;
                const currentLeaders = p.groupLeaderItemIds || [];
                const nextLeaders = isNewLeader ? Array.from(new Set([...currentLeaders, item.id])) : currentLeaders.filter(id => id !== item.id);
                const nextGroupChests = { ...(p.groupChestNumbers || {}) };
                if (!isNewLeader) delete nextGroupChests[item.id];
                return { ...p, groupLeaderItemIds: nextLeaders, groupChestNumbers: nextGroupChests };
            });
        });
    };

    const handleClearAllItem = () => {
        if (totalEnrolledForItem === 0) return;
        setLocalParticipants(prev => (prev || []).map(p => {
            if (scopedTeamId && p.teamId !== scopedTeamId) return p;
            if (!(p.itemIds || []).includes(item.id)) return p;
            const nextItemIds = (p.itemIds || []).filter(id => id !== item.id);
            const nextItemGroups = { ...(p.itemGroups || {}) };
            delete nextItemGroups[item.id];
            const nextLeaders = (p.groupLeaderItemIds || []).filter(id => id !== item.id);
            const nextChestNumbers = { ...(p.groupChestNumbers || {}) };
            delete nextChestNumbers[item.id];
            return { ...p, itemIds: nextItemIds, itemGroups: nextItemGroups, groupLeaderItemIds: nextLeaders, groupChestNumbers: nextChestNumbers };
        }));
    };

    const handleSaveAll = async () => {
        setIsSaving(true);
        try {
            const changed = (localParticipants || []).filter(p => {
                if (scopedTeamId && p.teamId !== scopedTeamId) return false;
                const orig = (state.participants || []).find(o => o.id === p.id);
                return JSON.stringify(orig) !== JSON.stringify(p);
            });
            if (changed.length > 0) await updateMultipleParticipants(changed);
            onClose();
        } catch {
            alert('Failed to save changes.');
        } finally {
            setIsSaving(false);
        }
    };

    return ReactDOM.createPortal(
        <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/60 backdrop-blur-sm p-3 sm:p-4 animate-in fade-in duration-200" onClick={onClose}>
            <div className="bg-white dark:bg-[#141416] w-full max-w-4xl rounded-3xl shadow-2xl border border-[#EAE4DD] dark:border-zinc-800 flex flex-col max-h-[90vh] overflow-hidden" onClick={e => e.stopPropagation()}>
                <div className="px-6 py-5 border-b border-[#F2EDE7] dark:border-zinc-800 flex justify-between items-center gap-3 bg-[#FAF6F2]/60 dark:bg-white/[0.02]">
                    <div className="flex items-center gap-4 min-w-0">
                        <div className="w-12 h-12 bg-[#385596] text-white rounded-2xl flex items-center justify-center shadow-sm shrink-0">
                            <Zap size={20} fill="currentColor" />
                        </div>
                        <div className="min-w-0">
                            <h3 className="text-xl sm:text-2xl font-bold font-serif tracking-tight leading-tight text-amazio-primary dark:text-rose-500 truncate">{item.name}</h3>
                            <div className="flex items-center flex-wrap gap-2 mt-1">
                                <p className="text-xs font-medium text-[#6B645E] dark:text-zinc-400">{category?.name} · {item.type} · {item.performanceType}</p>
                                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold">
                                    {scopedTeamId ? 'Unit Total: ' : 'Total Enrolled: '}{totalEnrolledForItem}
                                </span>
                                {totalEnrolledForItem > 0 && (
                                    <button
                                        type="button"
                                        onClick={handleClearAllItem}
                                        title={scopedTeamId ? 'Remove all enrolled delegates for your unit from this event' : 'Remove all enrolled participants from this event'}
                                        className="px-2.5 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-[11px] font-semibold border border-rose-200/80 dark:border-rose-900/50 transition-colors flex items-center gap-1"
                                    >
                                        <RotateCcw size={11} /> Reset to 0
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-stone-100 dark:hover:bg-white/5 rounded-full transition-colors text-stone-400 shrink-0"><X size={20} /></button>
                </div>

                <div className="flex-grow overflow-y-auto custom-scrollbar p-8">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                        {/* Left Column: Current Unit Status */}
                        <div className="space-y-6">
                            <h4 className="text-xs font-black uppercase tracking-widest text-zinc-400 flex items-center gap-2"><UsersIcon size={14} /> Unit Status</h4>
                            <div className="space-y-4">
                                {(state.teams || []).filter(t => !scopedTeamId || t.id === scopedTeamId).map(team => {
                                    const teamMembers = localParticipants.filter(p => p.teamId === team.id && (p.itemIds || []).includes(item.id));
                                    return (
                                        <div key={team.id} className="p-5 rounded-3xl bg-zinc-50 dark:bg-white/[0.02] border border-zinc-100 dark:border-zinc-800">
                                            <div className="flex items-center gap-3 mb-4">
                                                <div className={`w-2 h-4 rounded-full ${getTeamColor(team.name)}`}></div>
                                                <span className="text-xs font-black uppercase tracking-tight text-zinc-700 dark:text-zinc-300">{team.name}</span>
                                                <span className={`text-[9px] font-bold ml-auto ${teamMembers.length >= item.maxParticipants ? 'text-rose-500' : 'text-zinc-400'}`}>
                                                    {teamMembers.length} / {isGroup ? (item.maxGroupsPerTeam || 1) * item.maxParticipants : item.maxParticipants} Registered
                                                </span>
                                            </div>
                                            {isGroup ? (
                                                <div className="grid grid-cols-1 gap-2">
                                                    {Array.from({ length: item.maxGroupsPerTeam || 1 }).map((_, idx) => {
                                                        const gNum = idx + 1;
                                                        const gMembers = teamMembers.filter(m => (m.itemGroups?.[item.id] || 1) === gNum);
                                                        return (
                                                            <div key={idx} className="p-3 rounded-2xl bg-white/40 dark:bg-black/20 border border-zinc-100 dark:border-zinc-800">
                                                                <div className="flex justify-between items-center mb-2 px-1">
                                                                    <span className="text-[9px] font-black uppercase text-zinc-400 tracking-widest">Group Slot {gNum}</span>
                                                                    <span className="text-[8px] font-bold text-zinc-400">{gMembers.length} / {item.maxParticipants} Members</span>
                                                                </div>
                                                                <div className="space-y-1.5">
                                                                    {gMembers.map(m => {
                                                                        const isLeader = m.groupLeaderItemIds?.includes(item.id);
                                                                        return (
                                                                            <div key={m.id} className={`flex items-center justify-between p-2.5 bg-white dark:bg-zinc-900 border transition-all rounded-xl shadow-sm ${isLeader ? 'border-amber-400 ring-2 ring-amber-400/5' : 'border-zinc-200 dark:border-zinc-700'}`}>
                                                                                <div className="flex items-center gap-3 min-w-0">
                                                                                    <span className="text-[10px] font-black font-mono text-indigo-500">#{m.chestNumber}</span>
                                                                                    <span className="text-xs font-bold truncate dark:text-zinc-200">{m.name}</span>
                                                                                </div>
                                                                                <div className="flex items-center gap-1">
                                                                                    <button onClick={() => handleSetLeader(m, gNum)} className={`p-1.5 rounded-lg transition-all ${isLeader ? 'text-amber-500 bg-amber-50' : 'text-zinc-300 hover:text-amber-400 hover:bg-amber-50/50'}`}><Crown size={14} fill={isLeader ? 'currentColor' : 'none'} /></button>
                                                                                    <button onClick={() => handleUnassign(m)} className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg transition-colors"><RotateCcw size={14} /></button>
                                                                                </div>
                                                                            </div>
                                                                        );
                                                                    })}
                                                                    {gMembers.length === 0 && (
                                                                        <div className="p-3 border-2 border-dashed border-zinc-200 dark:border-zinc-800 rounded-xl text-center">
                                                                            <span className="text-[10px] font-black uppercase text-zinc-400 tracking-widest">Available</span>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            ) : (
                                                <div className="space-y-1.5">
                                                    {teamMembers.map(m => (
                                                        <div key={m.id} className="flex items-center justify-between p-2.5 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-xl shadow-sm">
                                                            <div className="flex items-center gap-3 min-w-0">
                                                                <span className="text-[10px] font-black font-mono text-indigo-500">#{m.chestNumber}</span>
                                                                <span className="text-xs font-bold truncate dark:text-zinc-200">{m.name}</span>
                                                            </div>
                                                            <button onClick={() => handleUnassign(m)} className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg transition-colors"><RotateCcw size={14} /></button>
                                                        </div>
                                                    ))}
                                                    {teamMembers.length === 0 && (
                                                        <div className="p-6 border-2 border-dashed border-zinc-200 dark:border-zinc-800 rounded-2xl text-center">
                                                            <span className="text-[10px] font-black uppercase text-zinc-400 tracking-widest">No Participants Enrolled</span>
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Right Column: Available Pool */}
                        <div className="space-y-6">
                            <h4 className="text-xs font-black uppercase tracking-widest text-zinc-400 flex items-center gap-2"><UserPlus size={14} /> Available Delegates</h4>
                            <div className="relative group">
                                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400" size={16} />
                                <input
                                    type="text"
                                    placeholder="Search by name or ID..."
                                    value={search}
                                    onChange={e => setSearch(e.target.value)}
                                    className="w-full pl-11 pr-4 py-3 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-2xl text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all"
                                />
                            </div>
                            <div className="space-y-6 max-h-[500px] overflow-y-auto custom-scrollbar pr-2">
                                {Object.entries(categorizedAvailable as Record<string, Participant[]>).map(([catName, pList]) => (
                                    <div key={catName} className="space-y-2">
                                        <div className="flex items-center gap-2 px-2">
                                            <div className="h-px bg-zinc-100 dark:bg-zinc-800 flex-grow"></div>
                                            <span className="text-[9px] font-black uppercase tracking-[0.3em] text-zinc-400 shrink-0">{catName}</span>
                                            <div className="h-px bg-zinc-100 dark:bg-zinc-800 flex-grow"></div>
                                        </div>
                                        <div className="space-y-2">
                                            {pList.map(p => {
                                                const team = state.teams.find(t => t.id === p.teamId);
                                                const teamMembersCount = localParticipants.filter(m => m.teamId === p.teamId && m.itemIds.includes(item.id));
                                                const maxForTeam = isGroup ? (item.maxGroupsPerTeam || 1) * item.maxParticipants : item.maxParticipants;
                                                const isLimitReached = teamMembersCount.length >= maxForTeam;

                                                return (
                                                    <div key={p.id} className="flex items-center justify-between p-4 bg-white dark:bg-zinc-900 border border-zinc-100 dark:border-zinc-800 rounded-2xl group hover:border-indigo-500/30 transition-all">
                                                        <div className="min-w-0 pr-4">
                                                            <div className="flex items-center gap-2">
                                                                <span className="text-[10px] font-black font-mono text-zinc-400">#{p.chestNumber}</span>
                                                                <h5 className="text-sm font-black uppercase tracking-tight dark:text-white truncate">{p.name}</h5>
                                                            </div>
                                                            <p className="text-[9px] font-bold text-zinc-400 uppercase tracking-widest mt-1">{team?.name}</p>
                                                        </div>
                                                        <div className="flex gap-1">
                                                            {isLimitReached ? (
                                                                <span className="text-[8px] font-black uppercase text-rose-500 bg-rose-50 dark:bg-rose-900/20 px-2 py-1 rounded">Limit Reached</span>
                                                            ) : isGroup ? (
                                                                Array.from({ length: item.maxGroupsPerTeam || 1 }).map((_, idx) => {
                                                                    const gNum = idx + 1;
                                                                    const gCount = teamMembersCount.filter(m => (m.itemGroups?.[item.id] || 1) === gNum).length;
                                                                    if (gCount >= item.maxParticipants) return null;
                                                                    return (
                                                                        <button key={idx} onClick={() => handleAssign(p, gNum)} className="px-2 py-1 bg-indigo-600 text-white rounded text-[8px] font-black uppercase hover:bg-indigo-700 transition-all">Add G{gNum}</button>
                                                                    );
                                                                })
                                                            ) : (
                                                                <button onClick={() => handleAssign(p)} className="px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-[9px] font-black uppercase hover:bg-emerald-700 transition-all">Enroll</button>
                                                            )}
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                ))}
                                {Object.keys(categorizedAvailable).length === 0 && (
                                    <div className="py-12 text-center opacity-30 italic text-xs uppercase font-bold tracking-widest border-2 border-dashed border-zinc-200 dark:border-zinc-800 rounded-[2.5rem]">
                                        No available delegates {scopedTeamId ? 'in your unit' : ''}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                <div className="px-6 py-4 border-t border-[#F2EDE7] dark:border-zinc-800 bg-[#FAF6F2]/60 dark:bg-white/[0.02] flex justify-end gap-3">
                    <button onClick={onClose} className="px-5 py-2.5 rounded-full text-xs font-semibold text-[#6B645E] hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20 transition-all">Discard</button>
                    <button onClick={handleSaveAll} disabled={isSaving} className="px-7 py-2.5 bg-[#385596] hover:bg-[#2E467D] text-white rounded-full text-xs font-semibold shadow-sm active:scale-95 transition-all flex items-center gap-2 disabled:opacity-60">
                        {isSaving ? <span className="animate-pulse">Saving...</span> : <><Save size={14} /> Confirm &amp; Save</>}
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
};

const ParticipantManagementModal: React.FC<{
    isOpen: boolean;
    onClose: () => void;
    participant: Participant;
}> = ({ isOpen, onClose, participant }) => {
    const { state, updateParticipant, currentUser } = useFirebase();
    const scopedTeamId = currentUser?.role === UserRole.TEAM_LEADER && currentUser?.teamId ? currentUser.teamId : null;
    const [search, setSearch] = useState('');
    const [localParticipant, setLocalParticipant] = useState<Participant | null>(null);
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        if (isOpen && participant) {
            setLocalParticipant({ ...participant });
        }
    }, [isOpen, participant]);

    const groupedItems = useMemo<Record<string, Item[]>>(() => {
        if (!state || !localParticipant) return {};
        const generalCategoryIds = new Set((state.categories || []).filter(c => c.isGeneralCategory).map(c => c.id));
        const available = (state.items || [])
            .filter(i => i.categoryId === localParticipant.categoryId || generalCategoryIds.has(i.categoryId))
            .filter(i => (i.name || '').toLowerCase().includes(search.toLowerCase()));

        const groups: Record<string, Item[]> = {};
        available.forEach(item => {
            const catName = (state.categories || []).find(c => c.id === item.categoryId)?.name || 'Uncategorized';
            if (!groups[catName]) groups[catName] = [];
            groups[catName].push(item);
        });
        return groups;
    }, [state, localParticipant, search]);

    if (!isOpen || !state || !localParticipant) return null;
    if (scopedTeamId && participant.teamId !== scopedTeamId) return null;

    const team = (state.teams || []).find(t => t.id === localParticipant.teamId);
    const category = (state.categories || []).find(c => c.id === localParticipant.categoryId);
    const theme = getCategoryTheme(category?.name || '');
    const enrolledCount = (localParticipant.itemIds || []).length;

    const toggleItem = (item: Item) => {
        const isAssigned = (localParticipant.itemIds || []).includes(item.id);
        if (isAssigned) {
            const nextIds = (localParticipant.itemIds || []).filter(id => id !== item.id);
            const nextGroups = { ...(localParticipant.itemGroups || {}) };
            delete nextGroups[item.id];
            const nextLeaders = (localParticipant.groupLeaderItemIds || []).filter(id => id !== item.id);
            const nextChests = { ...(localParticipant.groupChestNumbers || {}) };
            delete nextChests[item.id];
            setLocalParticipant({ ...localParticipant, itemIds: nextIds, itemGroups: nextGroups, groupLeaderItemIds: nextLeaders, groupChestNumbers: nextChests });
        } else {
            const teamMembers = (state.participants || []).filter(p => p.teamId === localParticipant.teamId && (p.itemIds || []).includes(item.id));
            const isGroup = item.type === ItemType.GROUP;
            const maxForTeam = isGroup ? (item.maxGroupsPerTeam || 1) * item.maxParticipants : item.maxParticipants;

            if (teamMembers.length >= maxForTeam) {
                alert(`The unit "${team?.name}" has already occupied all available spots for "${item.name}".`);
                return;
            }

            const nextIds = [...(localParticipant.itemIds || []), item.id];
            const nextGroups = { ...(localParticipant.itemGroups || {}) };
            const nextLeaders = [...(localParticipant.groupLeaderItemIds || [])];

            if (isGroup) {
                let assignedGroup = -1;
                for (let g = 1; g <= (item.maxGroupsPerTeam || 1); g++) {
                    const gCount = teamMembers.filter(m => (m.itemGroups?.[item.id] || 1) === g).length;
                    if (gCount < item.maxParticipants) { assignedGroup = g; break; }
                }
                if (assignedGroup !== -1) {
                    nextGroups[item.id] = assignedGroup;
                    if (teamMembers.filter(m => (m.itemGroups?.[item.id] || 1) === assignedGroup).length === 0) {
                        nextLeaders.push(item.id);
                    }
                }
            } else {
                delete nextGroups[item.id];
            }
            setLocalParticipant({ ...localParticipant, itemIds: nextIds, itemGroups: nextGroups, groupLeaderItemIds: nextLeaders });
        }
    };

    const handleClearAllParticipant = () => {
        if (!localParticipant || (localParticipant.itemIds || []).length === 0) return;
        setLocalParticipant({
            ...localParticipant,
            itemIds: [],
            itemGroups: {},
            groupLeaderItemIds: [],
            groupChestNumbers: {}
        });
    };

    const handleSave = async () => {
        setIsSaving(true);
        try {
            await updateParticipant(localParticipant);
            onClose();
        } catch {
            alert('Failed to save enrollment.');
        } finally {
            setIsSaving(false);
        }
    };

    return ReactDOM.createPortal(
        <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/60 backdrop-blur-sm p-3 sm:p-4 animate-in fade-in duration-200" onClick={onClose}>
            <div className="bg-white dark:bg-[#141416] w-full max-w-2xl rounded-3xl shadow-2xl border border-[#EAE4DD] dark:border-zinc-800 flex flex-col max-h-[88vh] overflow-hidden" onClick={e => e.stopPropagation()}>
                <div className="px-6 py-5 border-b border-[#F2EDE7] dark:border-zinc-800 flex justify-between items-center gap-3 bg-[#FAF6F2]/60 dark:bg-white/[0.02]">
                    <div className="flex items-center gap-3.5 min-w-0">
                        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center font-bold text-white text-lg shadow-sm shrink-0 ${getTeamColor(team?.name || '')}`}>
                            {localParticipant.name.charAt(0)}
                        </div>
                        <div className="min-w-0">
                            <h3 className="text-lg sm:text-xl font-bold font-serif tracking-tight leading-tight text-amazio-primary dark:text-rose-500 truncate">{localParticipant.name}</h3>
                            <div className="flex items-center flex-wrap gap-2 mt-1">
                                <span className="text-xs font-medium text-[#6B645E] dark:text-zinc-400">#{localParticipant.chestNumber} · {team?.name}</span>
                                <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${theme.border} ${theme.bg} ${theme.text}`}>{category?.name}</span>
                                <span className="px-2.5 py-0.5 rounded-full bg-[#EEF4FF] dark:bg-[#385596]/25 text-[#385596] dark:text-blue-300 text-[11px] font-semibold">
                                    Enrolled: {enrolledCount}
                                </span>
                                {enrolledCount > 0 && (
                                    <button
                                        type="button"
                                        onClick={handleClearAllParticipant}
                                        title="Remove all enrolled programs for this participant"
                                        className="px-2.5 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-[11px] font-semibold border border-rose-200/80 dark:border-rose-900/50 transition-colors flex items-center gap-1"
                                    >
                                        <RotateCcw size={11} /> Reset to 0
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-stone-100 dark:hover:bg-white/5 rounded-full transition-colors text-stone-400 shrink-0"><X size={20} /></button>
                </div>

                <div className="p-8 space-y-6 flex-grow overflow-y-auto custom-scrollbar">
                    <div className="relative group">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400" size={16} />
                        <input
                            type="text"
                            placeholder="Search events..."
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            className="w-full pl-11 pr-4 py-3.5 bg-zinc-50 dark:bg-black/20 border border-zinc-200 dark:border-zinc-800 rounded-2xl text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all"
                        />
                    </div>
                    <div className="space-y-8">
                        {Object.entries(groupedItems as Record<string, Item[]>).map(([catName, catItems]) => (
                            <div key={catName} className="space-y-3">
                                <div className="flex items-center gap-2 px-2">
                                    <div className="h-px bg-zinc-100 dark:bg-zinc-800 flex-grow"></div>
                                    <span className="text-[9px] font-black uppercase tracking-[0.3em] text-zinc-400 shrink-0">{catName}</span>
                                    <div className="h-px bg-zinc-100 dark:bg-zinc-800 flex-grow"></div>
                                </div>
                                <div className="grid grid-cols-1 gap-3">
                                    {catItems.map(item => {
                                        const isSelected = localParticipant.itemIds.includes(item.id);
                                        const teamMembers = state.participants.filter(p => p.teamId === localParticipant.teamId && p.itemIds.includes(item.id));
                                        const maxAllowed = item.type === ItemType.GROUP ? (item.maxGroupsPerTeam || 1) * item.maxParticipants : item.maxParticipants;
                                        const isFullForUnit = !isSelected && teamMembers.length >= maxAllowed;

                                        return (
                                            <div key={item.id} onClick={() => toggleItem(item)} className={`flex items-center justify-between p-4 rounded-2xl border-2 transition-all cursor-pointer ${isSelected ? 'bg-indigo-50 dark:bg-indigo-900/20 border-indigo-500 shadow-md' : isFullForUnit ? 'bg-zinc-50 dark:bg-zinc-900/50 border-zinc-200 dark:border-zinc-800' : 'bg-white dark:bg-zinc-900 border-zinc-100 dark:border-zinc-800 hover:border-zinc-200'}`}>
                                                <div className="min-w-0 pr-4">
                                                    <div className="flex items-center gap-2">
                                                        <div className={`font-black text-sm uppercase tracking-tight ${isSelected ? 'text-indigo-600 dark:text-indigo-400' : 'text-zinc-900 dark:text-zinc-100'}`}>{item.name}</div>
                                                        {isFullForUnit && <span className="bg-rose-100 dark:bg-rose-950 text-rose-600 dark:text-rose-400 text-[7px] font-black uppercase px-1.5 py-0.5 rounded border border-rose-200 dark:border-rose-900 flex items-center gap-1"><AlertTriangle size={8} /> Unit Limit</span>}
                                                    </div>
                                                    <div className="flex items-center gap-3 mt-1.5">
                                                        <div className="flex gap-1">
                                                            <span className="text-[8px] font-black uppercase text-zinc-400 bg-zinc-100 dark:bg-black/40 px-1.5 py-0.5 rounded">{item.type}</span>
                                                            <span className="text-[8px] font-black uppercase text-zinc-400 bg-zinc-100 dark:bg-black/40 px-1.5 py-0.5 rounded">{item.performanceType}</span>
                                                        </div>
                                                        <span className={`text-[8px] font-black uppercase tracking-widest ${isFullForUnit ? 'text-rose-500' : 'text-zinc-400'}`}>
                                                            {teamMembers.length} / {maxAllowed} Enrolled
                                                        </span>
                                                    </div>
                                                </div>
                                                <div className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all ${isSelected ? 'bg-indigo-600 border-indigo-600 text-white shadow-lg' : isFullForUnit ? 'border-zinc-300 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-800' : 'border-zinc-200 dark:border-zinc-700'}`}>
                                                    {isSelected && <Check size={16} strokeWidth={4} />}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        ))}
                        {Object.keys(groupedItems).length === 0 && (
                            <div className="py-20 text-center opacity-30 italic text-xs uppercase font-bold tracking-[0.2em] border-2 border-dashed border-zinc-200 dark:border-zinc-800 rounded-[2rem]">No matching events found</div>
                        )}
                    </div>
                </div>

                <div className="px-6 py-4 border-t border-[#F2EDE7] dark:border-zinc-800 bg-[#FAF6F2]/60 dark:bg-white/[0.02] flex justify-end gap-3">
                    <button onClick={onClose} className="px-5 py-2.5 rounded-full text-xs font-semibold text-[#6B645E] hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20 transition-all">Discard</button>
                    <button onClick={handleSave} disabled={isSaving} className="px-7 py-2.5 bg-[#385596] hover:bg-[#2E467D] text-white rounded-full text-xs font-semibold shadow-sm active:scale-95 transition-all flex items-center gap-2 disabled:opacity-60">
                        {isSaving ? <span className="animate-pulse">Saving...</span> : <><Save size={14} /> Confirm &amp; Save</>}
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
};

// --- Views ---

export const ItemEntryView: React.FC<{ onTriggerSelection: () => void }> = ({ onTriggerSelection }) => {
    const { state, globalSearchTerm, globalFilters, updateMultipleParticipants, currentUser } = useFirebase();
    const scopedTeamId = currentUser?.role === UserRole.TEAM_LEADER && currentUser?.teamId ? currentUser.teamId : null;

    const [selectedItem, setSelectedItem] = useState<Item | null>(null);
    const [itemToClear, setItemToClear] = useState<Item | null>(null);
    const [isClearing, setIsClearing] = useState(false);

    const filteredItems = useMemo(() => {
        if (!state) return [];
        return (state.items || []).filter(item => {
            const matchesSearch = (item.name || '').toLowerCase().includes(globalSearchTerm.toLowerCase());
            const matchesCategory = (globalFilters?.categoryId || []).length > 0 ? (globalFilters?.categoryId || []).includes(item.categoryId) : true;
            const matchesPerformance = (globalFilters?.performanceType || []).length > 0 ? (globalFilters?.performanceType || []).includes(item.performanceType) : true;
            const matchesItemType = (globalFilters?.itemType || []).length > 0 ? (globalFilters?.itemType || []).includes(item.type) : true;
            return matchesSearch && matchesCategory && matchesPerformance && matchesItemType;
        }).sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    }, [state, globalSearchTerm, globalFilters]);

    const handleClearItemParticipants = async () => {
        if (!itemToClear || !state) return;
        setIsClearing(true);
        try {
            const affected = (state.participants || []).filter(p =>
                (!scopedTeamId || p.teamId === scopedTeamId) && (p.itemIds || []).includes(itemToClear.id)
            );
            if (affected.length > 0) {
                const updated = affected.map(p => {
                    const nextItemIds = (p.itemIds || []).filter(id => id !== itemToClear.id);
                    const nextItemGroups = { ...(p.itemGroups || {}) };
                    delete nextItemGroups[itemToClear.id];
                    const nextLeaders = (p.groupLeaderItemIds || []).filter(id => id !== itemToClear.id);
                    const nextChestNumbers = { ...(p.groupChestNumbers || {}) };
                    delete nextChestNumbers[itemToClear.id];
                    return { ...p, itemIds: nextItemIds, itemGroups: nextItemGroups, groupLeaderItemIds: nextLeaders, groupChestNumbers: nextChestNumbers };
                });
                await updateMultipleParticipants(updated);
            }
            setItemToClear(null);
        } catch (err) {
            console.error(err);
            alert('Failed to clear event enrollments.');
        } finally {
            setIsClearing(false);
        }
    };

    if (!state) return null;

    return (
        <Card
            title="Enrollment by Events"
            action={
                <button
                    onClick={onTriggerSelection}
                    className="flex items-center gap-1.5 px-4 py-2 bg-[#385596] hover:bg-[#2E467D] text-white rounded-full text-xs font-semibold shadow-xs transition-all active:scale-95"
                >
                    <Plus size={14} strokeWidth={2.5} /> Add Assignment
                </button>
            }
        >
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {(filteredItems || []).map(item => {
                    const category = (state.categories || []).find(c => c.id === item.categoryId);
                    const theme = getCategoryTheme(category?.name || '');
                    const enrolledCount = (scopedTeamId ? (state.participants || []).filter(p => p.teamId === scopedTeamId) : (state.participants || []))
                        .filter(p => (p.itemIds || []).includes(item.id)).length;
                    const unitMaxSlots = item.type === ItemType.GROUP ? (item.maxGroupsPerTeam || 1) * item.maxParticipants : item.maxParticipants;
                    const maxSlots = scopedTeamId ? unitMaxSlots : (state.teams || []).length * unitMaxSlots;
                    const slotPercent = maxSlots > 0 ? Math.min(100, Math.round((enrolledCount / maxSlots) * 100)) : 0;

                    return (
                        <div
                            key={item.id}
                            onClick={() => setSelectedItem(item)}
                            className="group relative flex flex-col justify-between p-5 rounded-2xl border border-[#EAE4DD] dark:border-zinc-800 bg-white dark:bg-[#141416] shadow-soft-card hover:shadow-[0_12px_30px_-10px_rgba(24,20,18,0.12)] dark:hover:shadow-[0_14px_34px_-10px_rgba(0,0,0,0.55)] hover:border-[#C7D8F5] dark:hover:border-blue-800/60 transition-all duration-200 cursor-pointer text-[#1C1917] dark:text-zinc-100"
                        >
                            <div>
                                <div className="flex justify-between items-center gap-2 mb-3.5">
                                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border truncate max-w-[75%] ${theme.border} ${theme.bg} ${theme.text}`}>
                                        {category?.name}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={(e) => { e.stopPropagation(); setSelectedItem(item); }}
                                        title="Manage Event Enrollment"
                                        className="w-8 h-8 rounded-full flex items-center justify-center transition-colors bg-[#FAF6F2] dark:bg-zinc-800 text-[#6B645E] dark:text-zinc-400 group-hover:bg-[#EEF4FF] group-hover:text-[#385596] dark:group-hover:bg-[#385596]/30 dark:group-hover:text-blue-300 shrink-0"
                                    >
                                        <Edit3 size={16} />
                                    </button>
                                </div>

                                <h4 className="font-bold text-[#1C1917] dark:text-zinc-100 text-base sm:text-[17px] tracking-tight leading-snug mb-2.5 line-clamp-1 group-hover:text-[#385596] dark:group-hover:text-blue-400 transition-colors">
                                    {item.name}
                                </h4>

                                <div className="flex items-center flex-wrap gap-1.5 mb-4">
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FAF6F2] dark:bg-zinc-800/80 border border-[#EAE4DD] dark:border-zinc-700/60 text-[11px] font-medium text-[#57534E] dark:text-zinc-300">
                                        {item.type === ItemType.GROUP ? <UsersIcon size={11} /> : <UserIcon size={11} />}
                                        {item.type}
                                    </span>
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FAF6F2] dark:bg-zinc-800/80 border border-[#EAE4DD] dark:border-zinc-700/60 text-[11px] font-medium text-[#57534E] dark:text-zinc-300">
                                        <MapPin size={11} />
                                        {item.performanceType}
                                    </span>
                                </div>
                            </div>

                            <div>
                                <div className="h-1.5 w-full rounded-full bg-[#F2EDE7] dark:bg-zinc-800 overflow-hidden mb-3">
                                    <div
                                        className={`h-full rounded-full transition-all duration-300 ${slotPercent >= 100 ? 'bg-[#385596]' : enrolledCount > 0 ? 'bg-emerald-500' : 'bg-transparent'}`}
                                        style={{ width: `${slotPercent}%` }}
                                    />
                                </div>

                                <div className="pt-2.5 border-t border-[#F2EDE7] dark:border-zinc-800/80 flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 min-w-0">
                                        <div className={`w-2 h-2 rounded-full shrink-0 ${enrolledCount > 0 ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]' : 'bg-stone-300 dark:bg-zinc-700'}`}></div>
                                        <span className="text-xs font-semibold text-[#44403C] dark:text-zinc-300 tabular-nums truncate">
                                            {enrolledCount} / {maxSlots} {scopedTeamId ? 'Unit' : 'Slots'}
                                        </span>
                                    </div>
                                    {enrolledCount > 0 ? (
                                        <button
                                            type="button"
                                            onClick={(e) => { e.stopPropagation(); setItemToClear(item); }}
                                            className="text-[11px] font-semibold text-rose-600 hover:text-rose-700 dark:text-rose-400 flex items-center gap-1 transition-colors px-2.5 py-1 rounded-full hover:bg-rose-50 dark:hover:bg-rose-950/30 shrink-0"
                                            title={scopedTeamId ? 'Remove enrolled participants from your unit (Reset to 0)' : 'Remove all enrolled participants (Reset to 0)'}
                                        >
                                            <RotateCcw size={12} /> Reset to 0
                                        </button>
                                    ) : (
                                        <span className="text-[11px] font-semibold text-[#385596] dark:text-blue-400 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 shrink-0">
                                            Enroll <ArrowRight size={12} />
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>

            {filteredItems.length === 0 && (
                <div className="py-14 text-center border-2 border-dashed border-[#EAE4DD] dark:border-zinc-800 rounded-2xl">
                    <p className="text-sm font-semibold text-[#6B645E] dark:text-zinc-400">No matching events found</p>
                    <p className="text-xs text-stone-400 mt-1">Try adjusting your search or filter criteria.</p>
                </div>
            )}

            {selectedItem && <ItemManagementModal isOpen={!!selectedItem} onClose={() => setSelectedItem(null)} item={selectedItem} />}

            {itemToClear && (
                <ConfirmModal
                    isOpen={!!itemToClear}
                    title={scopedTeamId ? 'Remove Unit Enrolled Participants' : 'Remove All Enrolled Participants'}
                    message={
                        scopedTeamId
                            ? `Are you sure you want to remove all enrolled delegates from your unit for "${itemToClear.name}"? This will unassign your unit members and make your enrolled count 0.`
                            : `Are you sure you want to remove all enrolled delegates from "${itemToClear.name}"? This will unassign everyone and make the enrolled count 0.`
                    }
                    confirmText="Remove (Reset to 0)"
                    cancelText="Cancel"
                    variant="danger"
                    isLoading={isClearing}
                    onConfirm={handleClearItemParticipants}
                    onClose={() => { if (!isClearing) setItemToClear(null); }}
                />
            )}
        </Card>
    );
};

export const ParticipantEntryView: React.FC<{ onTriggerSelection: () => void }> = ({ onTriggerSelection }) => {
    const { state, globalSearchTerm, globalFilters, updateParticipant, currentUser } = useFirebase();
    const scopedTeamId = currentUser?.role === UserRole.TEAM_LEADER && currentUser?.teamId ? currentUser.teamId : null;

    const [selectedParticipant, setSelectedParticipant] = useState<Participant | null>(null);
    const [participantToClear, setParticipantToClear] = useState<Participant | null>(null);
    const [isClearing, setIsClearing] = useState(false);

    const filteredParticipants = useMemo(() => {
        if (!state) return [];
        return (state.participants || []).filter(p => {
            if (scopedTeamId && p.teamId !== scopedTeamId) return false;
            const matchesSearch = (p.name || '').toLowerCase().includes(globalSearchTerm.toLowerCase()) ||
                (p.chestNumber || '').toLowerCase().includes(globalSearchTerm.toLowerCase());
            const matchesTeam = (globalFilters?.teamId || []).length > 0 ? (globalFilters?.teamId || []).includes(p.teamId) : true;
            const matchesCategory = (globalFilters?.categoryId || []).length > 0 ? (globalFilters?.categoryId || []).includes(p.categoryId) : true;
            return matchesSearch && matchesTeam && matchesCategory;
        }).sort((a, b) => (a.chestNumber || '').localeCompare(b.chestNumber || '', undefined, { numeric: true }));
    }, [state, globalSearchTerm, globalFilters, scopedTeamId]);

    const handleClearParticipantPrograms = async () => {
        if (!participantToClear) return;
        if (scopedTeamId && participantToClear.teamId !== scopedTeamId) return;
        setIsClearing(true);
        try {
            const updated: Participant = {
                ...participantToClear,
                itemIds: [],
                itemGroups: {},
                groupLeaderItemIds: [],
                groupChestNumbers: {}
            };
            await updateParticipant(updated);
            setParticipantToClear(null);
        } catch (err) {
            console.error(err);
            alert('Failed to clear delegate programs.');
        } finally {
            setIsClearing(false);
        }
    };

    if (!state) return null;

    return (
        <Card
            title="Enrollment by Delegates"
            action={
                <button
                    onClick={onTriggerSelection}
                    className="flex items-center gap-1.5 px-4 py-2 bg-[#385596] hover:bg-[#2E467D] text-white rounded-full text-xs font-semibold shadow-xs transition-all active:scale-95"
                >
                    <UserPlus size={14} strokeWidth={2.5} /> Add Enrollment
                </button>
            }
        >
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {(filteredParticipants || []).map(p => {
                    const team = (state.teams || []).find(t => t.id === p.teamId);
                    const category = (state.categories || []).find(c => c.id === p.categoryId);
                    const theme = getCategoryTheme(category?.name || '');
                    const enrolledItemCount = (p.itemIds || []).length;

                    return (
                        <div
                            key={p.id}
                            onClick={() => setSelectedParticipant(p)}
                            className="group relative flex flex-col justify-between p-5 rounded-2xl border border-[#EAE4DD] dark:border-zinc-800 bg-white dark:bg-[#141416] shadow-soft-card hover:shadow-[0_12px_30px_-10px_rgba(24,20,18,0.12)] dark:hover:shadow-[0_14px_34px_-10px_rgba(0,0,0,0.55)] hover:border-[#C7D8F5] dark:hover:border-blue-800/60 transition-all duration-200 cursor-pointer text-[#1C1917] dark:text-zinc-100"
                        >
                            <div>
                                <div className="flex justify-between items-start gap-2 mb-3.5">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-white text-base shrink-0 shadow-xs ${getTeamColor(team?.name || '')}`}>
                                            {(p.name || '').charAt(0)}
                                        </div>
                                        <div className="min-w-0">
                                            <div className="text-xs font-bold font-mono text-[#385596] dark:text-blue-400">#{p.chestNumber}</div>
                                            <div className="text-[11px] font-medium text-[#6B645E] dark:text-zinc-400 truncate max-w-[130px]">{team?.name}</div>
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={(e) => { e.stopPropagation(); setSelectedParticipant(p); }}
                                        title="Manage Delegate Programs"
                                        className="w-8 h-8 rounded-full flex items-center justify-center transition-colors bg-[#FAF6F2] dark:bg-zinc-800 text-[#6B645E] dark:text-zinc-400 group-hover:bg-[#EEF4FF] group-hover:text-[#385596] dark:group-hover:bg-[#385596]/30 dark:group-hover:text-blue-300 shrink-0"
                                    >
                                        <UserCheck size={15} />
                                    </button>
                                </div>

                                <h4 className="font-bold text-[#1C1917] dark:text-zinc-100 text-base sm:text-[17px] tracking-tight leading-snug mb-2 truncate group-hover:text-[#385596] dark:group-hover:text-blue-400 transition-colors">
                                    {p.name}
                                </h4>
                                <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${theme.border} ${theme.bg} ${theme.text}`}>
                                    {category?.name}
                                </span>
                            </div>

                            <div className="pt-3 mt-4 border-t border-[#F2EDE7] dark:border-zinc-800/80 flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                    <div className={`w-2 h-2 rounded-full shrink-0 ${enrolledItemCount > 0 ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]' : 'bg-stone-300 dark:bg-zinc-700'}`}></div>
                                    <span className="text-xs font-semibold text-[#44403C] dark:text-zinc-300 tabular-nums truncate">
                                        {enrolledItemCount} {enrolledItemCount === 1 ? 'Event' : 'Events'} Enrolled
                                    </span>
                                </div>
                                {enrolledItemCount > 0 ? (
                                    <button
                                        type="button"
                                        onClick={(e) => { e.stopPropagation(); setParticipantToClear(p); }}
                                        className="text-[11px] font-semibold text-rose-600 hover:text-rose-700 dark:text-rose-400 flex items-center gap-1 transition-colors px-2.5 py-1 rounded-full hover:bg-rose-50 dark:hover:bg-rose-950/30 shrink-0"
                                        title="Remove all enrolled programs for this participant (Reset to 0)"
                                    >
                                        <RotateCcw size={12} /> Reset to 0
                                    </button>
                                ) : (
                                    <span className="text-[11px] font-semibold text-[#385596] dark:text-blue-400 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 shrink-0">
                                        Manage <ArrowRight size={12} />
                                    </span>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>

            {filteredParticipants.length === 0 && (
                <div className="py-14 text-center border-2 border-dashed border-[#EAE4DD] dark:border-zinc-800 rounded-2xl">
                    <p className="text-sm font-semibold text-[#6B645E] dark:text-zinc-400">No matching delegates found</p>
                    <p className="text-xs text-stone-400 mt-1">Try adjusting your search or filter criteria.</p>
                </div>
            )}

            {selectedParticipant && <ParticipantManagementModal isOpen={!!selectedParticipant} onClose={() => setSelectedParticipant(null)} participant={selectedParticipant} />}

            {participantToClear && (
                <ConfirmModal
                    isOpen={!!participantToClear}
                    title="Remove All Enrolled Programmes"
                    message={`Are you sure you want to remove all ${(participantToClear.itemIds || []).length} enrolled programmes for "${participantToClear.name}" (#${participantToClear.chestNumber})? This will make their enrolled count 0.`}
                    confirmText="Remove All (Reset to 0)"
                    cancelText="Cancel"
                    variant="danger"
                    isLoading={isClearing}
                    onConfirm={handleClearParticipantPrograms}
                    onClose={() => { if (!isClearing) setParticipantToClear(null); }}
                />
            )}
        </Card>
    );
};

// --- Page Wrapper ---

const DataEntryPage: React.FC<{ currentUser?: User | null }> = ({ currentUser: propUser }) => {
    const { state, dataEntryView: view, setDataEntryView, globalSearchTerm, globalFilters, currentUser: ctxUser } = useFirebase();
    const activeUser = propUser || ctxUser;
    const scopedTeamId = activeUser?.role === UserRole.TEAM_LEADER && activeUser?.teamId ? activeUser.teamId : null;

    const [selectedItem, setSelectedItem] = useState<Item | null>(null);
    const [selectedParticipant, setSelectedParticipant] = useState<Participant | null>(null);
    const [isSelectorOpen, setIsSelectorOpen] = useState(false);

    const filteredItemsCount = useMemo(() => {
        if (!state) return 0;
        return state.items.filter(item => {
            const matchesSearch = item.name.toLowerCase().includes(globalSearchTerm.toLowerCase());
            const matchesCat = globalFilters.categoryId.length > 0 ? globalFilters.categoryId.includes(item.categoryId) : true;
            const matchesPerf = globalFilters.performanceType.length > 0 ? globalFilters.performanceType.includes(item.performanceType) : true;
            const matchesItemType = globalFilters.itemType.length > 0 ? globalFilters.itemType.includes(item.type) : true;
            return matchesSearch && matchesCat && matchesPerf && matchesItemType;
        }).length;
    }, [state, globalSearchTerm, globalFilters]);

    const filteredParticipantsCount = useMemo(() => {
        if (!state) return 0;
        return state.participants.filter(p => {
            if (scopedTeamId && p.teamId !== scopedTeamId) return false;
            const matchesSearch = p.name.toLowerCase().includes(globalSearchTerm.toLowerCase()) ||
                p.chestNumber.toLowerCase().includes(globalSearchTerm.toLowerCase());
            const matchesTeam = globalFilters.teamId.length > 0 ? globalFilters.teamId.includes(p.teamId) : true;
            const matchesCategory = globalFilters.categoryId.length > 0 ? globalFilters.categoryId.includes(p.categoryId) : true;
            return matchesSearch && matchesTeam && matchesCategory;
        }).length;
    }, [state, globalSearchTerm, globalFilters, scopedTeamId]);

    return (
        <div className="space-y-6 pb-24 animate-in fade-in duration-500 relative">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                    <h2 className="text-3xl font-bold font-serif text-amazio-primary dark:text-rose-500 tracking-tight leading-tight">Data Entry</h2>
                    <p className="text-sm text-[#6B645E] dark:text-zinc-400 mt-1">Manage event slot assignments and delegate enrollments.</p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                    <div className="inline-flex items-center p-1 bg-white dark:bg-zinc-900 border border-[#EAE4DD] dark:border-zinc-800 rounded-full shadow-xs">
                        <button
                            type="button"
                            onClick={() => setDataEntryView('ITEMS')}
                            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all ${view === 'ITEMS' ? 'bg-[#EEF4FF] dark:bg-[#385596]/30 text-[#385596] dark:text-blue-300' : 'text-[#6B645E] dark:text-zinc-400 hover:text-[#1C1917] dark:hover:text-zinc-200'}`}
                        >
                            By Events ({filteredItemsCount})
                        </button>
                        <button
                            type="button"
                            onClick={() => setDataEntryView('PARTICIPANTS')}
                            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all ${view === 'PARTICIPANTS' ? 'bg-[#EEF4FF] dark:bg-[#385596]/30 text-[#385596] dark:text-blue-300' : 'text-[#6B645E] dark:text-zinc-400 hover:text-[#1C1917] dark:hover:text-zinc-200'}`}
                        >
                            By Delegates ({filteredParticipantsCount})
                        </button>
                    </div>
                </div>
            </div>

            <div className="space-y-10">
                {view === 'ITEMS' ? (
                    <div className="animate-in slide-in-from-left duration-500">
                        <ItemEntryView onTriggerSelection={() => setIsSelectorOpen(true)} />
                    </div>
                ) : (
                    <div className="animate-in slide-in-from-right duration-500">
                        <ParticipantEntryView onTriggerSelection={() => setIsSelectorOpen(true)} />
                    </div>
                )}
            </div>

            <EntitySelectorModal
                isOpen={isSelectorOpen}
                onClose={() => setIsSelectorOpen(false)}
                type={view === 'ITEMS' ? 'ITEM' : 'PARTICIPANT'}
                onSelect={(entity) => {
                    if (view === 'ITEMS') setSelectedItem(entity);
                    else {
                        if (scopedTeamId && entity.teamId !== scopedTeamId) return;
                        setSelectedParticipant(entity);
                    }
                }}
            />

            {selectedItem && <ItemManagementModal isOpen={!!selectedItem} onClose={() => setSelectedItem(null)} item={selectedItem} />}
            {selectedParticipant && <ParticipantManagementModal isOpen={!!selectedParticipant} onClose={() => setSelectedParticipant(null)} participant={selectedParticipant} />}
        </div>
    );
};

export default DataEntryPage;
