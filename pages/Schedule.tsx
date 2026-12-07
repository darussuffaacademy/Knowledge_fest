import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useFirebase } from '../hooks/useFirebase';
import { ScheduledEvent, PerformanceType } from '../types';
import {
    Calendar as CalendarIcon, Clock, MapPin, Sparkles, X, Plus,
    ChevronDown, AlertTriangle, Trash2, Edit2,
    Check, RefreshCw, Layers, Settings2, CheckCircle2, ClipboardList,
    ArrowRightLeft, Layout, RotateCcw, ShieldAlert,
    SlidersHorizontal, Zap, CheckSquare, Filter, LayoutGrid,
    FolderTree, Split, Mic, FileText, Building2, Timer
} from 'lucide-react';

// --- Time Helpers ---

export const parseTimeToMinutes = (timeStr: string): number => {
    if (!timeStr) return 9 * 60;
    const clean = timeStr.trim().toUpperCase();
    const match12 = clean.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (match12) {
        let hours = parseInt(match12[1], 10);
        const minutes = parseInt(match12[2], 10);
        const period = match12[3].toUpperCase();
        if (period === 'PM' && hours < 12) hours += 12;
        if (period === 'AM' && hours === 12) hours = 0;
        return hours * 60 + minutes;
    }
    const match24 = clean.match(/^(\d{1,2}):(\d{2})$/);
    if (match24) {
        const hours = parseInt(match24[1], 10);
        const minutes = parseInt(match24[2], 10);
        return hours * 60 + minutes;
    }
    return 9 * 60;
};

export const formatMinutesToTime = (totalMinutes: number): string => {
    const normalized = ((totalMinutes % 1440) + 1440) % 1440;
    let hours = Math.floor(normalized / 60);
    const minutes = normalized % 60;
    const period = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    if (hours === 0) hours = 12;
    const strHours = hours < 10 ? `0${hours}` : `${hours}`;
    const strMinutes = minutes < 10 ? `0${minutes}` : `${minutes}`;
    return `${strHours}:${strMinutes} ${period}`;
};

// --- Color Helpers ---

const CUSTOM_PALETTE = ['#006994', '#d4a574', '#1b5e20', '#80deea', '#e11d48', '#7c3aed', '#d97706', '#0284c7'];

const getDynamicColor = (value: string) => {
    if (!value) return CUSTOM_PALETTE[0];
    let hash = 0;
    for (let i = 0; i < value.length; i++) hash = value.charCodeAt(i) + ((hash << 5) - hash);
    return CUSTOM_PALETTE[Math.abs(hash) % CUSTOM_PALETTE.length];
};

const getCategoryColor = (name: string) => {
    if (!name) return 'bg-zinc-100 text-zinc-500 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-400 dark:border-zinc-700';
    let hash = 0;
    for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
    const colors = [
        'bg-indigo-50 text-indigo-700 border-indigo-100 dark:bg-indigo-900/30 dark:text-indigo-400 dark:border-indigo-800',
        'bg-emerald-50 text-emerald-700 border-emerald-100 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800',
        'bg-amber-50 text-amber-700 border-amber-100 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800',
        'bg-rose-50 text-rose-700 border-rose-100 dark:bg-rose-900/30 dark:text-rose-400 dark:border-rose-800',
        'bg-purple-50 text-purple-700 border-purple-100 dark:bg-purple-900/30 dark:text-purple-400 dark:border-purple-800',
        'bg-cyan-50 text-cyan-700 border-cyan-100 dark:bg-cyan-900/30 dark:text-cyan-400 dark:border-cyan-800',
        'bg-teal-50 text-teal-700 border-teal-100 dark:bg-teal-900/30 dark:text-teal-400 dark:border-teal-800',
    ];
    return colors[Math.abs(hash) % colors.length];
};

const classifyCategory = (categoryName: string = '', categoryId: string = ''): 'G_ZONE' | 'SUB_ZONE' | 'HIGH_ZONE' | 'OTHER' => {
    const norm = `${categoryName} ${categoryId}`.toLowerCase().trim();
    if (norm.includes('general') || norm.includes('g-zone') || norm.includes('g zone') || norm.includes('gzone') || norm === 'g') {
        return 'G_ZONE';
    }
    if (norm.includes('sub') || norm.includes('junior') || norm.includes('primary') || norm.includes('minor') || norm.includes('kids')) {
        return 'SUB_ZONE';
    }
    if (norm.includes('high') || norm.includes('senior') || norm.includes('super senior') || norm.includes('major') || norm.includes('kulliyya')) {
        return 'HIGH_ZONE';
    }
    return 'OTHER';
};

const SectionTitle = ({ title, icon: Icon, accentColor = 'indigo' }: { title: string; icon?: any; accentColor?: 'indigo' | 'emerald' | 'amber' | 'rose' | 'purple' }) => {
    const barColors = {
        indigo: 'bg-[#385596]',
        emerald: 'bg-emerald-500',
        amber: 'bg-amber-500',
        rose: 'bg-rose-500',
        purple: 'bg-purple-500',
    };

    return (
        <div className="flex items-center gap-2.5">
            <div className={`h-5 w-1.5 rounded-full shrink-0 ${barColors[accentColor]}`}></div>
            <h3 className="text-lg sm:text-xl font-bold font-serif text-amazio-primary dark:text-rose-500 tracking-tight">
                {title}
            </h3>
            {Icon && <Icon className="text-stone-400 dark:text-zinc-500 ml-0.5 shrink-0" size={17} />}
        </div>
    );
};

interface ChipInputProps {
    label: string;
    description: string;
    values: string[];
    onChange: (newValues: string[]) => void;
    suggestions?: string[];
    placeholder?: string;
    icon?: React.ElementType;
    colorScheme: 'indigo' | 'emerald' | 'amber';
}

const ChipInput: React.FC<ChipInputProps> = ({ label, description, values, onChange, placeholder, icon: Icon, colorScheme }) => {
    const [inputValue, setInputValue] = useState('');
    const [showDropdown, setShowDropdown] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    const schemeStyles = {
        indigo: {
            chip: 'bg-indigo-50 text-indigo-700 border-indigo-100 dark:bg-indigo-900/30 dark:text-indigo-400 dark:border-indigo-800',
            add: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-900/20',
        },
        emerald: {
            chip: 'bg-emerald-50 text-emerald-700 border-emerald-100 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800',
            add: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20',
        },
        amber: {
            chip: 'bg-amber-50 text-amber-700 border-amber-100 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800',
            add: 'bg-amber-50 text-amber-600 dark:bg-amber-900/20',
        }
    };

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(e.target as Node)) setShowDropdown(false);
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleAdd = (val: string) => {
        const clean = val.trim();
        if (clean && !values.includes(clean)) {
            onChange([...values, clean]);
            setInputValue('');
            inputRef.current?.focus();
            setShowDropdown(false);
        }
    };

    return (
        <div className="w-full" ref={containerRef}>
            <div className="flex justify-between items-center mb-1.5 px-1">
                <label className="text-[9px] sm:text-[10px] font-black uppercase tracking-[0.15em] text-zinc-400 flex items-center gap-1.5">
                    {Icon && <Icon size={11} />}
                    {label}
                </label>
                {values.length > 0 && (
                    <button onClick={() => onChange([])} className="text-[8px] font-black uppercase tracking-wider text-rose-500/60 hover:text-rose-500 transition-colors">
                        Clear
                    </button>
                )}
            </div>
            <div
                className="relative flex flex-wrap items-center gap-1.5 p-2.5 sm:p-3 min-h-[44px] sm:min-h-[52px] rounded-xl sm:rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black/20 transition-all"
                onClick={() => inputRef.current?.focus()}
            >
                {values.map((val, idx) => (
                    <span key={idx} className={`inline-flex items-center gap-1 pl-2.5 pr-1.5 py-1 rounded-full text-[10px] sm:text-xs font-bold border shadow-sm animate-in zoom-in-95 duration-200 ${schemeStyles[colorScheme].chip}`}>
                        {val}
                        <button onClick={(e) => { e.stopPropagation(); onChange(values.filter((_, i) => i !== idx)); }} className="p-0.5 rounded-full hover:bg-black/5 transition-colors">
                            <X size={10} />
                        </button>
                    </span>
                ))}
                <div className="flex-grow relative min-w-[80px]">
                    <input
                        ref={inputRef}
                        type="text"
                        value={inputValue}
                        onChange={(e) => { setInputValue(e.target.value); setShowDropdown(true); }}
                        onKeyDown={(e) => e.key === 'Enter' && handleAdd(inputValue)}
                        onFocus={() => setShowDropdown(true)}
                        placeholder={values.length === 0 ? placeholder : '...'}
                        className="w-full bg-transparent outline-none text-[11px] sm:text-sm font-bold text-zinc-800 dark:text-zinc-100 placeholder:text-zinc-400"
                    />
                </div>
                {showDropdown && inputValue.trim() && !values.includes(inputValue.trim()) && (
                    <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-2xl z-20 p-1">
                        <button onClick={() => handleAdd(inputValue)} className={`w-full text-left px-3 py-2 text-[10px] font-black uppercase tracking-widest rounded-lg flex items-center gap-2 ${schemeStyles[colorScheme].add}`}>
                            <Plus size={12} strokeWidth={3} /> Add &quot;{inputValue}&quot;
                        </button>
                    </div>
                )}
            </div>
            <p className="mt-1.5 text-[8px] sm:text-[9px] text-zinc-400 font-medium px-1 tracking-tight">{description}</p>
        </div>
    );
};

// --- Main Component ---

const SchedulePage: React.FC = () => {
    const { state, setSchedule, addScheduleEvent, deleteScheduleEvent, clearSchedule, globalFilters, updateSettings, globalSearchTerm } = useFirebase();
    const [isGenerating, setIsGenerating] = useState(false);
    const [genStatus, setGenStatus] = useState('');
    const [scheduleError, setScheduleError] = useState('');
    const [successBanner, setSuccessBanner] = useState('');
    const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
    const [showClearAllModal, setShowClearAllModal] = useState(false);
    const [lastDeleted, setLastDeleted] = useState<ScheduledEvent | null>(null);

    const [genMode, setGenMode] = useState<'REPLACE' | 'APPEND'>('REPLACE');
    const [startTimeOverride] = useState('');

    // Categorization & View Controls
    const [groupingMode, setGroupingMode] = useState<'CATEGORY' | 'STAGE_TYPE' | 'STAGE_VENUE' | 'FLAT'>('CATEGORY');
    const [stageTypeTab, setStageTypeTab] = useState<'ALL' | PerformanceType>('ALL');
    const [selectedZoneTab, setSelectedZoneTab] = useState<string>('ALL');

    const [newEvent, setNewEvent] = useState<{
        categoryId: string;
        performanceType: 'ALL' | PerformanceType;
        itemId: string;
        date: string;
        time: string;
        stage: string;
    }>({
        categoryId: '',
        performanceType: 'ALL',
        itemId: '',
        date: '',
        time: '',
        stage: ''
    });

    const [hideAlreadyScheduled, setHideAlreadyScheduled] = useState(false);

    const [editingId, setEditingId] = useState<string | null>(null);
    const [editValues, setEditValues] = useState<ScheduledEvent | null>(null);

    const isTimePrimary = state?.settings.scheduleDisplayPriority === 'TIME_FIRST';

    useEffect(() => {
        if (!successBanner) return;
        const timer = setTimeout(() => setSuccessBanner(''), 5000);
        return () => clearTimeout(timer);
    }, [successBanner]);

    useEffect(() => {
        if (!scheduleError) return;
        const timer = setTimeout(() => setScheduleError(''), 6000);
        return () => clearTimeout(timer);
    }, [scheduleError]);

    const availableItems = useMemo(() => {
        if (!state) return [];
        const scheduledItemIds = new Set((state.schedule || []).map(s => s.itemId));
        const list = (state.items || []).filter(item => {
            if (newEvent.categoryId && item.categoryId !== newEvent.categoryId) return false;
            if (newEvent.performanceType !== 'ALL' && item.performanceType !== newEvent.performanceType) return false;
            if (hideAlreadyScheduled && scheduledItemIds.has(item.id)) return false;
            return true;
        });
        list.sort((a, b) => a.name.localeCompare(b.name));
        return list;
    }, [state, newEvent.categoryId, newEvent.performanceType, hideAlreadyScheduled]);

    const scopedItemsToGenerate = useMemo(() => {
        if (!state) return [];
        const scheduledIds = new Set((state.schedule || []).map(s => s.itemId));
        return (state.items || []).filter(item => {
            if (newEvent.categoryId && item.categoryId !== newEvent.categoryId) return false;
            if (newEvent.performanceType !== 'ALL' && item.performanceType !== newEvent.performanceType) return false;
            if (genMode === 'APPEND' && scheduledIds.has(item.id)) return false;
            return true;
        });
    }, [state, newEvent.categoryId, newEvent.performanceType, genMode]);

    const scopeCategoryName = useMemo(() => {
        if (!newEvent.categoryId) return 'All Categories / Zones';
        const cat = (state?.categories || []).find(c => c.id === newEvent.categoryId);
        return cat?.name || 'Selected Category';
    }, [state, newEvent.categoryId]);

    const scopeTypeName = useMemo(() => {
        if (newEvent.performanceType === 'ALL') return 'All Types';
        return newEvent.performanceType === PerformanceType.ON_STAGE ? 'On Stage' : 'Off Stage';
    }, [newEvent.performanceType]);

    // Filtered & Chronologically Sorted Schedule
    const filteredSchedule = useMemo(() => {
        if (!state) return [];
        let list = [...(state.schedule || [])];

        if (globalFilters.stage.length > 0) list = list.filter(s => globalFilters.stage.includes(s.stage));
        if (globalFilters.date.length > 0) list = list.filter(s => globalFilters.date.includes(s.date));
        if (globalFilters.categoryId.length > 0) list = list.filter(s => globalFilters.categoryId.includes(s.categoryId));

        if (selectedZoneTab !== 'ALL') {
            list = list.filter(s => s.categoryId === selectedZoneTab);
        }

        if (stageTypeTab !== 'ALL') {
            list = list.filter(s => {
                const item = (state.items || []).find(i => i.id === s.itemId);
                return item?.performanceType === stageTypeTab;
            });
        }

        if (globalSearchTerm) {
            const q = globalSearchTerm.toLowerCase();
            list = list.filter(s => {
                const item = (state.items || []).find(i => i.id === s.itemId);
                const cat = (state.categories || []).find(c => c.id === s.categoryId);
                return (
                    item?.name.toLowerCase().includes(q) ||
                    s.stage.toLowerCase().includes(q) ||
                    s.date.toLowerCase().includes(q) ||
                    cat?.name.toLowerCase().includes(q)
                );
            });
        }

        const daysOrder = state.settings.eventDays || [];
        list.sort((a, b) => {
            const dIdxA = daysOrder.indexOf(a.date);
            const dIdxB = daysOrder.indexOf(b.date);
            if (dIdxA !== dIdxB) {
                return (dIdxA === -1 ? 999 : dIdxA) - (dIdxB === -1 ? 999 : dIdxB);
            }
            const tA = parseTimeToMinutes(a.time);
            const tB = parseTimeToMinutes(b.time);
            return tA - tB;
        });

        return list;
    }, [state, globalFilters, globalSearchTerm, selectedZoneTab, stageTypeTab]);

    // Grouped by Category / Zone
    const scheduleGroupedByCategory = useMemo(() => {
        if (!state) return [];
        const groupsMap = new Map<string, { category: { id: string; name: string }; events: ScheduledEvent[]; onStageCount: number; offStageCount: number }>();

        (state.categories || []).forEach(cat => {
            groupsMap.set(cat.id, { category: cat, events: [], onStageCount: 0, offStageCount: 0 });
        });
        groupsMap.set('uncategorized', { category: { id: 'uncategorized', name: 'General / Uncategorized' }, events: [], onStageCount: 0, offStageCount: 0 });

        filteredSchedule.forEach(ev => {
            const catId = ev.categoryId && groupsMap.has(ev.categoryId) ? ev.categoryId : 'uncategorized';
            const group = groupsMap.get(catId)!;
            group.events.push(ev);
            const item = (state.items || []).find(i => i.id === ev.itemId);
            if (item?.performanceType === PerformanceType.ON_STAGE) group.onStageCount++;
            else group.offStageCount++;
        });

        return Array.from(groupsMap.values()).filter(g => g.events.length > 0);
    }, [state, filteredSchedule]);

    // Grouped by Performance Type (On Stage vs Off Stage)
    const scheduleGroupedByStageType = useMemo(() => {
        if (!state) return { onStage: [], offStage: [] };
        const onStage: ScheduledEvent[] = [];
        const offStage: ScheduledEvent[] = [];
        filteredSchedule.forEach(ev => {
            const item = (state.items || []).find(i => i.id === ev.itemId);
            if (item?.performanceType === PerformanceType.ON_STAGE) onStage.push(ev);
            else offStage.push(ev);
        });
        return { onStage, offStage };
    }, [state, filteredSchedule]);

    // Grouped by Venue
    const scheduleGroupedByVenue = useMemo(() => {
        if (!state) return [];
        const map = new Map<string, ScheduledEvent[]>();
        filteredSchedule.forEach(ev => {
            const v = ev.stage || 'Unassigned Venue';
            if (!map.has(v)) map.set(v, []);
            map.get(v)!.push(ev);
        });
        return Array.from(map.entries()).map(([venue, events]) => ({ venue, events }));
    }, [state, filteredSchedule]);

    const generateDeterministicDurationSchedule = (
        itemsToSchedule: any[],
        days: string[],
        times: string[],
        stages: string[],
        startTimeStr: string
    ): ScheduledEvent[] => {
        const result: ScheduledEvent[] = [];
        const sortedItems = [...itemsToSchedule].sort((a, b) => (a.name || '').localeCompare(b.name || ''));

        const gZoneItems = sortedItems.filter(it => {
            const cat = (state?.categories || []).find(c => c.id === it.categoryId);
            return classifyCategory(cat?.name, it.categoryId) === 'G_ZONE';
        });
        const subZoneItems = sortedItems.filter(it => {
            const cat = (state?.categories || []).find(c => c.id === it.categoryId);
            return classifyCategory(cat?.name, it.categoryId) === 'SUB_ZONE';
        });
        const highZoneItems = sortedItems.filter(it => {
            const cat = (state?.categories || []).find(c => c.id === it.categoryId);
            return classifyCategory(cat?.name, it.categoryId) === 'HIGH_ZONE';
        });
        const otherItems = sortedItems.filter(it => {
            const cat = (state?.categories || []).find(c => c.id === it.categoryId);
            return classifyCategory(cat?.name, it.categoryId) === 'OTHER';
        });

        const mingledSubHigh: any[] = [];
        const maxLen = Math.max(subZoneItems.length, highZoneItems.length);
        for (let i = 0; i < maxLen; i++) {
            if (i < subZoneItems.length) mingledSubHigh.push(subZoneItems[i]);
            if (i < highZoneItems.length) mingledSubHigh.push(highZoneItems[i]);
        }

        const effectiveDays = days.length > 0 ? days : ['Day 1'];
        const effectiveStages = stages.length > 0 ? stages : ['Main Stage'];
        const rawSlots = times.length > 0 ? times : ['09:00 AM', '11:30 AM', '02:00 PM', '04:30 PM'];
        const sortedSlots = [...rawSlots].sort((a, b) => parseTimeToMinutes(a) - parseTimeToMinutes(b));

        const numDays = Math.max(effectiveDays.length, 1);
        const gChunkSize = Math.ceil(gZoneItems.length / numDays);
        const shChunkSize = Math.ceil(mingledSubHigh.length / numDays);
        const oChunkSize = Math.ceil(otherItems.length / numDays);

        let stageCounter = 0;

        for (let dayIdx = 0; dayIdx < numDays; dayIdx++) {
            const dayG = gZoneItems.slice(dayIdx * gChunkSize, (dayIdx + 1) * gChunkSize);
            const daySH = mingledSubHigh.slice(dayIdx * shChunkSize, (dayIdx + 1) * shChunkSize);
            const dayO = otherItems.slice(dayIdx * oChunkSize, (dayIdx + 1) * oChunkSize);

            const dayItems = [...dayG, ...daySH, ...dayO];
            if (dayItems.length === 0) continue;

            const day = effectiveDays[dayIdx % effectiveDays.length];
            const numSlots = Math.max(sortedSlots.length, 1);
            const itemsPerSlot = Math.ceil(dayItems.length / numSlots);

            for (let slotIdx = 0; slotIdx < numSlots; slotIdx++) {
                const slotItems = dayItems.slice(slotIdx * itemsPerSlot, (slotIdx + 1) * itemsPerSlot);
                if (slotItems.length === 0) continue;

                const slotStartStr = sortedSlots[slotIdx % sortedSlots.length];
                const slotBaseStartMins = parseTimeToMinutes(slotStartStr);

                const stageClocks: Record<string, number> = {};
                effectiveStages.forEach(st => { stageClocks[st] = slotBaseStartMins; });

                slotItems.forEach((it) => {
                    const stage = effectiveStages[stageCounter % effectiveStages.length];
                    stageCounter++;

                    const currentStageClock = stageClocks[stage] || slotBaseStartMins;
                    const duration = (it.duration && Number(it.duration) > 0) ? Number(it.duration) : 30;
                    const eventStartMins = Math.max(currentStageClock, slotBaseStartMins);
                    const eventEndMins = eventStartMins + duration;
                    const formattedStartTime = formatMinutesToTime(eventStartMins);

                    result.push({
                        id: `sch_${Date.now()}_${dayIdx}_${slotIdx}_${stageCounter}_${Math.random().toString(36).substring(2, 6)}`,
                        itemId: it.id,
                        categoryId: it.categoryId || '',
                        date: day,
                        time: formattedStartTime,
                        stage
                    });

                    stageClocks[stage] = eventEndMins;
                });
            }
        }

        return result;
    };

    const handleAutoGenerateSchedule = async () => {
        if (!state) {
            setScheduleError('System data not loaded.');
            return;
        }

        let days = state.settings.eventDays || [];
        let stages = state.settings.stages || [];
        let times = state.settings.timeSlots || [];

        if (days.length === 0 || stages.length === 0 || times.length === 0) {
            const defaultDays = days.length > 0 ? days : ['Day 1 (Inaugural)', 'Day 2 (Grand Finale)'];
            const defaultStages = stages.length > 0 ? stages : ['Main Stage', 'Auditorium A', 'Mini Hall'];
            const defaultTimes = times.length > 0 ? times : ['09:00 AM', '11:30 AM', '02:00 PM', '04:30 PM'];
            await updateSettings({ eventDays: defaultDays, stages: defaultStages, timeSlots: defaultTimes });
            days = defaultDays;
            stages = defaultStages;
            times = defaultTimes;
        }

        const effectiveStartTime = startTimeOverride || times[0] || '09:00 AM';
        const existingItemIds = new Set((state.schedule || []).map(s => s.itemId));

        const targetItems = (state.items || []).filter(item => {
            if (newEvent.categoryId && item.categoryId !== newEvent.categoryId) return false;
            if (newEvent.performanceType !== 'ALL' && item.performanceType !== newEvent.performanceType) return false;
            if (genMode === 'APPEND' && existingItemIds.has(item.id)) return false;
            return true;
        });

        if ((state.items || []).length === 0) {
            setScheduleError('No competition items registered. Please add items in Data Entry first.');
            return;
        }

        if (targetItems.length === 0) {
            setScheduleError(
                genMode === 'APPEND'
                    ? `All items for ${scopeCategoryName} (${scopeTypeName}) are already scheduled.`
                    : `No items found matching ${scopeCategoryName} (${scopeTypeName}).`
            );
            return;
        }

        setIsGenerating(true);
        setScheduleError('');
        setGenStatus(`Calculating duration-based timeline for ${targetItems.length} items (Starting ${effectiveStartTime})...`);

        try {
            const enrichedItems = targetItems.map(it => {
                const cat = (state.categories || []).find(c => c.id === it.categoryId);
                return {
                    ...it,
                    categoryName: cat?.name || ''
                };
            });

            const response = await fetch('/api/generate-schedule', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    eventDays: days,
                    eventStages: stages,
                    eventTimes: times,
                    items: enrichedItems,
                    startTime: effectiveStartTime
                })
            });

            let generatedSchedule: ScheduledEvent[] = [];

            if (response.ok) {
                const data = await response.json();
                if (Array.isArray(data.schedule) && data.schedule.length > 0) {
                    generatedSchedule = data.schedule;
                }
            }

            if (generatedSchedule.length === 0) {
                setGenStatus('Applying duration-sequenced scheduling matrix...');
                generatedSchedule = generateDeterministicDurationSchedule(targetItems, days, times, stages, effectiveStartTime);
            }

            let finalSchedule: ScheduledEvent[];
            const isScopedFilterActive = newEvent.categoryId !== '' || newEvent.performanceType !== 'ALL';

            if (genMode === 'APPEND') {
                finalSchedule = [...(state.schedule || []), ...generatedSchedule];
            } else if (isScopedFilterActive) {
                const targetIdsSet = new Set(targetItems.map(it => it.id));
                finalSchedule = [
                    ...(state.schedule || []).filter(s => !targetIdsSet.has(s.itemId)),
                    ...generatedSchedule
                ];
            } else {
                finalSchedule = generatedSchedule;
            }

            await setSchedule(finalSchedule);
            setSuccessBanner(`Duration-aware timeline created for ${generatedSchedule.length} items (${scopeCategoryName} · ${scopeTypeName}) starting at ${effectiveStartTime}!`);
        } catch (err) {
            console.warn('AI schedule API error, applying deterministic fallback:', err);
            try {
                const fallbackSchedule = generateDeterministicDurationSchedule(targetItems, days, times, stages, effectiveStartTime);
                let finalSchedule: ScheduledEvent[];
                const isScopedFilterActive = newEvent.categoryId !== '' || newEvent.performanceType !== 'ALL';

                if (genMode === 'APPEND') {
                    finalSchedule = [...(state.schedule || []), ...fallbackSchedule];
                } else if (isScopedFilterActive) {
                    const targetIdsSet = new Set(targetItems.map(it => it.id));
                    finalSchedule = [
                        ...(state.schedule || []).filter(s => !targetIdsSet.has(s.itemId)),
                        ...fallbackSchedule
                    ];
                } else {
                    finalSchedule = fallbackSchedule;
                }

                await setSchedule(finalSchedule);
                setSuccessBanner(`Duration-sequenced timeline generated for ${fallbackSchedule.length} items (${scopeCategoryName} · ${scopeTypeName})!`);
            } catch (fallbackErr) {
                console.error(fallbackErr);
                setScheduleError('Timeline generation failed. Please verify stage configurations.');
            }
        } finally {
            setIsGenerating(false);
            setGenStatus('');
        }
    };

    const handleLoadRecommendedConfig = async () => {
        if (!state) return;
        await updateSettings({
            eventDays: ['Day 1', 'Day 2'],
            stages: ['Main Stage', 'Auditorium', 'Conference Hall'],
            timeSlots: ['09:00 AM', '11:30 AM', '02:00 PM', '04:00 PM', '06:00 PM']
        });
        setSuccessBanner('Standard festival dates, stages, and slots loaded!');
    };

    const handleDeleteEvent = async (ev: ScheduledEvent) => {
        setLastDeleted(ev);
        if (deleteScheduleEvent) {
            await deleteScheduleEvent(ev.id);
        } else {
            const next = (state?.schedule || []).filter(s => s.id !== ev.id);
            await setSchedule(next);
        }
        setConfirmDeleteId(null);
        setSuccessBanner(`Removed "${state?.items.find(i => i.id === ev.itemId)?.name || 'Event'}" from schedule.`);
    };

    const handleUndoDelete = async () => {
        if (!lastDeleted || !state) return;
        await addScheduleEvent(lastDeleted);
        setLastDeleted(null);
        setSuccessBanner('Restored event to schedule.');
    };

    const handleClearAllSchedule = async () => {
        if (clearSchedule) {
            await clearSchedule();
        } else {
            await setSchedule([]);
        }
        setShowClearAllModal(false);
        setSuccessBanner('Schedule timeline cleared.');
    };

    const handleManualAdd = async () => {
        if (!state) return;
        const { itemId, date, time, stage } = newEvent;
        if (!itemId || !date || !time || !stage) {
            setScheduleError('Please fill out Category, Item, Date, Time, and Stage.');
            return;
        }
        const item = state.items.find(i => i.id === itemId);
        await addScheduleEvent({
            id: `sch_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
            itemId,
            categoryId: item?.categoryId || '',
            date,
            time,
            stage
        });
        setNewEvent(prev => ({ ...prev, itemId: '' }));
        setSuccessBanner(`Added "${item?.name}" (${item?.duration || 30}m) to timeline.`);
    };

    const handleSaveEdit = async () => {
        if (!state || !editValues) return;
        const next = (state.schedule || []).map(ev => ev.id === editValues.id ? editValues : ev);
        await setSchedule(next);
        setEditingId(null);
        setSuccessBanner('Schedule entry updated.');
    };

    const handleQuickTogglePriority = async () => {
        await updateSettings({ scheduleDisplayPriority: isTimePrimary ? 'DATE_FIRST' : 'TIME_FIRST' });
    };

    if (!state) return <div className="p-10 text-center italic text-zinc-500">Synchronizing timeline...</div>;

    const selectCls = 'w-full appearance-none rounded-xl border border-[#E5DFD8] dark:border-zinc-700 bg-[#FAF8F6] dark:bg-zinc-900 py-2.5 pl-3.5 pr-9 text-xs sm:text-sm font-medium text-[#1C1917] dark:text-zinc-100 outline-none focus:bg-[#EEF4FF]/40 focus:border-[#385596] focus:ring-2 focus:ring-[#385596]/15 transition-all cursor-pointer truncate';
    const labelCls = 'block text-xs font-semibold text-[#57534E] dark:text-zinc-400 mb-1.5';

    // Card Renderer for Reuse Across Views
    const renderEventCard = (ev: ScheduledEvent) => {
        const isEditing = editingId === ev.id;
        const isConfirmingDelete = confirmDeleteId === ev.id;
        const item = (state.items || []).find(i => i.id === ev.itemId);
        const category = (state.categories || []).find(c => c.id === ev.categoryId);
        const catStyles = getCategoryColor(category?.name || '');
        const stageColor = getDynamicColor(ev.stage);
        const isOnStage = item?.performanceType === PerformanceType.ON_STAGE;
        const duration = (item?.duration && Number(item.duration) > 0) ? Number(item.duration) : 30;
        const startMins = parseTimeToMinutes(ev.time);
        const endMins = startMins + duration;
        const endTimeStr = formatMinutesToTime(endMins);

        return (
            <div
                key={ev.id}
                className={`group relative bg-white dark:bg-[#141416] rounded-2xl border transition-all duration-200 shadow-soft-card hover:shadow-[0_12px_30px_-10px_rgba(24,20,18,0.12)] flex flex-col justify-between ${isEditing ? 'border-[#385596] ring-2 ring-[#385596]/15' : isConfirmingDelete ? 'border-rose-500 ring-2 ring-rose-500/20' : 'border-[#EAE4DD] dark:border-zinc-800 hover:border-[#C7D8F5] dark:hover:border-blue-800/60'}`}
            >
                {isEditing && editValues ? (
                    <div className="p-4 sm:p-5 space-y-3">
                        <div className="flex justify-between items-center">
                            <span className="text-xs font-semibold text-[#385596] dark:text-blue-400">Editing Entry</span>
                            <div className="flex gap-1.5">
                                <button onClick={handleSaveEdit} className="p-1.5 bg-emerald-600 text-white rounded-lg shadow-xs hover:bg-emerald-700 transition-colors"><Check size={14} strokeWidth={2.5} /></button>
                                <button onClick={() => setEditingId(null)} className="p-1.5 bg-[#FAF6F2] dark:bg-zinc-800 text-stone-500 rounded-lg hover:bg-stone-200 transition-colors"><X size={14} strokeWidth={2.5} /></button>
                            </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2.5">
                            <div className="relative">
                                <select
                                    value={editValues.date || ''}
                                    onChange={e => setEditValues({ ...editValues, date: e.target.value })}
                                    className="w-full appearance-none py-2 pl-2.5 pr-7 bg-[#FAF8F6] dark:bg-zinc-900 border border-[#E5DFD8] dark:border-zinc-700 rounded-xl text-xs font-medium outline-none focus:border-[#385596]"
                                >
                                    {(state.settings.eventDays || []).map(d => <option key={d} value={d}>{d}</option>)}
                                </select>
                                <ChevronDown size={12} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 pointer-events-none" />
                            </div>
                            <div className="relative">
                                <input
                                    type="text"
                                    value={editValues.time || ''}
                                    onChange={e => setEditValues({ ...editValues, time: e.target.value })}
                                    placeholder="04:00 PM"
                                    className="w-full py-2 px-2.5 bg-[#FAF8F6] dark:bg-zinc-900 border border-[#E5DFD8] dark:border-zinc-700 rounded-xl text-xs font-medium outline-none focus:border-[#385596]"
                                />
                            </div>
                            <div className="relative col-span-2">
                                <select
                                    value={editValues.stage || ''}
                                    onChange={e => setEditValues({ ...editValues, stage: e.target.value })}
                                    className="w-full appearance-none py-2 pl-2.5 pr-7 bg-[#FAF8F6] dark:bg-zinc-900 border border-[#E5DFD8] dark:border-zinc-700 rounded-xl text-xs font-medium outline-none focus:border-[#385596]"
                                >
                                    {(state.settings.stages || []).map(s => <option key={s} value={s}>{s}</option>)}
                                </select>
                                <ChevronDown size={12} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 pointer-events-none" />
                            </div>
                        </div>
                    </div>
                ) : (
                    <>
                        <div className="p-4 sm:p-5 pb-3">
                            <div className="flex justify-between items-start gap-2 mb-3">
                                <div className="flex flex-col min-w-0">
                                    {isTimePrimary ? (
                                        <>
                                            <div className="flex items-baseline gap-1.5 flex-wrap">
                                                <span className="text-lg sm:text-xl font-bold text-[#1C1917] dark:text-white tracking-tight leading-none tabular-nums">
                                                    {ev.time}
                                                </span>
                                                <span className="text-xs font-medium text-[#78716C] dark:text-zinc-400 tabular-nums">
                                                    → {endTimeStr}
                                                </span>
                                            </div>
                                            <span className="text-xs font-medium text-[#6B645E] dark:text-zinc-400 mt-1 truncate">
                                                {ev.date}
                                            </span>
                                        </>
                                    ) : (
                                        <>
                                            <span className="text-base sm:text-lg font-bold text-[#1C1917] dark:text-white tracking-tight leading-none truncate">
                                                {ev.date}
                                            </span>
                                            <div className="flex items-baseline gap-1.5 mt-1 flex-wrap">
                                                <span className="text-xs sm:text-sm font-bold text-[#385596] dark:text-blue-400 tabular-nums">
                                                    {ev.time}
                                                </span>
                                                <span className="text-xs font-medium text-[#78716C] dark:text-zinc-400 tabular-nums">
                                                    → {endTimeStr}
                                                </span>
                                            </div>
                                        </>
                                    )}
                                </div>

                                <div className="flex items-center gap-1 shrink-0">
                                    {isConfirmingDelete ? (
                                        <div className="flex items-center gap-1 bg-rose-50 dark:bg-rose-950/60 p-1 rounded-full border border-rose-200 dark:border-rose-900 animate-in zoom-in-95">
                                            <button
                                                onClick={() => handleDeleteEvent(ev)}
                                                className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-full text-[11px] font-semibold transition-colors"
                                                title="Confirm Deletion"
                                            >
                                                Delete
                                            </button>
                                            <button
                                                onClick={() => setConfirmDeleteId(null)}
                                                className="p-1 text-stone-400 hover:text-stone-700 dark:hover:text-zinc-200 transition-colors"
                                                title="Cancel"
                                            >
                                                <X size={13} />
                                            </button>
                                        </div>
                                    ) : (
                                        <>
                                            <button
                                                onClick={() => { setEditingId(ev.id); setEditValues(ev); }}
                                                className="p-1.5 text-stone-400 hover:text-[#385596] hover:bg-[#EEF4FF] dark:hover:bg-zinc-800 rounded-full transition-all"
                                                title="Edit Event Schedule"
                                            >
                                                <Edit2 size={14} />
                                            </button>
                                            <button
                                                onClick={() => setConfirmDeleteId(ev.id)}
                                                className="p-1.5 text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-zinc-800 rounded-full transition-all"
                                                title="Delete Event from Schedule"
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        </>
                                    )}
                                </div>
                            </div>

                            <div className="space-y-2.5">
                                <h4 className="text-base font-bold text-[#1C1917] dark:text-white tracking-tight leading-snug line-clamp-2">
                                    {item?.name || 'Unassigned Item'}
                                </h4>
                                <div className="flex flex-wrap items-center gap-1.5">
                                    <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${catStyles}`}>
                                        {category?.name || 'General Zone'}
                                    </span>
                                    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${isOnStage ? 'bg-[#EEF4FF] text-[#385596] border-[#D4E2F7] dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800' : 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800'}`}>
                                        {isOnStage ? <Mic size={10} /> : <FileText size={10} />}
                                        {isOnStage ? 'On Stage' : 'Off Stage'}
                                    </span>
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800">
                                        <Timer size={10} />
                                        {duration}m
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div className="mt-auto px-4 sm:px-5 py-3 border-t border-[#F2EDE7] dark:border-zinc-800/80 flex items-center justify-between gap-2 bg-[#FAF6F2]/50 dark:bg-black/15 rounded-b-2xl">
                            <div className="flex items-center gap-1.5 min-w-0">
                                <MapPin size={13} className="shrink-0" style={{ color: stageColor }} />
                                <span className="text-xs font-semibold truncate" style={{ color: stageColor }}>
                                    {ev.stage}
                                </span>
                            </div>
                            <div className="text-xs font-medium text-[#6B645E] dark:text-zinc-400 shrink-0">
                                {ev.date}
                            </div>
                        </div>
                    </>
                )}
            </div>
        );
    };

    return (
        <div className="space-y-6 sm:space-y-10 animate-in fade-in duration-500 pb-24 relative">
            {/* Page Header */}
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
                <div>
                    <h2 className="text-3xl font-bold font-serif text-amazio-primary dark:text-rose-500 tracking-tight leading-tight">Event Schedule</h2>
                    <p className="text-sm text-[#6B645E] dark:text-zinc-400 mt-1">Duration-aware timeline management, categorized stage scheduling, and festival logistics.</p>
                </div>
                {lastDeleted && (
                    <button
                        onClick={handleUndoDelete}
                        className="flex items-center gap-2 px-4 py-2 bg-[#385596] text-white rounded-full text-xs font-medium shadow-xs hover:bg-[#2E467D] active:scale-95 transition-all"
                    >
                        <RotateCcw size={14} /> Undo Last Delete
                    </button>
                )}
            </div>

            {/* Notification Banners */}
            {successBanner && (
                <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs sm:text-sm font-bold flex items-center justify-between shadow-sm animate-in slide-in-from-top-2">
                    <div className="flex items-center gap-2.5">
                        <CheckCircle2 size={18} className="shrink-0 text-emerald-500" />
                        <span>{successBanner}</span>
                    </div>
                    <button onClick={() => setSuccessBanner('')} className="p-1 hover:bg-emerald-500/20 rounded-lg transition-colors"><X size={14} /></button>
                </div>
            )}

            {scheduleError && (
                <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs sm:text-sm font-bold flex items-center justify-between shadow-sm animate-in slide-in-from-top-2">
                    <div className="flex items-center gap-2.5">
                        <AlertTriangle size={18} className="shrink-0 text-rose-500" />
                        <span>{scheduleError}</span>
                    </div>
                    <button onClick={() => setScheduleError('')} className="p-1 hover:bg-rose-500/20 rounded-lg transition-colors"><X size={14} /></button>
                </div>
            )}

            {/* AI AUTO-SCHEDULER HERO SECTION */}
            <div className="bg-gradient-to-br from-amber-500/10 via-amber-500/5 to-transparent dark:bg-zinc-900/50 rounded-[1.5rem] sm:rounded-[2.5rem] border border-amber-500/30 p-6 sm:p-10 shadow-glass-light dark:shadow-2xl relative overflow-hidden">
                <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
                    <Sparkles size={140} className="text-amber-500" />
                </div>

                <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6 sm:gap-10 relative z-10">
                    <div className="max-w-2xl space-y-4">
                        <div>
                            <div className="flex items-center gap-2 mb-2">
                                <span className="px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest bg-amber-500 text-white shadow-sm flex items-center gap-1">
                                    <Zap size={10} fill="currentColor" /> Duration-Aware Intelligent Orchestrator
                                </span>
                            </div>
                            <SectionTitle title="Auto Timeline & AI Scheduler" icon={Sparkles} accentColor="amber" />
                            <p className="text-zinc-600 dark:text-zinc-400 text-xs sm:text-base leading-relaxed font-medium">
                                Mingles Sub Zone &amp; High Zone programmes evenly across competition days while keeping G-Zone intact, utilizing all updated time slots ({(state.settings.timeSlots || []).join(', ') || 'configured slots'}) and stages with zero simultaneous stage overlaps.
                            </p>
                        </div>

                        <div className="p-3.5 bg-amber-500/10 border border-amber-500/20 rounded-2xl flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5">
                                <div className="p-2 bg-amber-500 text-white rounded-xl shadow-sm">
                                    <SlidersHorizontal size={16} />
                                </div>
                                <div>
                                    <div className="text-[9px] font-black uppercase tracking-widest text-amber-700 dark:text-amber-300">Active Scheduling Scope &amp; Slots</div>
                                    <div className="text-xs sm:text-sm font-black text-zinc-800 dark:text-zinc-100 flex items-center gap-1.5 flex-wrap">
                                        <span className="text-indigo-600 dark:text-indigo-400">{scopeCategoryName}</span>
                                        <span className="text-zinc-400">•</span>
                                        <span className="text-emerald-600 dark:text-emerald-400">{scopeTypeName}</span>
                                        <span className="text-zinc-400">•</span>
                                        <span className="text-amber-600 dark:text-amber-400">{(state.settings.timeSlots || []).length} Active Slots</span>
                                        <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                                            {scopedItemsToGenerate.length} items targeted
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <div className="flex items-center gap-2 flex-wrap">
                                <div className="flex items-center bg-white dark:bg-zinc-800 p-1 rounded-xl border border-zinc-200 dark:border-zinc-700 shadow-sm shrink-0">
                                    <button
                                        onClick={() => setGenMode('REPLACE')}
                                        className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${genMode === 'REPLACE' ? 'bg-amber-500 text-white shadow' : 'text-zinc-400 hover:text-zinc-600'}`}
                                    >
                                        {newEvent.categoryId || newEvent.performanceType !== 'ALL' ? 'Replace Scope' : 'Replace All'}
                                    </button>
                                    <button
                                        onClick={() => setGenMode('APPEND')}
                                        className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${genMode === 'APPEND' ? 'bg-amber-500 text-white shadow' : 'text-zinc-400 hover:text-zinc-600'}`}
                                    >
                                        Append Unscheduled
                                    </button>
                                </div>
                            </div>
                        </div>

                        {((state.settings.eventDays || []).length === 0 || (state.settings.stages || []).length === 0) && (
                            <button
                                onClick={handleLoadRecommendedConfig}
                                className="px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider bg-white dark:bg-zinc-800 border border-amber-300 text-amber-700 dark:text-amber-400 hover:bg-amber-50 transition-all shadow-sm flex items-center gap-1.5"
                            >
                                <CheckSquare size={12} /> Auto-Load Default Venues &amp; Days
                            </button>
                        )}
                    </div>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full lg:w-auto shrink-0">
                        <button
                            onClick={handleAutoGenerateSchedule}
                            disabled={isGenerating || scopedItemsToGenerate.length === 0}
                            className={`w-full sm:w-auto px-6 py-4 sm:px-8 sm:py-5 rounded-2xl font-black uppercase tracking-widest text-xs sm:text-sm shadow-xl transition-all active:scale-95 flex items-center justify-center gap-2.5 ${isGenerating || scopedItemsToGenerate.length === 0 ? 'bg-zinc-200 dark:bg-zinc-800 text-zinc-400 cursor-not-allowed shadow-none' : 'bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white shadow-amber-500/25 ring-2 ring-amber-400/50'}`}
                        >
                            {isGenerating ? (
                                <>
                                    <RefreshCw className="animate-spin" size={18} />
                                    <span>{genStatus || 'Computing Timeline...'}</span>
                                </>
                            ) : (
                                <>
                                    <Sparkles size={18} />
                                    <span>
                                        {scopedItemsToGenerate.length === 0
                                            ? 'No Items In Scope'
                                            : `Schedule Scope (${scopedItemsToGenerate.length})`}
                                    </span>
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </div>

            {/* 1. QUICK EVENT DISPATCH & SCOPE FILTER */}
            <div className="bg-white dark:bg-[#141416] rounded-2xl border border-[#EAE4DD] dark:border-zinc-800 p-5 sm:p-6 shadow-soft-card">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-4 mb-5 border-b border-[#F2EDE7] dark:border-zinc-800">
                    <div>
                        <SectionTitle title="1. Manual Entry & Scope Filters" icon={Layers} accentColor="emerald" />
                        <p className="text-xs text-[#6B645E] dark:text-zinc-400 mt-1">Filter events by zone or stage type and add slots manually.</p>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-semibold text-[#6B645E] dark:text-zinc-400">Scope:</span>
                        <div className="inline-flex bg-[#FAF6F2] dark:bg-zinc-900 p-1 rounded-full border border-[#E5DFD8] dark:border-zinc-800">
                            <button
                                type="button"
                                onClick={() => setNewEvent(prev => ({ ...prev, performanceType: 'ALL', itemId: '' }))}
                                className={`px-3 py-1 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${newEvent.performanceType === 'ALL' ? 'bg-white dark:bg-zinc-800 text-[#385596] dark:text-blue-300 shadow-xs' : 'text-[#6B645E] dark:text-zinc-400 hover:text-[#1C1917] dark:hover:text-zinc-200'}`}
                            >
                                All
                            </button>
                            <button
                                type="button"
                                onClick={() => setNewEvent(prev => ({ ...prev, performanceType: PerformanceType.ON_STAGE, itemId: '' }))}
                                className={`px-3 py-1 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${newEvent.performanceType === PerformanceType.ON_STAGE ? 'bg-white dark:bg-zinc-800 text-[#385596] dark:text-blue-300 shadow-xs' : 'text-[#6B645E] dark:text-zinc-400 hover:text-[#1C1917] dark:hover:text-zinc-200'}`}
                            >
                                On Stage
                            </button>
                            <button
                                type="button"
                                onClick={() => setNewEvent(prev => ({ ...prev, performanceType: PerformanceType.OFF_STAGE, itemId: '' }))}
                                className={`px-3 py-1 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${newEvent.performanceType === PerformanceType.OFF_STAGE ? 'bg-white dark:bg-zinc-800 text-[#385596] dark:text-blue-300 shadow-xs' : 'text-[#6B645E] dark:text-zinc-400 hover:text-[#1C1917] dark:hover:text-zinc-200'}`}
                            >
                                Off Stage
                            </button>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4 items-end">
                    <div className="lg:col-span-4">
                        <label className={labelCls}>Category / Zone</label>
                        <div className="relative">
                            <select
                                value={newEvent.categoryId}
                                onChange={e => setNewEvent({ ...newEvent, categoryId: e.target.value, itemId: '' })}
                                className={selectCls}
                            >
                                <option value="">All Categories / Zones</option>
                                {(state.categories || []).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                            </select>
                            <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400 pointer-events-none" />
                        </div>
                    </div>

                    <div className="lg:col-span-3">
                        <label className={labelCls}>Stage Performance</label>
                        <div className="relative">
                            <select
                                value={newEvent.performanceType}
                                onChange={e => setNewEvent({ ...newEvent, performanceType: e.target.value as any, itemId: '' })}
                                className={selectCls}
                            >
                                <option value="ALL">All Types</option>
                                <option value={PerformanceType.ON_STAGE}>On Stage</option>
                                <option value={PerformanceType.OFF_STAGE}>Off Stage</option>
                            </select>
                            <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400 pointer-events-none" />
                        </div>
                    </div>

                    <div className="sm:col-span-2 lg:col-span-5">
                        <div className="flex justify-between items-center gap-2 mb-1.5">
                            <label className="text-xs font-semibold text-[#57534E] dark:text-zinc-400">Target Event ({availableItems.length})</label>
                            <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                                <input
                                    type="checkbox"
                                    checked={hideAlreadyScheduled}
                                    onChange={e => setHideAlreadyScheduled(e.target.checked)}
                                    className="rounded border-stone-300 h-3.5 w-3.5 accent-[#385596]"
                                />
                                <span className="text-xs font-medium text-[#6B645E] dark:text-zinc-400">Hide scheduled</span>
                            </label>
                        </div>
                        <div className="relative">
                            <select
                                value={newEvent.itemId}
                                onChange={e => setNewEvent({ ...newEvent, itemId: e.target.value })}
                                className={selectCls}
                            >
                                <option value="">-- Choose Event --</option>
                                {availableItems.map(i => (
                                    <option key={i.id} value={i.id}>
                                        {i.name} ({i.duration || 30}m · {i.performanceType === PerformanceType.ON_STAGE ? 'On-Stage' : 'Off-Stage'})
                                    </option>
                                ))}
                            </select>
                            <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400 pointer-events-none" />
                        </div>
                    </div>

                    <div className="lg:col-span-4">
                        <label className={labelCls}>Date</label>
                        <div className="relative">
                            <select
                                value={newEvent.date}
                                onChange={e => setNewEvent({ ...newEvent, date: e.target.value })}
                                className={selectCls}
                            >
                                <option value="">Select Date</option>
                                {(state.settings.eventDays || []).map(d => <option key={d} value={d}>{d}</option>)}
                            </select>
                            <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400 pointer-events-none" />
                        </div>
                    </div>

                    <div className="lg:col-span-3">
                        <label className={labelCls}>Time</label>
                        <div className="relative">
                            <select
                                value={newEvent.time}
                                onChange={e => setNewEvent({ ...newEvent, time: e.target.value })}
                                className={selectCls}
                            >
                                <option value="">Select Time</option>
                                {(state.settings.timeSlots || []).map(t => <option key={t} value={t}>{t}</option>)}
                            </select>
                            <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400 pointer-events-none" />
                        </div>
                    </div>

                    <div className="lg:col-span-3">
                        <label className={labelCls}>Stage / Venue</label>
                        <div className="relative">
                            <select
                                value={newEvent.stage}
                                onChange={e => setNewEvent({ ...newEvent, stage: e.target.value })}
                                className={selectCls}
                            >
                                <option value="">Select Stage</option>
                                {(state.settings.stages || []).map(s => <option key={s} value={s}>{s}</option>)}
                            </select>
                            <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400 pointer-events-none" />
                        </div>
                    </div>

                    <div className="sm:col-span-2 lg:col-span-2">
                        <button
                            type="button"
                            onClick={handleManualAdd}
                            title="Add Scheduled Event"
                            className="w-full h-[42px] px-4 bg-[#385596] hover:bg-[#2E467D] text-white rounded-xl flex items-center justify-center gap-1.5 text-xs sm:text-sm font-semibold shadow-xs transition-all active:scale-[0.99]"
                        >
                            <Plus size={16} strokeWidth={2.5} />
                            <span>Add Slot</span>
                        </button>
                    </div>
                </div>
            </div>

            {/* 2. SCHEDULED TIMELINE MATRIX WITH CATEGORIZATION TABS */}
            <div className="space-y-6">
                <div className="bg-white dark:bg-[#141416] rounded-2xl border border-[#EAE4DD] dark:border-zinc-800 p-5 sm:p-6 shadow-soft-card">
                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
                        <div>
                            <SectionTitle title="2. Scheduled Events Matrix" icon={ClipboardList} accentColor="indigo" />
                            <p className="text-[#6B645E] dark:text-zinc-400 text-xs sm:text-sm mt-1">
                                Sequenced timeline of events showing calculated start and end times based on item durations.
                            </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <div className="text-xs font-semibold text-[#44403C] dark:text-zinc-300 px-3 py-1.5 bg-[#FAF6F2] dark:bg-zinc-900 border border-[#EAE4DD] dark:border-zinc-800 rounded-full tabular-nums">
                                {filteredSchedule.length} Entries
                            </div>

                            <button
                                onClick={handleQuickTogglePriority}
                                className="flex items-center gap-1.5 px-3.5 py-1.5 bg-[#FAF8F6] dark:bg-zinc-900 border border-[#E5DFD8] dark:border-zinc-800 rounded-full text-xs font-semibold text-[#44403C] dark:text-zinc-300 hover:border-[#385596] hover:text-[#385596] transition-all whitespace-nowrap"
                            >
                                <ArrowRightLeft size={13} strokeWidth={2.2} />
                                <span>{isTimePrimary ? 'Time First' : 'Date First'}</span>
                            </button>

                            {(state.schedule || []).length > 0 && (
                                <button
                                    onClick={() => setShowClearAllModal(true)}
                                    className="flex items-center gap-1.5 px-3.5 py-1.5 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 rounded-full text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-100 transition-all whitespace-nowrap"
                                >
                                    <Trash2 size={13} />
                                    <span>Clear All</span>
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Categorization Toolbar */}
                    <div className="mt-4 pt-4 border-t border-[#F2EDE7] dark:border-zinc-800 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex flex-wrap items-center gap-1 bg-[#FAF6F2] dark:bg-zinc-900 p-1 rounded-2xl sm:rounded-full border border-[#E5DFD8] dark:border-zinc-800">
                                <button
                                    onClick={() => setGroupingMode('CATEGORY')}
                                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${groupingMode === 'CATEGORY' ? 'bg-white dark:bg-zinc-800 text-[#385596] dark:text-blue-300 shadow-xs' : 'text-[#6B645E] dark:text-zinc-400 hover:text-[#1C1917] dark:hover:text-zinc-200'}`}
                                    title="Categorize by Zones / Categories"
                                >
                                    <FolderTree size={13} />
                                    <span>By Zones</span>
                                </button>
                                <button
                                    onClick={() => setGroupingMode('STAGE_TYPE')}
                                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${groupingMode === 'STAGE_TYPE' ? 'bg-white dark:bg-zinc-800 text-[#385596] dark:text-blue-300 shadow-xs' : 'text-[#6B645E] dark:text-zinc-400 hover:text-[#1C1917] dark:hover:text-zinc-200'}`}
                                    title="Categorize by On Stage vs Off Stage"
                                >
                                    <Split size={13} />
                                    <span>On/Off Stage</span>
                                </button>
                                <button
                                    onClick={() => setGroupingMode('STAGE_VENUE')}
                                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${groupingMode === 'STAGE_VENUE' ? 'bg-white dark:bg-zinc-800 text-[#385596] dark:text-blue-300 shadow-xs' : 'text-[#6B645E] dark:text-zinc-400 hover:text-[#1C1917] dark:hover:text-zinc-200'}`}
                                    title="Categorize by Stage Venues"
                                >
                                    <Building2 size={13} />
                                    <span>By Venue</span>
                                </button>
                                <button
                                    onClick={() => setGroupingMode('FLAT')}
                                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${groupingMode === 'FLAT' ? 'bg-white dark:bg-zinc-800 text-[#385596] dark:text-blue-300 shadow-xs' : 'text-[#6B645E] dark:text-zinc-400 hover:text-[#1C1917] dark:hover:text-zinc-200'}`}
                                    title="Unified Timeline View"
                                >
                                    <LayoutGrid size={13} />
                                    <span>All</span>
                                </button>
                            </div>

                            <div className="flex flex-wrap items-center gap-1 bg-[#FAF6F2] dark:bg-zinc-900 p-1 rounded-full border border-[#E5DFD8] dark:border-zinc-800">
                                <button
                                    onClick={() => setStageTypeTab('ALL')}
                                    className={`px-3 py-1 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${stageTypeTab === 'ALL' ? 'bg-white dark:bg-zinc-800 text-[#385596] dark:text-blue-300 shadow-xs' : 'text-[#6B645E] dark:text-zinc-400'}`}
                                >
                                    Both Types
                                </button>
                                <button
                                    onClick={() => setStageTypeTab(PerformanceType.ON_STAGE)}
                                    className={`px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1 transition-all whitespace-nowrap ${stageTypeTab === PerformanceType.ON_STAGE ? 'bg-white dark:bg-zinc-800 text-[#385596] dark:text-blue-300 shadow-xs' : 'text-[#6B645E] dark:text-zinc-400'}`}
                                >
                                    <Mic size={11} /> On Stage
                                </button>
                                <button
                                    onClick={() => setStageTypeTab(PerformanceType.OFF_STAGE)}
                                    className={`px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1 transition-all whitespace-nowrap ${stageTypeTab === PerformanceType.OFF_STAGE ? 'bg-white dark:bg-zinc-800 text-emerald-700 dark:text-emerald-300 shadow-xs' : 'text-[#6B645E] dark:text-zinc-400'}`}
                                >
                                    <FileText size={11} /> Off Stage
                                </button>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-semibold text-[#78716C] dark:text-zinc-400 flex items-center gap-1 mr-1">
                                <Filter size={12} /> Zones:
                            </span>
                            <button
                                onClick={() => setSelectedZoneTab('ALL')}
                                className={`px-3 py-1 rounded-full text-xs font-semibold border transition-all whitespace-nowrap ${selectedZoneTab === 'ALL' ? 'bg-[#385596] text-white border-[#385596] shadow-xs' : 'bg-[#FAF8F6] dark:bg-zinc-900 text-[#57534E] dark:text-zinc-400 border-[#E5DFD8] dark:border-zinc-800 hover:border-[#385596]/40'}`}
                            >
                                All Zones
                            </button>
                            {(state.categories || []).map(cat => (
                                <button
                                    key={cat.id}
                                    onClick={() => setSelectedZoneTab(cat.id)}
                                    className={`px-3 py-1 rounded-full text-xs font-semibold border transition-all whitespace-nowrap ${selectedZoneTab === cat.id ? 'bg-[#385596] text-white border-[#385596] shadow-xs' : 'bg-[#FAF8F6] dark:bg-zinc-900 text-[#57534E] dark:text-zinc-400 border-[#E5DFD8] dark:border-zinc-800 hover:border-[#385596]/40'}`}
                                >
                                    {cat.name}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                {/* CATEGORIZED SCHEDULE GRID DISPLAY */}
                {filteredSchedule.length === 0 ? (
                    <div className="py-16 text-center rounded-2xl border-2 border-dashed border-[#EAE4DD] dark:border-zinc-800 bg-white/60 dark:bg-zinc-900/30">
                        <CalendarIcon size={36} className="mx-auto text-stone-300 dark:text-zinc-700 mb-3" />
                        <h4 className="text-sm font-bold text-[#44403C] dark:text-zinc-300">No Scheduled Events In Current View</h4>
                        <p className="text-xs text-[#6B645E] dark:text-zinc-400 mt-1">Adjust your filters or use the Auto Timeline button to generate events.</p>
                    </div>
                ) : groupingMode === 'CATEGORY' ? (
                    <div className="space-y-6 animate-in fade-in duration-300">
                        {scheduleGroupedByCategory.map(group => {
                            const catColor = getCategoryColor(group.category?.name || '');
                            return (
                                <div key={group.category.id} className="bg-white dark:bg-[#141416] rounded-2xl border border-[#EAE4DD] dark:border-zinc-800 p-5 sm:p-6 space-y-4 shadow-soft-card">
                                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-3.5 border-b border-[#F2EDE7] dark:border-zinc-800">
                                        <div className="flex items-center flex-wrap gap-2.5">
                                            <div className="h-4 w-1.5 rounded-full bg-[#385596]"></div>
                                            <h3 className="text-lg sm:text-xl font-bold font-serif text-amazio-primary dark:text-rose-500 tracking-tight">{group.category.name}</h3>
                                            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${catColor}`}>
                                                Zone Group
                                            </span>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="px-2.5 py-1 rounded-full bg-[#EEF4FF] dark:bg-blue-950/40 text-[#385596] dark:text-blue-300 text-xs font-semibold border border-[#D4E2F7] dark:border-blue-900/50 flex items-center gap-1">
                                                <Mic size={12} /> {group.onStageCount} On Stage
                                            </span>
                                            <span className="px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-semibold border border-emerald-200 dark:border-emerald-900/50 flex items-center gap-1">
                                                <FileText size={12} /> {group.offStageCount} Off Stage
                                            </span>
                                            <span className="px-2.5 py-1 rounded-full bg-[#FAF6F2] dark:bg-zinc-800 text-[#44403C] dark:text-zinc-300 text-xs font-semibold border border-[#EAE4DD] dark:border-zinc-700">
                                                {group.events.length} Total
                                            </span>
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-1">
                                        {group.events.map(ev => renderEventCard(ev))}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                ) : groupingMode === 'STAGE_TYPE' ? (
                    <div className="space-y-8 animate-in fade-in duration-300">
                        <div className="bg-white dark:bg-[#141416] rounded-2xl border border-[#D4E2F7] dark:border-blue-900/40 p-5 sm:p-6 space-y-4 shadow-soft-card">
                            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-3.5 border-b border-[#F2EDE7] dark:border-zinc-800">
                                <div className="flex items-center gap-3">
                                    <div className="p-2.5 bg-[#385596] text-white rounded-xl shadow-xs">
                                        <Mic size={18} />
                                    </div>
                                    <div>
                                        <h3 className="text-lg sm:text-xl font-bold font-serif text-amazio-primary dark:text-rose-500 tracking-tight">On-Stage Competitions</h3>
                                        <p className="text-xs text-[#6B645E] dark:text-zinc-400">Stage presentations, elocutions, dramatics, songs, and main venue items.</p>
                                    </div>
                                </div>
                                <span className="px-3 py-1 rounded-full bg-[#EEF4FF] dark:bg-[#385596]/30 text-[#385596] dark:text-blue-300 text-xs font-semibold border border-[#D4E2F7] dark:border-blue-800/50 shrink-0">
                                    {scheduleGroupedByStageType.onStage.length} Events
                                </span>
                            </div>
                            {scheduleGroupedByStageType.onStage.length === 0 ? (
                                <p className="text-xs text-stone-400 py-6 text-center">No on-stage events scheduled.</p>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-1">
                                    {scheduleGroupedByStageType.onStage.map(ev => renderEventCard(ev))}
                                </div>
                            )}
                        </div>

                        <div className="bg-white dark:bg-[#141416] rounded-2xl border border-emerald-200/80 dark:border-emerald-900/40 p-5 sm:p-6 space-y-4 shadow-soft-card">
                            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-3.5 border-b border-[#F2EDE7] dark:border-zinc-800">
                                <div className="flex items-center gap-3">
                                    <div className="p-2.5 bg-emerald-600 text-white rounded-xl shadow-xs">
                                        <FileText size={18} />
                                    </div>
                                    <div>
                                        <h3 className="text-lg sm:text-xl font-bold font-serif text-amazio-primary dark:text-rose-500 tracking-tight">Off-Stage Competitions</h3>
                                        <p className="text-xs text-[#6B645E] dark:text-zinc-400">Written competitions, arts, calligraphy, and hall assignments.</p>
                                    </div>
                                </div>
                                <span className="px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-semibold border border-emerald-200 dark:border-emerald-800/50 shrink-0">
                                    {scheduleGroupedByStageType.offStage.length} Events
                                </span>
                            </div>
                            {scheduleGroupedByStageType.offStage.length === 0 ? (
                                <p className="text-xs text-stone-400 py-6 text-center">No off-stage events scheduled.</p>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-1">
                                    {scheduleGroupedByStageType.offStage.map(ev => renderEventCard(ev))}
                                </div>
                            )}
                        </div>
                    </div>
                ) : groupingMode === 'STAGE_VENUE' ? (
                    <div className="space-y-6 animate-in fade-in duration-300">
                        {scheduleGroupedByVenue.map(group => {
                            const stageColor = getDynamicColor(group.venue);
                            return (
                                <div key={group.venue} className="bg-white dark:bg-[#141416] rounded-2xl border border-[#EAE4DD] dark:border-zinc-800 p-5 sm:p-6 space-y-4 shadow-soft-card">
                                    <div className="flex justify-between items-center gap-3 pb-3.5 border-b border-[#F2EDE7] dark:border-zinc-800">
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            <MapPin size={18} className="shrink-0" style={{ color: stageColor }} />
                                            <h3 className="text-lg sm:text-xl font-bold font-serif text-amazio-primary dark:text-rose-500 tracking-tight truncate">{group.venue}</h3>
                                        </div>
                                        <span className="px-3 py-1 rounded-full bg-[#FAF6F2] dark:bg-zinc-800 text-[#44403C] dark:text-zinc-300 text-xs font-semibold border border-[#EAE4DD] dark:border-zinc-700 shrink-0">
                                            {group.events.length} Events
                                        </span>
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-1">
                                        {group.events.map(ev => renderEventCard(ev))}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 animate-in fade-in duration-300">
                        {filteredSchedule.map(ev => renderEventCard(ev))}
                    </div>
                )}
            </div>

            {/* 3. INFRASTRUCTURE MATRIX */}
            <div className="bg-white/60 dark:bg-zinc-900/60 rounded-[1.5rem] sm:rounded-[2.5rem] border border-amazio-primary/5 dark:border-white/5 p-4 sm:p-8 shadow-glass-light dark:shadow-2xl">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-4">
                    <SectionTitle title="3. Stage & Timeline Configuration" icon={Settings2} />
                    <button
                        onClick={handleLoadRecommendedConfig}
                        className="text-[10px] font-black uppercase tracking-wider text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 flex items-center gap-1"
                    >
                        <RotateCcw size={12} /> Reset to Recommended Defaults
                    </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-10 items-start">
                    <ChipInput
                        label="Competition Days"
                        description="Define the festival dates (e.g. Day 1, Day 2)."
                        values={state.settings.eventDays || []}
                        onChange={(v) => updateSettings({ eventDays: v })}
                        icon={CalendarIcon}
                        colorScheme="indigo"
                    />
                    <ChipInput
                        label="Stages & Venues"
                        description="Map performance areas (e.g. Main Stage, Hall A)."
                        values={state.settings.stages || []}
                        onChange={(v) => updateSettings({ stages: v })}
                        icon={MapPin}
                        colorScheme="emerald"
                    />
                    <ChipInput
                        label="Standard Slots / Starting Times"
                        description="Time periods or session starting anchors (e.g. 09:00 AM, 04:00 PM)."
                        values={state.settings.timeSlots || []}
                        onChange={(v) => updateSettings({ timeSlots: v })}
                        icon={Clock}
                        colorScheme="amber"
                    />
                </div>

                <div className="mt-8 pt-8 border-t border-zinc-100 dark:border-white/5">
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 sm:p-6 bg-zinc-50/50 dark:bg-black/20 rounded-[2rem] border border-zinc-100 dark:border-white/5">
                        <div className="flex items-center gap-4">
                            <div className="p-3 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 rounded-2xl">
                                <Layout size={24} />
                            </div>
                            <div>
                                <h4 className="text-sm sm:text-base font-black uppercase tracking-tight text-amazio-primary dark:text-white">Primary Display Identity</h4>
                                <p className="text-[10px] sm:text-xs font-medium text-zinc-500 dark:text-zinc-400">Toggle whether Time or Date is shown most prominently on schedule cards.</p>
                            </div>
                        </div>
                        <div className="flex bg-white dark:bg-zinc-900 p-1.5 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-sm shrink-0">
                            <button
                                onClick={() => updateSettings({ scheduleDisplayPriority: 'TIME_FIRST' })}
                                className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${isTimePrimary ? 'bg-indigo-600 text-white shadow-lg' : 'text-zinc-400 hover:text-zinc-600'}`}
                            >
                                Time First
                            </button>
                            <button
                                onClick={() => updateSettings({ scheduleDisplayPriority: 'DATE_FIRST' })}
                                className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${!isTimePrimary ? 'bg-indigo-600 text-white shadow-lg' : 'text-zinc-400 hover:text-zinc-600'}`}
                            >
                                Date First
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {showClearAllModal && (
                <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
                    <div className="bg-white dark:bg-zinc-900 w-full max-w-md rounded-[2rem] shadow-2xl border border-zinc-200 dark:border-zinc-800 p-6 sm:p-8 space-y-6 animate-in zoom-in-95 duration-200">
                        <div className="flex items-center gap-3 text-rose-500">
                            <div className="p-3 bg-rose-50 dark:bg-rose-950/40 rounded-2xl">
                                <ShieldAlert size={28} />
                            </div>
                            <div>
                                <h3 className="text-lg font-black uppercase tracking-tight text-amazio-primary dark:text-rose-500">Clear Schedule Timeline?</h3>
                                <p className="text-xs text-zinc-500">This will remove all {state.schedule?.length || 0} scheduled events.</p>
                            </div>
                        </div>

                        <p className="text-xs text-zinc-600 dark:text-zinc-400 font-medium leading-relaxed">
                            Are you sure you want to remove all events from the schedule timeline? You can regenerate them anytime using the Auto Timeline button.
                        </p>

                        <div className="flex items-center justify-end gap-3 pt-2">
                            <button
                                onClick={() => setShowClearAllModal(false)}
                                className="px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleClearAllSchedule}
                                className="px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider bg-rose-600 hover:bg-rose-700 text-white shadow-lg shadow-rose-600/20 transition-all active:scale-95"
                            >
                                Clear All
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default SchedulePage;
