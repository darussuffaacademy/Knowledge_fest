import {
  Activity, ArrowRight, Award, BookOpen, Calendar, CheckCircle2, ChevronDown,
  ChevronUp, Clock, Flag, FolderKanban, Gavel, Layers, ListChecks, MapPin,
  Monitor, Radio, Sparkles, Trophy, Users, Volume2, VolumeX, AlertCircle
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import Card from '../components/Card';
import { TABS } from '../constants';
import { useFirebase } from '../hooks/useFirebase';
import { PerformanceType, Result, ResultStatus, UserRole } from '../types';

interface DashboardPageProps {
  setActiveTab: (tab: string) => void;
  theme: string;
}

const parseTimeToMinutes = (timeStr?: string): number => {
  if (!timeStr) return 540;
  const trimmed = timeStr.trim().toUpperCase();
  const match12 = trimmed.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (match12) {
    let h = parseInt(match12[1], 10);
    const m = parseInt(match12[2], 10);
    const period = match12[3].toUpperCase();
    if (period === 'PM' && h < 12) h += 12;
    if (period === 'AM' && h === 12) h = 0;
    return h * 60 + m;
  }
  const match24 = trimmed.match(/^(\d{1,2}):(\d{2})$/);
  if (match24) {
    const h = parseInt(match24[1], 10);
    const m = parseInt(match24[2], 10);
    return h * 60 + m;
  }
  return 540;
};

const StatCard: React.FC<{
  icon: React.ElementType;
  title: string;
  value: string | number;
  colorClass: string;
  onClick?: () => void;
  delay?: number;
}> = ({ icon: Icon, title, value, colorClass, onClick, delay = 0 }) => (
  <div
    onClick={onClick}
    className="relative group p-4 sm:p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-[#EAE4DD] dark:border-zinc-800 hover:border-[#C7D8F5] dark:hover:border-blue-800 shadow-soft-card transition-all duration-200 cursor-pointer overflow-hidden animate-in fade-in slide-in-from-bottom-4 fill-mode-backwards"
    style={{ animationDelay: `${delay}ms` }}
  >
    <div className="relative z-10 flex flex-col h-full justify-between">
      <div className="flex justify-between items-start mb-3">
        <div className={`p-2.5 rounded-xl bg-[#FAF6F2] dark:bg-zinc-800 border border-[#EAE4DD] dark:border-zinc-700 transition-all duration-200 ${colorClass.replace('bg-', 'text-').replace('-500', '-600')} dark:${colorClass.replace('bg-', 'text-').replace('-500', '-400')}`}>
          <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
        </div>
        <div className="opacity-0 group-hover:opacity-100 transition-opacity text-stone-400">
          <ArrowRight size={14} />
        </div>
      </div>
      <div>
        <p className="text-2xl sm:text-3xl font-bold text-[#1C1917] dark:text-zinc-100 tracking-tight mb-0.5 tabular-nums transition-colors">{value}</p>
        <p className="text-xs font-medium text-[#6B645E] dark:text-zinc-400">{title}</p>
      </div>
    </div>
  </div>
);

const STATUS_PILL: Record<string, string> = {
  Active: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800',
  Draft: 'bg-stone-100 text-stone-700 border-stone-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700',
  Paused: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800',
  Completed: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800',
  Archived: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800',
};

const DashboardPage: React.FC<DashboardPageProps> = ({ setActiveTab, theme }) => {
  const { state, currentUser, activeProgramme, hasPermission } = useFirebase();

  const logoUrl = useMemo(() => {
    if (!state?.settings.branding) return null;
    const isDark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    const { typographyUrl, typographyUrlLight, typographyUrlDark } = state.settings.branding;
    if (isDark) return typographyUrlDark || typographyUrl;
    return typographyUrlLight || typographyUrl;
  }, [state?.settings.branding, theme]);

  const hasJudgeAccess = useMemo(() => {
    if (!state || !currentUser || currentUser.role !== UserRole.JUDGE || !currentUser.judgeId) return () => true;
    const assignments = state.judgeAssignments || [];
    const myItemIds = new Set(assignments.filter(a => (a.judgeIds || []).includes(currentUser.judgeId!)).map(a => a.itemId));
    return (itemId: string) => myItemIds.has(itemId);
  }, [state?.judgeAssignments, currentUser]);

  const [selectedDay, setSelectedDay] = useState<string>('ALL');
  const [showAllTimeline, setShowAllTimeline] = useState(false);

  const timelineData = useMemo(() => {
    if (!state) return { events: [], days: [] as string[], activeDay: 'ALL', declaredCount: 0, upNextId: null as string | null };

    const itemsMap = new Map((state.items || []).map(i => [i.id, i]));
    const catsMap = new Map((state.categories || []).map(c => [c.id, c]));
    const resultsMap = new Map<string, Result>((state.results || []).map(r => [`${r.itemId}::${r.categoryId}`, r]));
    const eventDays = state.settings?.eventDays || [];

    const sorted = (state.schedule || [])
      .filter(s => hasJudgeAccess(s.itemId))
      .slice()
      .sort((a, b) => {
        const idxA = eventDays.indexOf(a.date);
        const idxB = eventDays.indexOf(b.date);
        if (idxA !== idxB) {
          if (idxA === -1) return 1;
          if (idxB === -1) return -1;
          return idxA - idxB;
        }
        const cmpDate = (a.date || '').localeCompare(b.date || '');
        if (cmpDate !== 0) return cmpDate;
        return parseTimeToMinutes(a.time) - parseTimeToMinutes(b.time);
      });

    const days: string[] = [];
    const seenDays = new Set<string>();
    const enriched = sorted.map(ev => {
      if (ev.date && !seenDays.has(ev.date)) {
        seenDays.add(ev.date);
        days.push(ev.date);
      }
      const item = itemsMap.get(ev.itemId);
      const category = catsMap.get(ev.categoryId);
      const result = resultsMap.get(`${ev.itemId}::${ev.categoryId}`);
      return {
        ...ev,
        item,
        category,
        resultStatus: result?.status ?? ResultStatus.NOT_UPLOADED
      };
    });

    const activeDay = selectedDay !== 'ALL' && days.includes(selectedDay) ? selectedDay : 'ALL';
    const events = activeDay === 'ALL' ? enriched : enriched.filter(e => e.date === activeDay);
    const declaredCount = events.filter(e => e.resultStatus === ResultStatus.DECLARED).length;
    const upNext = events.find(e => e.resultStatus !== ResultStatus.DECLARED);

    return {
      events,
      days,
      activeDay,
      declaredCount,
      upNextId: upNext?.id ?? null
    };
  }, [state, hasJudgeAccess, selectedDay]);

  const visibleEvents = useMemo(
    () => (showAllTimeline ? timelineData.events : timelineData.events.slice(0, 6)),
    [timelineData.events, showAllTimeline]
  );

  const recentResult = useMemo(() => {
    if (!state) return null;
    const validDeclaredResults = (state.results || []).filter(r => r.status === ResultStatus.DECLARED && hasJudgeAccess(r.itemId));
    const lastDeclared = validDeclaredResults[validDeclaredResults.length - 1];
    if (!lastDeclared) return null;
    const item = (state.items || []).find(i => i.id === lastDeclared.itemId);
    const category = (state.categories || []).find(c => c.id === lastDeclared.categoryId);
    if (!item || !category) return null;
    const winners = (lastDeclared.winners || []).slice().sort((a, b) => (a.position || 99) - (b.position || 99)).slice(0, 5).map(winner => {
      const p = (state.participants || []).find(part => part.id === winner.participantId);
      const t = p ? (state.teams || []).find(tm => tm.id === p.teamId) : null;
      return { ...winner, participantName: p?.name || 'N/A', teamName: t?.name || 'N/A' };
    });
    return { itemName: item.name, categoryName: category.name, winners };
  }, [state, hasJudgeAccess]);

  const stats = useMemo(() => {
    if (!state) {
      return {
        participants: 0,
        teams: 0,
        categories: 0,
        items: 0,
        enrollments: 0,
        judges: 0,
        scheduledEvents: 0,
        pendingJudgements: 0,
        resultsDeclared: 0,
      };
    }
    const visibleItems = (state.items || []).filter(i => hasJudgeAccess(i.id));
    const activeItemIds = new Set(visibleItems.map(i => i.id));
    const declaredCount = (state.results || []).filter(
      r => r.status === ResultStatus.DECLARED && activeItemIds.has(r.itemId)
    ).length;
    const enrollments = (state.participants || []).reduce(
      (sum, p) => sum + (p.itemIds?.length || 0),
      0
    );
    const scheduledEvents = (state.schedule || []).filter(s => hasJudgeAccess(s.itemId)).length;
    const pendingJudgements = Math.max(0, visibleItems.length - declaredCount);

    return {
      participants: (state.participants || []).length,
      teams: (state.teams || []).length,
      categories: (state.categories || []).length,
      items: visibleItems.length,
      enrollments,
      judges: (state.judges || []).length,
      scheduledEvents,
      pendingJudgements,
      resultsDeclared: declaredCount,
    };
  }, [state, hasJudgeAccess]);

  const programmeActivity = useMemo(
    () => (activeProgramme?.activityHistory || []).slice(0, 6),
    [activeProgramme]
  );

  const navigateIfAllowed = (tab: string) => {
    if (hasPermission(tab)) setActiveTab(tab);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-24 max-w-5xl mx-auto">
      {/* Programme Status & Hero Card */}
      <div className="relative w-full rounded-2xl bg-white dark:bg-zinc-900 border border-[#EAE4DD] dark:border-zinc-800 shadow-soft-card overflow-hidden">
        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 items-center p-6 sm:p-10 gap-8">
          <div className="lg:col-span-7 flex flex-col items-start gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-2 px-3 py-1 bg-[#FAF6F2] dark:bg-zinc-800/80 rounded-full border border-[#E5DFD8] dark:border-zinc-700">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
                <span className="text-[11px] font-medium text-[#44403C] dark:text-zinc-300">
                  {activeProgramme ? activeProgramme.name : 'Workspace Operational'}
                </span>
              </div>
              {activeProgramme && (
                <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-semibold border ${STATUS_PILL[activeProgramme.status] || STATUS_PILL.Active}`}>
                  <FolderKanban size={11} /> {activeProgramme.status} · Ed. {activeProgramme.editionNumber} ({activeProgramme.editionYear})
                </span>
              )}
            </div>
            <div className="py-1">
              {logoUrl ? (
                <img src={logoUrl} alt={state?.settings.heading} className="h-auto max-h-20 sm:max-h-32 w-auto object-contain" />
              ) : (
                <h1 className="text-4xl sm:text-6xl font-black font-serif tracking-tight leading-tight text-amazio-primary dark:text-rose-500">
                  {state?.settings.heading || activeProgramme?.name || 'AMAZIO 2026'}
                </h1>
              )}
            </div>
            <p className="text-sm sm:text-base text-[#6B645E] dark:text-zinc-400 max-w-xl">{state?.settings.description || 'The official management terminal.'}</p>
            <div className="mt-2 flex flex-wrap gap-3">
              {hasPermission(TABS.SCHEDULE) && (
                <button onClick={() => setActiveTab(TABS.SCHEDULE)} className="flex items-center gap-2 px-5 py-2.5 bg-[#385596] hover:bg-[#2E467D] text-white font-medium rounded-full shadow-xs transition-all text-xs sm:text-sm">
                  Programme Timeline <ArrowRight size={14} />
                </button>
              )}
              {hasPermission(TABS.PROJECTOR) && (
                <button onClick={() => setActiveTab(TABS.PROJECTOR)} className="flex items-center gap-2 px-5 py-2.5 bg-[#FAF8F6] dark:bg-zinc-800 text-[#1C1917] dark:text-zinc-100 border border-[#E5DFD8] dark:border-zinc-700 hover:bg-[#F2EDE7] dark:hover:bg-zinc-700 font-medium rounded-full transition-all text-xs sm:text-sm">
                  Projector Mode <Monitor size={14} />
                </button>
              )}
            </div>
          </div>
          <div className="lg:col-span-5 flex justify-center lg:justify-end">
            <div className="relative group cursor-default">
              <div className="relative w-36 h-36 sm:w-52 sm:h-52 rounded-2xl border border-[#EAE4DD] dark:border-zinc-800 bg-[#FAF6F2] dark:bg-zinc-900/40 flex flex-col items-center justify-center">
                <p className="text-xs font-medium text-[#6B645E] mb-1">Programme Items</p>
                <p className="text-5xl sm:text-7xl font-bold text-[#1C1917] dark:text-zinc-100 leading-none tracking-tight tabular-nums">{stats.items}</p>
                <div className="absolute -bottom-2 -right-2 w-10 h-10 sm:w-12 sm:h-12 bg-[#385596] text-white rounded-full flex items-center justify-center shadow-sm"><Activity size={20} strokeWidth={2} /></div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Programme-Scoped Metrics Grid (All 9 numerical KPIs + Activity Panel below) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5 sm:gap-4">
        <StatCard icon={Users} title="Participants" value={stats.participants} colorClass="bg-emerald-500" onClick={() => navigateIfAllowed(TABS.DATA_ENTRY)} />
        <StatCard icon={Flag} title="Teams" value={stats.teams} colorClass="bg-indigo-600" onClick={() => navigateIfAllowed(TABS.TEAMS_CATEGORIES)} delay={50} />
        <StatCard icon={Layers} title="Categories" value={stats.categories} colorClass="bg-sky-500" onClick={() => navigateIfAllowed(TABS.TEAMS_CATEGORIES)} delay={100} />
        <StatCard icon={BookOpen} title="Items" value={stats.items} colorClass="bg-amber-500" onClick={() => navigateIfAllowed(TABS.ITEMS)} delay={150} />
        <StatCard icon={ListChecks} title="Enrollments" value={stats.enrollments} colorClass="bg-teal-500" onClick={() => navigateIfAllowed(TABS.DATA_ENTRY)} delay={200} />
        <StatCard icon={Gavel} title="Judges" value={stats.judges} colorClass="bg-violet-500" onClick={() => navigateIfAllowed(TABS.JUDGES_MANAGEMENT)} delay={250} />
        <StatCard icon={Calendar} title="Scheduled Events" value={stats.scheduledEvents} colorClass="bg-blue-500" onClick={() => navigateIfAllowed(TABS.SCHEDULE)} delay={300} />
        <StatCard icon={AlertCircle} title="Pending Judgements" value={stats.pendingJudgements} colorClass="bg-orange-500" onClick={() => navigateIfAllowed(TABS.SCORING_RESULTS)} delay={350} />
        <StatCard icon={Trophy} title="Declared Results" value={stats.resultsDeclared} colorClass="bg-rose-500" onClick={() => navigateIfAllowed(TABS.SCORING_RESULTS)} delay={400} />
        <StatCard icon={Sparkles} title="Completion" value={stats.items > 0 ? `${Math.round((stats.resultsDeclared / stats.items) * 100)}%` : '0%'} colorClass="bg-emerald-600" onClick={() => navigateIfAllowed(TABS.POINTS)} delay={450} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
        <div className="lg:col-span-8">
          <Card
            title="Program Timeline"
            action={
              hasPermission(TABS.SCHEDULE) ? (
                <button
                  onClick={() => setActiveTab(TABS.SCHEDULE)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#EEF4FF] hover:bg-[#E0EBFF] dark:bg-[#385596]/25 dark:hover:bg-[#385596]/40 text-[#385596] dark:text-blue-300 text-xs font-semibold transition-colors"
                >
                  Full Schedule <ArrowRight size={13} />
                </button>
              ) : undefined
            }
          >
            {timelineData.events.length > 0 ? (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#F2EDE7] dark:border-zinc-800/80">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {timelineData.days.length > 1 ? (
                      <>
                        <button
                          type="button"
                          onClick={() => { setSelectedDay('ALL'); setShowAllTimeline(false); }}
                          className={`px-3 py-1 rounded-full text-xs font-semibold transition-all ${timelineData.activeDay === 'ALL' ? 'bg-[#385596] text-white shadow-xs' : 'bg-[#FAF6F2] dark:bg-zinc-800 text-[#6B645E] dark:text-zinc-400 hover:text-[#1C1917] dark:hover:text-zinc-200 border border-[#EAE4DD] dark:border-zinc-700'}`}
                        >
                          All Days
                        </button>
                        {timelineData.days.map(day => (
                          <button
                            key={day}
                            type="button"
                            onClick={() => { setSelectedDay(day); setShowAllTimeline(false); }}
                            className={`px-3 py-1 rounded-full text-xs font-semibold transition-all ${timelineData.activeDay === day ? 'bg-[#385596] text-white shadow-xs' : 'bg-[#FAF6F2] dark:bg-zinc-800 text-[#6B645E] dark:text-zinc-400 hover:text-[#1C1917] dark:hover:text-zinc-200 border border-[#EAE4DD] dark:border-zinc-700'}`}
                          >
                            {day}
                          </button>
                        ))}
                      </>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FAF6F2] dark:bg-zinc-800 border border-[#EAE4DD] dark:border-zinc-700 text-xs font-semibold text-[#44403C] dark:text-zinc-300">
                        <Calendar size={12} className="text-[#385596] dark:text-blue-400" />
                        {timelineData.days[0] || 'Schedule'}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2.5 text-xs font-medium text-[#6B645E] dark:text-zinc-400">
                    <span className="tabular-nums">
                      <strong className="font-semibold text-[#1C1917] dark:text-zinc-200">{timelineData.declaredCount}</strong>/{timelineData.events.length} Declared
                    </span>
                    <div className="w-16 h-1.5 rounded-full bg-[#F2EDE7] dark:bg-zinc-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                        style={{ width: `${Math.round((timelineData.declaredCount / timelineData.events.length) * 100)}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-0">
                  {visibleEvents.map((ev, idx) => {
                    const isLast = idx === visibleEvents.length - 1;
                    const isDeclared = ev.resultStatus === ResultStatus.DECLARED;
                    const isTabulated = ev.resultStatus === ResultStatus.UPLOADED || ev.resultStatus === ResultStatus.UPDATED;
                    const isUpNext = ev.id === timelineData.upNextId;

                    return (
                      <div key={ev.id} className="relative flex items-stretch gap-3 sm:gap-4 group/row">
                        <div className="w-[70px] sm:w-[86px] shrink-0 pt-3.5 text-right pr-1">
                          <p className={`text-xs sm:text-sm font-bold tabular-nums leading-tight ${isUpNext ? 'text-[#385596] dark:text-blue-400' : isDeclared ? 'text-[#6B645E] dark:text-zinc-400' : 'text-[#1C1917] dark:text-zinc-100'}`}>
                            {ev.time || 'TBA'}
                          </p>
                          {timelineData.activeDay === 'ALL' && ev.date && (
                            <p className="text-[11px] font-medium text-[#6B645E] dark:text-zinc-500 truncate mt-0.5">{ev.date}</p>
                          )}
                        </div>

                        <div className="relative flex flex-col items-center w-4 shrink-0">
                          <div className={`w-px h-4 shrink-0 ${idx === 0 ? 'bg-transparent' : 'bg-[#EAE4DD] dark:bg-zinc-800'}`} />
                          <div className="relative flex items-center justify-center w-4 h-4 shrink-0">
                            {isUpNext && (
                              <span className="absolute inline-flex h-3.5 w-3.5 rounded-full bg-[#385596]/30 dark:bg-blue-400/30 animate-ping" />
                            )}
                            <span className={`relative inline-flex rounded-full transition-transform duration-200 group-hover/row:scale-110 ${
                              isDeclared ? 'w-2.5 h-2.5 bg-emerald-500 ring-4 ring-emerald-500/15'
                                : isUpNext ? 'w-3 h-3 bg-[#385596] dark:bg-blue-400 ring-4 ring-[#EEF4FF] dark:ring-blue-950/60'
                                  : isTabulated ? 'w-2.5 h-2.5 bg-amber-500 ring-4 ring-amber-500/15'
                                    : 'w-2.5 h-2.5 bg-white dark:bg-zinc-900 border-2 border-[#385596]/50 dark:border-blue-400/50'
                            }`} />
                          </div>
                          <div className={`w-px flex-1 ${isLast ? 'bg-transparent' : 'bg-[#EAE4DD] dark:bg-zinc-800'}`} />
                        </div>

                        <div className={`flex-1 min-w-0 ${isLast ? 'pb-0' : 'pb-3.5'}`}>
                          <button
                            type="button"
                            onClick={() => navigateIfAllowed(TABS.SCHEDULE)}
                            className={`w-full text-left p-3.5 sm:p-4 rounded-xl border transition-all duration-200 ${
                              isUpNext
                                ? 'bg-[#EEF4FF]/55 dark:bg-blue-950/20 border-[#C7D8F5] dark:border-blue-900/60 hover:bg-[#EEF4FF] dark:hover:bg-blue-950/35'
                                : 'bg-[#FAF6F2]/75 dark:bg-zinc-800/40 border-[#EAE4DD] dark:border-zinc-800 hover:bg-white dark:hover:bg-zinc-800/80 hover:border-[#C7D8F5] dark:hover:border-blue-800/60'
                            } hover:shadow-soft-card`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                                {ev.category?.name && (
                                  <span className="px-2.5 py-0.5 rounded-full bg-white dark:bg-zinc-900 border border-[#EAE4DD] dark:border-zinc-700 text-[11px] font-semibold text-[#44403C] dark:text-zinc-300 truncate max-w-[180px]">
                                    {ev.category.name}
                                  </span>
                                )}
                                {ev.item?.code && (
                                  <span className="px-2 py-0.5 rounded-md bg-white/80 dark:bg-zinc-900/80 border border-[#EAE4DD] dark:border-zinc-700/80 text-[11px] font-mono font-semibold text-[#6B645E] dark:text-zinc-400">
                                    {ev.item.code}
                                  </span>
                                )}
                              </div>

                              {isDeclared ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/60 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
                                  <CheckCircle2 size={11} /> Declared
                                </span>
                              ) : isUpNext ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#385596] text-white text-[11px] font-semibold shrink-0">
                                  <Radio size={11} /> Up Next
                                </span>
                              ) : isTabulated ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/60 text-[11px] font-semibold text-amber-700 dark:text-amber-400 shrink-0">
                                  Tabulated
                                </span>
                              ) : null}
                            </div>

                            <h4 className="font-bold text-sm sm:text-base text-[#1C1917] dark:text-zinc-100 group-hover/row:text-[#385596] dark:group-hover/row:text-blue-400 transition-colors leading-snug mb-2">
                              {ev.item?.name || 'Untitled Event'}
                            </h4>

                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-[#6B645E] dark:text-zinc-400">
                              {ev.stage && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-50/90 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-900/40 text-amazio-primary dark:text-rose-400 font-semibold text-[11px]">
                                  <MapPin size={11} /> {ev.stage}
                                </span>
                              )}
                              {ev.item?.performanceType && (
                                <span className="inline-flex items-center gap-1 text-[11px] font-medium">
                                  {ev.item.performanceType === PerformanceType.ON_STAGE ? <Volume2 size={11} /> : <VolumeX size={11} />}
                                  {ev.item.performanceType}
                                </span>
                              )}
                              {ev.item?.duration ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-medium tabular-nums">
                                  <Clock size={11} /> {ev.item.duration} min
                                </span>
                              ) : null}
                            </div>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {timelineData.events.length > 6 && (
                  <div className="pt-2 flex items-center justify-center">
                    <button
                      type="button"
                      onClick={() => setShowAllTimeline(v => !v)}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#FAF6F2] hover:bg-[#F2EDE7] dark:bg-zinc-800 dark:hover:bg-zinc-700 border border-[#EAE4DD] dark:border-zinc-700 text-xs font-semibold text-[#44403C] dark:text-zinc-300 transition-colors"
                    >
                      {showAllTimeline ? <>Show fewer <ChevronUp size={14} /></> : <>Show all {timelineData.events.length} events <ChevronDown size={14} /></>}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="py-12 sm:py-16 px-4 rounded-xl bg-[#FAF6F2]/70 dark:bg-zinc-800/30 border border-dashed border-[#EAE4DD] dark:border-zinc-800 text-center flex flex-col items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-white dark:bg-zinc-800 border border-[#EAE4DD] dark:border-zinc-700 flex items-center justify-center text-[#6B645E] dark:text-zinc-400 shadow-xs">
                  <Calendar size={22} />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#1C1917] dark:text-zinc-200">No events scheduled yet</p>
                  <p className="text-xs text-[#6B645E] dark:text-zinc-400 mt-0.5">Add time slots and stages in the Schedule tab to populate the timeline.</p>
                </div>
                {hasPermission(TABS.SCHEDULE) && (
                  <button
                    type="button"
                    onClick={() => setActiveTab(TABS.SCHEDULE)}
                    className="mt-1 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#385596] hover:bg-[#2E467D] text-white text-xs font-semibold transition-colors"
                  >
                    Configure Schedule <ArrowRight size={13} />
                  </button>
                )}
              </div>
            )}
          </Card>
        </div>

        <div className="lg:col-span-4 space-y-6">
          {/* Current Programme Activity */}
          <Card title="Current Programme Activity">
            {programmeActivity.length > 0 ? (
              <div className="space-y-2.5">
                {programmeActivity.map(act => (
                  <div key={act.id} className="p-3 rounded-xl bg-[#FAF6F2]/80 dark:bg-zinc-800/40 border border-[#EAE4DD] dark:border-zinc-800 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#385596] dark:text-blue-400">{act.action}</span>
                      <span className="text-[10px] text-[#78716C] tabular-nums">{new Date(act.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                    <p className="text-[#1C1917] dark:text-zinc-200 mt-1">{act.summary}</p>
                    <p className="text-[10px] text-[#78716C] mt-0.5">By {act.actor}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-8 text-center text-xs text-[#78716C]">
                {activeProgramme?.lastActivitySummary || 'No recent activity logged in this programme workspace yet.'}
              </div>
            )}
          </Card>

          <Card title="Latest Verdict" className="!border-none">
            {recentResult ? (
              <div className="space-y-5 sm:space-y-7">
                <div className="text-center mb-4 sm:mb-8">
                  <span className="px-4 py-1.5 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-800 rounded-xl text-[9px] sm:text-[11px] font-black uppercase tracking-[0.2em]">{recentResult.categoryName}</span>
                  <h3 className="text-2xl sm:text-4xl font-black text-amazio-primary dark:text-rose-500 mt-4 sm:mt-6 uppercase tracking-tighter leading-none">{recentResult.itemName}</h3>
                </div>
                <div className="space-y-2 sm:space-y-3">
                  {(recentResult.winners || []).map((winner, idx) => (
                    <div key={idx} className="flex items-center gap-4 sm:gap-5 p-3.5 sm:p-5 rounded-2xl sm:rounded-[2.5rem] bg-zinc-50 dark:bg-zinc-800/40 transition-all group/winner hover:bg-white dark:hover:bg-zinc-800 hover:shadow-md">
                      <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-[1.5rem] flex items-center justify-center font-black text-base sm:text-xl ${winner.position === 1 ? 'bg-amber-400 text-amber-950 shadow-lg' : 'bg-white dark:bg-zinc-700 text-zinc-500 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-600 shadow-sm'}`}>{winner.position}</div>
                      <div className="min-w-0 flex-grow">
                        <p className="font-black text-sm sm:text-base text-zinc-900 dark:text-zinc-100 truncate uppercase group-hover/winner:text-emerald-600 dark:group-hover/winner:text-emerald-400 transition-colors">{winner.participantName}</p>
                        <p className="text-[10px] sm:text-xs text-zinc-500 dark:text-zinc-400 uppercase tracking-widest font-bold">{winner.teamName}</p>
                      </div>
                    </div>
                  ))}
                </div>
                {hasPermission(TABS.SCORING_RESULTS) && (
                  <button onClick={() => setActiveTab(TABS.SCORING_RESULTS)} className="w-full py-4 sm:py-6 mt-4 sm:mt-8 bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 rounded-xl sm:rounded-[2.5rem] text-[10px] sm:text-xs font-black uppercase tracking-widest hover:bg-zinc-800 dark:hover:bg-zinc-100 shadow-xl active:scale-95 transition-all flex items-center justify-center gap-2.5"><Trophy size={16} /> All Declared Results</button>
                )}
              </div>
            ) : <div className="text-center py-16 opacity-40 italic text-[10px] sm:text-xs uppercase font-bold tracking-[0.3em] flex flex-col items-center gap-4"><Award size={52} strokeWidth={1} /> No results yet</div>}
          </Card>
        </div>
      </div>

      <div className="text-center pt-8 sm:pt-12">
        <p className="text-[9px] sm:text-[10px] font-black text-zinc-400 dark:text-zinc-600 uppercase tracking-[0.4em]">© 2026 AMAZIO • ART FEST TERMINAL</p>
      </div>
    </div>
  );
};

export default DashboardPage;
