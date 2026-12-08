import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Menu, LogOut, ChevronDown, Sun, Moon, Laptop, Search, X, ArrowLeft,
  Milestone, Palette, BookText, Database, ShieldCheck, User as UserIcon,
  ClipboardList, LayoutList, Users, Hash, Medal, Info, Wifi, WifiOff,
  Home, Layers, Eye, FolderKanban, RefreshCw
} from 'lucide-react';
import { User } from '../types';
import { useFirebase } from '../hooks/useFirebase';
import { PAGES_WITH_GLOBAL_FILTERS, TABS, TAB_DISPLAY_NAMES } from '../constants';
import UniversalFilter from './UniversalFilter';

interface HeaderProps {
  pageTitle: string;
  onMenuClick: () => void;
  handleLogout: () => void;
  currentUser: User | null;
  theme: 'light' | 'dark' | 'system';
  toggleTheme: (theme: 'light' | 'dark' | 'system') => void;
  isVisible?: boolean;
  onTitleClick?: () => void;
  isMobileSticky?: boolean;
  isFullHeightTab?: boolean;
}

const Header: React.FC<HeaderProps> = ({
  pageTitle,
  onMenuClick,
  handleLogout,
  currentUser,
  theme,
  toggleTheme,
  isVisible = true,
  onTitleClick,
  isMobileSticky = false,
  isFullHeightTab = false
}) => {
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isThemeMenuOpen, setIsThemeMenuOpen] = useState(false);
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
  const [isSubNavOpen, setIsSubNavOpen] = useState(false);
  const [isProgMenuOpen, setIsProgMenuOpen] = useState(false);

  const profileRef = useRef<HTMLDivElement>(null);
  const themeRef = useRef<HTMLDivElement>(null);
  const subNavRef = useRef<HTMLDivElement>(null);
  const progMenuRef = useRef<HTMLDivElement>(null);
  const mobileSearchInputRef = useRef<HTMLInputElement>(null);

  const {
    isOnline, globalSearchTerm, setGlobalSearchTerm,
    isRootAdmin, isReadOnlyPreview, exitReadOnlyPreview,
    adminActiveTab, programmes, activeProgramme, activeProgrammeId, switchProgramme,
    syncStatus, lastSavedAt, hasSettingsSubViewPermission,
    dataEntryView, setDataEntryView,
    itemsSubView, setItemsSubView,
    teamsSubView, setTeamsSubView,
    gradeSubView, setGradeSubView,
    judgesSubView, setJudgesSubView,
    settingsSubView, setSettingsSubView
  } = useFirebase();

  const isAdminConsoleActive = isRootAdmin && !isReadOnlyPreview;
  const showGlobalFilters = !isAdminConsoleActive && (PAGES_WITH_GLOBAL_FILTERS.includes(pageTitle) || pageTitle === TABS.SCHEDULE);
  const displayTitle = isAdminConsoleActive ? adminActiveTab : (TAB_DISPLAY_NAMES[pageTitle] || pageTitle);

  const assignedProgrammes = useMemo(() => {
    if (!currentUser || isRootAdmin) return programmes;
    const assignedIds = new Set<string>([
      ...(currentUser.assignedProgrammeIds || []),
      ...(currentUser.programmeId ? [currentUser.programmeId] : []),
    ]);
    return programmes.filter(
      p => assignedIds.has(p.id) || (p.assignedManagerIds || []).includes(currentUser.id)
    );
  }, [programmes, currentUser, isRootAdmin]);

  const isSearchablePage = !isAdminConsoleActive && [
    TABS.ITEMS, TABS.DATA_ENTRY, TABS.SCHEDULE,
    TABS.SCORING_RESULTS, TABS.POINTS, TABS.GRADE_POINTS,
    TABS.ITEM_TIMER, TABS.JUDGES_MANAGEMENT
  ].includes(pageTitle);

  const hasSubNavigation = !isAdminConsoleActive && [
    TABS.DATA_ENTRY, TABS.ITEMS, TABS.TEAMS_CATEGORIES, TABS.GRADE_POINTS, TABS.JUDGES_MANAGEMENT, TABS.GENERAL_SETTINGS
  ].includes(pageTitle);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) setIsProfileOpen(false);
      if (themeRef.current && !themeRef.current.contains(event.target as Node)) setIsThemeMenuOpen(false);
      if (subNavRef.current && !subNavRef.current.contains(event.target as Node)) setIsSubNavOpen(false);
      if (progMenuRef.current && !progMenuRef.current.contains(event.target as Node)) setIsProgMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const getThemeIcon = () => {
    if (theme === 'light') return <Sun className="h-4 w-4" />;
    if (theme === 'dark') return <Moon className="h-4 w-4" />;
    return <Laptop className="h-4 w-4" />;
  };

  const cycleTheme = () => {
    if (theme === 'light') toggleTheme('dark');
    else if (theme === 'dark') toggleTheme('system');
    else toggleTheme('light');
  };

  const subNavOptions = useMemo(() => {
    switch (pageTitle) {
      case TABS.DATA_ENTRY:
        return [
          { id: 'ITEMS', label: 'By Items', icon: ClipboardList, active: dataEntryView === 'ITEMS', onClick: () => setDataEntryView('ITEMS') },
          { id: 'PARTICIPANTS', label: 'By Participants', icon: Users, active: dataEntryView === 'PARTICIPANTS', onClick: () => setDataEntryView('PARTICIPANTS') }
        ];
      case TABS.ITEMS:
        return [
          { id: 'ITEMS', label: 'Item Registry', icon: LayoutList, active: itemsSubView === 'ITEMS', onClick: () => setItemsSubView('ITEMS') },
          { id: 'PARTICIPANTS', label: 'Participants Registry', icon: Users, active: itemsSubView === 'PARTICIPANTS', onClick: () => setItemsSubView('PARTICIPANTS') }
        ];
      case TABS.TEAMS_CATEGORIES:
        return [
          { id: 'TEAMS', label: 'Teams', icon: Users, active: teamsSubView === 'TEAMS', onClick: () => setTeamsSubView('TEAMS') },
          { id: 'CATEGORIES', label: 'Categories', icon: Layers, active: teamsSubView === 'CATEGORIES', onClick: () => setTeamsSubView('CATEGORIES') }
        ];
      case TABS.GRADE_POINTS:
        return [
          { id: 'CODES', label: 'Registry & Lots', icon: Hash, active: gradeSubView === 'CODES', onClick: () => setGradeSubView('CODES') },
          { id: 'GRADES', label: 'Points Rules', icon: Medal, active: gradeSubView === 'GRADES', onClick: () => setGradeSubView('GRADES') }
        ];
      case TABS.JUDGES_MANAGEMENT:
        return [
          { id: 'ASSIGNMENTS', label: 'Assignments', icon: ShieldCheck, active: judgesSubView === 'ASSIGNMENTS', onClick: () => setJudgesSubView('ASSIGNMENTS') },
          { id: 'REGISTRY', label: 'Judge Registry', icon: UserIcon, active: judgesSubView === 'REGISTRY', onClick: () => setJudgesSubView('REGISTRY') }
        ];
      case TABS.GENERAL_SETTINGS:
        return [
          { id: 'details', label: 'Event Details', icon: Info, active: settingsSubView === 'details', onClick: () => setSettingsSubView('details') },
          { id: 'display', label: 'Display & Layout', icon: Palette, active: settingsSubView === 'display', onClick: () => setSettingsSubView('display') },
          { id: 'users', label: 'Users & Access', icon: Users, active: settingsSubView === 'users', onClick: () => setSettingsSubView('users') },
          { id: 'instructions', label: 'Instructions', icon: BookText, active: settingsSubView === 'instructions', onClick: () => setSettingsSubView('instructions') },
          { id: 'data', label: 'Continuity', icon: Database, active: settingsSubView === 'data', onClick: () => setSettingsSubView('data') }
        ].filter(opt => hasSettingsSubViewPermission(opt.id));
      default: return [];
    }
  }, [pageTitle, dataEntryView, itemsSubView, teamsSubView, gradeSubView, judgesSubView, settingsSubView, setDataEntryView, setItemsSubView, setTeamsSubView, setGradeSubView, setJudgesSubView, setSettingsSubView, hasSettingsSubViewPermission]);

  const hasManySubNav = subNavOptions.length > 2;
  const positionClass = isFullHeightTab
    ? 'relative shrink-0'
    : `fixed md:relative top-0 ${isMobileSticky ? 'left-[68px] md:left-0' : 'left-0'} right-0 ${isVisible ? 'translate-y-0 opacity-100' : '-translate-y-full opacity-0 pointer-events-none md:translate-y-0 md:opacity-100 md:pointer-events-auto'}`;

  return (
    <header className={`${positionClass} z-40 w-auto md:w-full transition-all duration-300 ease-in-out bg-white/95 dark:bg-[#141416]/95 backdrop-blur-md border-b border-[#EAE4DD] dark:border-zinc-800 pt-[env(safe-area-inset-top)]`}>
      <div className="px-3 sm:px-4 md:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-3 h-14 md:h-16 relative z-50">
        {isMobileSearchOpen && isSearchablePage ? (
          <div className="flex items-center w-full gap-2 animate-in slide-in-from-right-4 duration-300 py-1">
            <button onClick={() => { setIsMobileSearchOpen(false); setGlobalSearchTerm(''); }} className="p-2 rounded-full text-stone-500 hover:bg-stone-100 dark:hover:bg-zinc-800 shrink-0"><ArrowLeft size={18} /></button>
            <div className="relative flex-grow flex items-center bg-[#FAF6F2] dark:bg-zinc-900 rounded-full border border-[#E5DFD8] dark:border-zinc-700">
              <Search className="absolute left-3.5 text-[#385596]" size={15} />
              <input ref={mobileSearchInputRef} type="text" placeholder="Search..." value={globalSearchTerm} onChange={(e) => setGlobalSearchTerm(e.target.value)} autoFocus className="w-full bg-transparent pl-9 pr-9 py-2 text-sm font-medium text-[#1C1917] dark:text-zinc-100 outline-none" />
              {globalSearchTerm && (
                <button type="button" onClick={() => setGlobalSearchTerm('')} className="absolute right-2.5 p-1 rounded-full text-stone-400 hover:text-stone-700 dark:hover:text-zinc-200"><X size={14} /></button>
              )}
            </div>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
              {currentUser ? (
                <button onClick={onMenuClick} className="lg:hidden p-1.5 rounded-lg text-stone-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800 flex-shrink-0"><Menu className="h-5 w-5" /></button>
              ) : (
                <button
                  onClick={onTitleClick}
                  className="px-3 py-1.5 rounded-full bg-[#FAF6F2] dark:bg-zinc-900 text-[#1C1917] dark:text-white transition-all hover:bg-stone-100 flex items-center gap-1.5 border border-[#E5DFD8] dark:border-zinc-700 shrink-0"
                  title="Return to Landing Page"
                >
                  <ArrowLeft size={15} />
                  <span className="text-xs font-medium hidden xs:inline">Exit</span>
                </button>
              )}
              <h1 onClick={onTitleClick} className="text-base md:text-lg font-bold font-serif text-amazio-primary dark:text-rose-500 tracking-tight truncate cursor-pointer hover:opacity-80 transition-opacity">{displayTitle}</h1>

              {/* Read-Only Preview Indicator */}
              {isReadOnlyPreview && (
                <button
                  onClick={exitReadOnlyPreview}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-[11px] font-semibold shrink-0 hover:bg-amber-100"
                  title="Exit Read-Only Workspace Preview and return to Admin Console"
                >
                  <Eye size={12} />
                  <span>Read-Only Preview</span>
                  <span className="underline ml-1">Exit</span>
                </button>
              )}

              {/* Active Programme Switcher or Pill */}
              {!isAdminConsoleActive && activeProgramme && (
                <div className="relative hidden md:block" ref={progMenuRef}>
                  <button
                    type="button"
                    onClick={() => assignedProgrammes.length > 1 && setIsProgMenuOpen(o => !o)}
                    className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium border border-[#E5DFD8] dark:border-zinc-700 bg-[#FAF8F6] dark:bg-zinc-900 text-[#44403C] dark:text-zinc-300 shrink-0 whitespace-nowrap ${assignedProgrammes.length > 1 ? 'cursor-pointer hover:bg-[#F2EDE7] dark:hover:bg-zinc-800' : 'cursor-default'}`}
                    title={assignedProgrammes.length > 1 ? 'Switch Assigned Programme Workspace' : `Active Programme: ${activeProgramme.name}`}
                  >
                    <FolderKanban size={12} className="text-[#385596] dark:text-blue-400 shrink-0" />
                    <span className="max-w-[160px] truncate">{activeProgramme.name}</span>
                    {assignedProgrammes.length > 1 && <ChevronDown size={11} />}
                  </button>
                  {isProgMenuOpen && assignedProgrammes.length > 1 && (
                    <div className="absolute left-0 mt-2 w-64 bg-white dark:bg-[#141416] border border-[#EAE4DD] dark:border-zinc-800 rounded-2xl shadow-xl py-1.5 z-50">
                      <p className="px-3.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#8E857E]">Assigned Programmes</p>
                      {assignedProgrammes.map(p => (
                        <button
                          key={p.id}
                          onClick={async () => { await switchProgramme(p.id); setIsProgMenuOpen(false); }}
                          className={`w-full flex items-center justify-between px-3.5 py-2 text-xs text-left ${p.id === activeProgrammeId ? 'bg-[#EEF4FF] dark:bg-blue-950/30 text-[#385596] dark:text-blue-300 font-semibold' : 'text-[#44403C] dark:text-zinc-300 hover:bg-[#FAF6F2] dark:hover:bg-white/5'}`}
                        >
                          <span className="truncate">{p.name}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-stone-100 dark:bg-zinc-800 shrink-0">{p.status}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Sync State Pill */}
              <div
                className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border shrink-0 whitespace-nowrap ${
                  !isOnline || syncStatus === 'offline'
                    ? 'text-rose-700 bg-rose-50/70 border-rose-200/80 dark:text-rose-400 dark:bg-rose-950/30 dark:border-rose-900'
                    : syncStatus === 'saving'
                    ? 'text-amber-700 bg-amber-50/70 border-amber-200/80 dark:text-amber-400 dark:bg-amber-950/30 dark:border-amber-900'
                    : 'text-emerald-700 bg-emerald-50/70 border-emerald-200/80 dark:text-emerald-400 dark:bg-emerald-950/30 dark:border-emerald-900'
                }`}
                title={lastSavedAt ? `Last saved: ${new Date(lastSavedAt).toLocaleTimeString()}` : 'Cloud synchronization status'}
              >
                {!isOnline ? <WifiOff size={11} /> : syncStatus === 'saving' ? <RefreshCw size={11} className="animate-spin" /> : <Wifi size={11} />}
                <span className="hidden xl:inline">
                  {!isOnline ? 'Offline' : syncStatus === 'saving' ? 'Saving...' : 'Synced'}
                </span>
              </div>
            </div>

            {hasSubNavigation && (
              <div className={`${hasManySubNav ? 'hidden xl:flex' : 'hidden lg:flex'} items-center gap-1 mx-2 p-1 bg-[#FAF6F2] dark:bg-zinc-900 rounded-full border border-[#E5DFD8] dark:border-zinc-800 shrink-0`}>
                {subNavOptions.map(opt => (
                  <button
                    key={opt.id}
                    onClick={opt.onClick}
                    className={`px-3 py-1.5 rounded-full text-xs transition-all flex items-center gap-1.5 whitespace-nowrap ${opt.active ? 'bg-white dark:bg-zinc-800 text-[#385596] dark:text-blue-400 shadow-sm font-semibold' : 'text-[#6B645E] dark:text-zinc-400 hover:text-[#1C1917] dark:hover:text-zinc-200 font-medium'}`}
                  >
                    <opt.icon size={13} className="shrink-0" /> {opt.label}
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center gap-1.5 md:gap-2 flex-shrink-0">
              {isSearchablePage && (
                <div className="hidden md:flex items-center w-36 lg:w-44 xl:w-52 shrink-0 animate-in fade-in duration-300">
                  <div className="relative w-full group">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-stone-400 group-focus-within:text-[#385596] transition-colors" />
                    <input
                      type="text"
                      placeholder="Search..."
                      value={globalSearchTerm}
                      onChange={(e) => setGlobalSearchTerm(e.target.value)}
                      className="w-full bg-[#FAF8F6] dark:bg-zinc-900 border border-[#E5DFD8] dark:border-zinc-800 rounded-full py-1.5 pl-8 pr-7 text-xs font-medium text-[#1C1917] dark:text-zinc-100 outline-none focus:bg-[#EEF4FF]/50 focus:border-[#385596] focus:ring-2 focus:ring-[#385596]/15 transition-all"
                    />
                    {globalSearchTerm && (
                      <button type="button" onClick={() => setGlobalSearchTerm('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 dark:hover:text-zinc-200" title="Clear search"><X size={12} /></button>
                    )}
                  </div>
                </div>
              )}

              {hasSubNavigation && (
                <div className={`relative ${hasManySubNav ? 'xl:hidden' : 'lg:hidden'}`} ref={subNavRef}>
                  <button
                    onClick={() => setIsSubNavOpen(!isSubNavOpen)}
                    className={`p-2 rounded-full transition-all flex items-center gap-1 border ${isSubNavOpen ? 'bg-[#385596] text-white border-[#385596]' : 'text-[#385596] dark:text-blue-400 bg-[#FAF8F6] dark:bg-zinc-900 border-[#E5DFD8] dark:border-zinc-800 hover:bg-[#F2EDE7]'}`}
                    title="Switch View"
                  >
                    <Milestone size={15} strokeWidth={2} />
                    <ChevronDown size={11} className={`transition-transform duration-300 ${isSubNavOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {isSubNavOpen && (
                    <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-[#141416] border border-[#EAE4DD] dark:border-zinc-800 rounded-2xl shadow-2xl py-1.5 z-50 animate-in fade-in zoom-in-95 origin-top-right">
                      {subNavOptions.map(opt => (
                        <button key={opt.id} onClick={() => { opt.onClick(); setIsSubNavOpen(false); }} className={`w-full flex items-center justify-between px-3.5 py-2.5 text-xs ${opt.active ? 'bg-[#EEF4FF] dark:bg-[#385596]/25 text-[#385596] dark:text-blue-300 font-semibold' : 'text-[#44403C] dark:text-zinc-400 hover:bg-[#FAF6F2] dark:hover:bg-white/5 font-medium'}`}>
                          <div className="flex items-center gap-3"><opt.icon size={15} /><span>{opt.label}</span></div>
                          {opt.active && <div className="w-1.5 h-1.5 rounded-full bg-[#385596]"></div>}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {isSearchablePage && (
                <button onClick={() => setIsMobileSearchOpen(true)} className="md:hidden p-2 rounded-full border border-[#E5DFD8] dark:border-zinc-800 bg-[#FAF8F6] dark:bg-zinc-900 text-[#44403C] dark:text-zinc-300 hover:bg-[#F2EDE7] transition-all" title="Search"><Search size={16} /></button>
              )}

              {showGlobalFilters && <UniversalFilter pageTitle={pageTitle} />}

              <div className="relative" ref={themeRef}>
                <button
                  onClick={cycleTheme}
                  onContextMenu={(e) => { e.preventDefault(); setIsThemeMenuOpen(!isThemeMenuOpen); }}
                  className="p-2 rounded-full border border-[#E5DFD8] dark:border-zinc-800 bg-[#FAF8F6] dark:bg-zinc-900 hover:bg-[#F2EDE7] dark:hover:bg-zinc-800 text-[#44403C] dark:text-zinc-300 transition-all"
                  title={`Current Theme: ${theme}. Click to cycle.`}
                >
                  {getThemeIcon()}
                </button>
                {isThemeMenuOpen && (
                  <div className="absolute right-0 mt-2 w-32 bg-white dark:bg-[#151816] border border-[#E5DFD8] dark:border-zinc-800 rounded-2xl shadow-lg py-1 z-50">
                    <button onClick={() => { toggleTheme('light'); setIsThemeMenuOpen(false); }} className={`w-full flex items-center gap-2 px-3 py-1.5 text-xs ${theme === 'light' ? 'text-[#385596] font-semibold' : 'text-zinc-600 dark:text-zinc-400'}`}><Sun size={14} /> Light</button>
                    <button onClick={() => { toggleTheme('dark'); setIsThemeMenuOpen(false); }} className={`w-full flex items-center gap-2 px-3 py-1.5 text-xs ${theme === 'dark' ? 'text-[#385596] dark:text-blue-400 font-semibold' : 'text-zinc-600 dark:text-zinc-400'}`}><Moon size={14} /> Dark</button>
                    <button onClick={() => { toggleTheme('system'); setIsThemeMenuOpen(false); }} className={`w-full flex items-center gap-2 px-3 py-1.5 text-xs ${theme === 'system' ? 'text-[#385596] dark:text-blue-400 font-semibold' : 'text-zinc-600 dark:text-zinc-400'}`}><Laptop size={14} /> System</button>
                  </div>
                )}
              </div>

              {currentUser && (
                <div className="relative" ref={profileRef}>
                  <button onClick={() => setIsProfileOpen(!isProfileOpen)} className="flex items-center gap-2 px-2.5 py-1 rounded-full border border-[#E5DFD8] dark:border-zinc-800 bg-[#FAF8F6] dark:bg-zinc-900 hover:bg-[#F2EDE7] dark:hover:bg-zinc-800 transition-all">
                    <div className="w-6 h-6 rounded-full bg-[#385596] text-white flex items-center justify-center font-semibold text-[10px] uppercase">{currentUser?.username.substring(0, 2)}</div>
                    <span className="hidden sm:inline text-xs font-medium text-[#292524] dark:text-zinc-200 max-w-[100px] truncate">{currentUser?.username}</span>
                    <ChevronDown size={12} className={`text-stone-500 transition-transform ${isProfileOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {isProfileOpen && (
                    <div className="absolute right-0 mt-2 w-48 bg-white dark:bg-[#151816] border border-[#E5DFD8] dark:border-zinc-800 rounded-2xl shadow-lg py-1 z-50">
                      <div className="px-3.5 py-2.5 border-b border-[#F2EDE7] dark:border-white/5">
                        <p className="text-xs font-semibold text-[#1C1917] dark:text-white truncate">{currentUser?.username}</p>
                        <p className="text-[11px] text-[#78716C] capitalize mt-0.5">{currentUser?.role.replace('_', ' ').toLowerCase()}</p>
                      </div>
                      <button onClick={() => onTitleClick?.()} className="w-full flex items-center gap-2 px-3.5 py-2 text-xs text-stone-700 dark:text-zinc-200 hover:bg-[#FAF6F2] dark:hover:bg-white/5"><Home size={14} /> View Home</button>
                      <button onClick={handleLogout} className="w-full flex items-center gap-2 px-3.5 py-2 text-xs text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20"><LogOut size={14} /> Sign Out</button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </header>
  );
};

export default Header;
