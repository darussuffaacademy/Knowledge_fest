import React, { useState } from 'react';
import {
  TABS, SIDEBAR_GROUPS, ADMIN_TABS, ADMIN_SIDEBAR_GROUPS,
  INITIALIZATION_SUB_PAGE_ICONS, TAB_DISPLAY_NAMES, TAB_COLORS, TAB_SEARCH_INDEX
} from '../constants';
import { User } from '../types';
import {
  LogOut, ChevronLeft, ChevronRight, LayoutDashboard, UserPlus,
  Calendar, Edit3, BarChart2, FileText, Palette, Timer, Settings,
  Medal, Home, Monitor, Search, Pin, PinOff, ShieldCheck, Users,
  FolderKanban, ArrowRightLeft, Lock, History, Database, Sliders
} from 'lucide-react';
import { useFirebase } from '../hooks/useFirebase';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  isExpanded: boolean;
  isOpen: boolean;
  toggleSidebar: () => void;
  isMobile: boolean;
  handleLogout: () => void;
  currentUser: User;
  hasPermission: (tab: string) => boolean;
}

const iconMap: { [key: string]: React.ElementType } = {
  [TABS.LANDING]: Home,
  [TABS.DASHBOARD]: LayoutDashboard,
  [TABS.PROJECTOR]: Monitor,
  [TABS.GENERAL_SETTINGS]: Settings,
  [TABS.TEAMS_CATEGORIES]: INITIALIZATION_SUB_PAGE_ICONS['Teams & Categories'],
  [TABS.ITEMS]: INITIALIZATION_SUB_PAGE_ICONS['Items'],
  [TABS.GRADE_POINTS]: Medal,
  [TABS.JUDGES_MANAGEMENT]: INITIALIZATION_SUB_PAGE_ICONS['Judges & Assignments'],
  [TABS.DATA_ENTRY]: UserPlus,
  [TABS.SCHEDULE]: Calendar,
  [TABS.SCORING_RESULTS]: Edit3,
  [TABS.POINTS]: BarChart2,
  [TABS.REPORTS]: FileText,
  [TABS.CREATIVE_STUDIO]: Palette,
  [TABS.ITEM_TIMER]: Timer,
};

const adminIconMap: { [key: string]: React.ElementType } = {
  [ADMIN_TABS.OVERVIEW]: ShieldCheck,
  [ADMIN_TABS.MANAGERS]: Users,
  [ADMIN_TABS.PROGRAMMES]: FolderKanban,
  [ADMIN_TABS.PARTICIPANTS_OWNERSHIP]: ArrowRightLeft,
  [ADMIN_TABS.ACCESS_PERMISSIONS]: Lock,
  [ADMIN_TABS.MANAGER_CONTINUITY]: LayoutDashboard,
  [ADMIN_TABS.AUDIT_LOGS]: History,
  [ADMIN_TABS.BACKUP_RESTORE]: Database,
  [ADMIN_TABS.SYSTEM_SETTINGS]: Sliders,
};

const getTabTheme = (_color: string, isActive: boolean) => {
  return isActive
    ? 'bg-[#EEF4FF] text-[#385596] dark:bg-white/[0.12] dark:text-white font-semibold'
    : 'text-[#57534E] hover:text-[#1C1917] hover:bg-[#FAF6F2] dark:text-[#D6CFC9] dark:hover:text-white dark:hover:bg-white/[0.06] font-medium';
};

const GROUP_TITLE_COLORS: Record<string, string> = {
  'Core': 'text-[#8E857E] dark:text-zinc-500',
  'Setup & Registry': 'text-[#8E857E] dark:text-zinc-500',
  'Live Operations': 'text-[#8E857E] dark:text-zinc-500',
  'Analytics & Media': 'text-[#8E857E] dark:text-zinc-500',
  'Governance': 'text-[#8E857E] dark:text-zinc-500',
  'Security & Continuity': 'text-[#8E857E] dark:text-zinc-500',
};

const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  isExpanded,
  toggleSidebar,
  isMobile,
  handleLogout,
  currentUser,
  hasPermission
}) => {
  const {
    state,
    updateSettings,
    isRootAdmin,
    isReadOnlyPreview,
    adminActiveTab,
    setAdminActiveTab,
    activeProgramme,
  } = useFirebase();

  const [searchTerm, setSearchTerm] = useState('');
  const lowerCaseSearchTerm = searchTerm.toLowerCase().trim();

  const showAdminSidebar = isRootAdmin && !isReadOnlyPreview;
  const isStickyMode = isMobile && state?.settings.mobileSidebarMode === 'sticky';
  const widthClass = isExpanded ? 'w-[268px]' : 'w-[84px]';
  const isNavCollapsed = !isExpanded || isStickyMode;

  const containerClasses = isStickyMode
    ? 'fixed left-2 top-2 bottom-2 z-40 bg-white dark:bg-[#141416] border border-[#EAE4DD] dark:border-zinc-800 rounded-2xl shadow-soft-card dark:shadow-[0_12px_32px_-4px_rgba(0,0,0,0.45)] flex flex-col transition-all duration-300 w-[60px]'
    : `${widthClass} fixed md:relative z-[999] h-screen p-2.5 sm:p-3 md:pr-0 transition-[width,transform] duration-300 ease-in-out flex flex-col transform-gpu ${isMobile && !isExpanded ? '-translate-x-full' : 'translate-x-0'} md:translate-x-0`;

  const innerContainerClasses = isStickyMode
    ? 'flex flex-col h-full overflow-hidden rounded-2xl'
    : 'h-full w-full bg-white dark:bg-[#141416] border border-[#EAE4DD] dark:border-zinc-800 rounded-[1.5rem] shadow-soft-card dark:shadow-[0_16px_42px_-6px_rgba(0,0,0,0.45)] flex flex-col overflow-hidden transition-all duration-300';

  const toggleMobileSticky = async () => {
    if (!state || isReadOnlyPreview) return;
    const newMode = state.settings.mobileSidebarMode === 'sticky' ? 'floating' : 'sticky';
    await updateSettings({ mobileSidebarMode: newMode });
  };

  const handleTabClick = (tab: string) => {
    setActiveTab(tab);
  };

  const handleAdminTabClick = (tab: string) => {
    setAdminActiveTab(tab);
    if (isMobile) {
      toggleSidebar();
    }
  };

  return (
    <aside className={containerClasses}>
      <div className={innerContainerClasses}>

        {/* Brand Header */}
        <div className={`flex items-center transition-all duration-300 ${isExpanded && !isStickyMode ? 'px-5 py-5' : 'justify-center py-4'}`}>
          <div
            onClick={() => setActiveTab(TABS.LANDING)}
            className="relative flex items-center justify-center cursor-pointer group"
          >
            <div className={`relative flex items-center justify-center transition-transform duration-300 group-hover:scale-105 ${isNavCollapsed ? 'w-8 h-8' : 'w-9 h-9'}`}>
              <img src="/icons/pwa-192x192.png" alt="Amazio" className="w-full h-full object-contain rounded-lg" />
            </div>
            {isExpanded && !isStickyMode && (
              <div className="ml-3 animate-in fade-in slide-in-from-left-4 duration-300 min-w-0">
                <h1 className="text-base font-bold font-serif tracking-tight text-[#1C1917] dark:text-white leading-none">
                  AMAZIO <span className="text-[#385596] dark:text-amazio-accent">OS</span>
                </h1>
                <p className="text-[10px] font-semibold text-[#78716C] dark:text-zinc-400 mt-1 truncate">
                  {showAdminSidebar ? 'Admin Governance Console' : (activeProgramme?.name || 'Programme Workspace')}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Active Programme Status Pill (Manager / Preview Sidebar) */}
        {!showAdminSidebar && isExpanded && !isStickyMode && activeProgramme && (
          <div className="px-4 mb-2.5">
            <div className="px-3 py-1.5 rounded-xl bg-[#FAF6F2] dark:bg-zinc-900 border border-[#EAE4DD] dark:border-zinc-800 flex items-center justify-between gap-2 text-[11px]">
              <span className="font-semibold text-[#1C1917] dark:text-zinc-200 truncate">{activeProgramme.name}</span>
              <span className="px-1.5 py-0.5 rounded-full bg-white dark:bg-zinc-800 border border-[#EAE4DD] dark:border-zinc-700 text-[10px] font-semibold text-[#385596] dark:text-blue-400 shrink-0">
                {activeProgramme.status}
              </span>
            </div>
          </div>
        )}

        {/* Global Search Interface */}
        {isExpanded && !isStickyMode && (
          <div className="px-4 mb-3">
            <div className="relative group">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#8E857E] group-focus-within:text-[#385596] dark:group-focus-within:text-white transition-colors" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={showAdminSidebar ? 'Search console...' : 'Search menu...'}
                className="w-full pl-9 pr-3 py-2 bg-[#FAF6F2] dark:bg-white/[0.06] border border-[#EAE4DD] dark:border-zinc-800 focus:border-[#385596] dark:focus:border-white/25 rounded-full text-[13px] font-medium outline-none transition-all placeholder:text-[#8E857E] dark:placeholder:text-zinc-500 text-[#1C1917] dark:text-white"
              />
            </div>
          </div>
        )}

        {/* Navigation Core */}
        <nav className={`flex-1 overflow-y-auto no-scrollbar scroll-smooth ${isExpanded && !isStickyMode ? 'px-3 py-2 space-y-4' : 'px-2 py-2 space-y-1.5'}`}>
          {showAdminSidebar ? (
            ADMIN_SIDEBAR_GROUPS.map((group) => {
              const visibleTabs = group.tabs.filter(tab =>
                !lowerCaseSearchTerm || tab.toLowerCase().includes(lowerCaseSearchTerm)
              );
              if (visibleTabs.length === 0) return null;

              return (
                <div key={group.title} className={`${isNavCollapsed ? 'mb-2' : 'mb-3'} space-y-0.5`}>
                  {isExpanded && !isStickyMode && (
                    <h3 className={`px-3.5 text-[10px] font-bold uppercase tracking-wider mb-1.5 mt-1 ${GROUP_TITLE_COLORS[group.title] || 'text-[#8E857E]'}`}>
                      {group.title}
                    </h3>
                  )}
                  <div className={`space-y-0.5 ${isNavCollapsed ? 'flex flex-col items-center' : ''}`}>
                    {visibleTabs.map(tab => {
                      const Icon = adminIconMap[tab] || ShieldCheck;
                      const isActive = adminActiveTab === tab;
                      const themeClass = getTabTheme('sky', isActive);
                      return (
                        <button
                          key={tab}
                          onClick={() => handleAdminTabClick(tab)}
                          className={`group relative flex items-center w-full rounded-full transition-all duration-200 ${themeClass} ${isExpanded && !isStickyMode ? 'px-3.5 py-2.5' : 'justify-center py-2.5'}`}
                        >
                          <div className={`transition-colors duration-200 flex-shrink-0 ${isActive ? 'text-[#385596] dark:text-white' : 'text-[#78716C] group-hover:text-[#1C1917] dark:text-[#A89F97] dark:group-hover:text-white'} ${isExpanded && !isStickyMode ? 'mr-3' : 'mr-0'}`}>
                            <Icon className={`${isNavCollapsed ? 'h-[18px] w-[18px]' : 'h-4 w-4'}`} strokeWidth={isActive ? 2.1 : 1.75} />
                          </div>
                          {isExpanded && !isStickyMode && (
                            <span className={`whitespace-nowrap overflow-hidden text-ellipsis transition-colors duration-200 text-[13.5px] ${isActive ? 'font-semibold text-[#385596] dark:text-white' : 'font-medium'}`}>
                              {tab}
                            </span>
                          )}
                          {isNavCollapsed && !isMobile && (
                            <div className="absolute left-full ml-3 px-3 py-1.5 bg-white dark:bg-[#141416] border border-[#EAE4DD] dark:border-zinc-800 text-[#1C1917] dark:text-white text-xs font-semibold rounded-lg opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity whitespace-nowrap z-[1000] shadow-xl">
                              {tab}
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })
          ) : (
            SIDEBAR_GROUPS.map((group) => {
              const visibleTabs = group.tabs.filter(tab => {
                if (!hasPermission(tab)) return false;
                if (!lowerCaseSearchTerm) return true;
                const display = (TAB_DISPLAY_NAMES[tab] || tab).toLowerCase();
                const keywords = TAB_SEARCH_INDEX[tab] || [];
                return display.includes(lowerCaseSearchTerm) || keywords.some(k => k.toLowerCase().includes(lowerCaseSearchTerm));
              });

              if (visibleTabs.length === 0) return null;

              const groupColorClass = GROUP_TITLE_COLORS[group.title] || 'text-[#8E857E]';

              return (
                <div key={group.title} className={`${isNavCollapsed ? 'mb-2' : 'mb-3'} space-y-0.5`}>
                  {isExpanded && !isStickyMode && (
                    <h3 className={`px-3.5 text-[10px] font-bold uppercase tracking-wider mb-1.5 mt-1 ${groupColorClass}`}>
                      {group.title}
                    </h3>
                  )}
                  <div className={`space-y-0.5 ${isNavCollapsed ? 'flex flex-col items-center' : ''}`}>
                    {visibleTabs.map(tab => {
                      const Icon = iconMap[tab] || Settings;
                      const isActive = activeTab === tab;
                      const colorKey = TAB_COLORS[tab] || 'zinc';
                      const displayName = TAB_DISPLAY_NAMES[tab] || tab;
                      const themeClass = getTabTheme(colorKey, isActive);

                      return (
                        <button
                          key={tab}
                          onClick={() => handleTabClick(tab)}
                          className={`
                            group relative flex items-center w-full rounded-full transition-all duration-200
                            ${themeClass}
                            ${isExpanded && !isStickyMode ? 'px-3.5 py-2.5' : 'justify-center py-2.5'}
                          `}
                        >
                          <div className={`
                            transition-colors duration-200 flex-shrink-0
                            ${isActive ? 'text-[#385596] dark:text-white' : 'text-[#78716C] group-hover:text-[#1C1917] dark:text-[#A89F97] dark:group-hover:text-white'}
                            ${isExpanded && !isStickyMode ? 'mr-3' : 'mr-0'}
                          `}>
                            <Icon
                              className={`${isNavCollapsed ? 'h-[18px] w-[18px]' : 'h-4 w-4'}`}
                              strokeWidth={isActive ? 2.1 : 1.75}
                            />
                          </div>

                          {isExpanded && !isStickyMode && (
                            <span className={`
                              whitespace-nowrap overflow-hidden text-ellipsis transition-colors duration-200 text-[13.5px]
                              ${isActive ? 'font-semibold text-[#385596] dark:text-white' : 'font-medium'}
                            `}>
                              {displayName}
                            </span>
                          )}

                          {isNavCollapsed && !isMobile && (
                            <div className="absolute left-full ml-3 px-3 py-1.5 bg-white dark:bg-[#141416] border border-[#EAE4DD] dark:border-zinc-800 text-[#1C1917] dark:text-white text-xs font-semibold rounded-lg opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity whitespace-nowrap z-[1000] shadow-xl">
                              {displayName}
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </nav>

        {/* User Identity Section */}
        <div className={`mt-auto border-t border-[#EAE4DD] dark:border-zinc-800 transition-all duration-300 ${isExpanded && !isStickyMode ? 'px-4 py-3.5' : 'p-2.5'}`}>
          <div className={`
            relative flex items-center overflow-hidden transition-all duration-300
            ${isExpanded && !isStickyMode ? 'justify-between gap-2' : 'flex-col justify-center gap-2'}
          `}>
            <div className="flex items-center min-w-0">
              <div className="shrink-0 rounded-full bg-[#EEF4FF] dark:bg-white/[0.12] border border-[#385596]/20 dark:border-white/10 flex items-center justify-center font-semibold text-xs text-[#385596] dark:text-white uppercase w-8 h-8">
                {currentUser.username.substring(0, 2)}
              </div>

              {isExpanded && !isStickyMode && (
                <div className="ml-2.5 min-w-0 animate-in fade-in duration-300">
                  <p className="text-[13px] font-semibold text-[#1C1917] dark:text-[#E7E2DD] truncate leading-tight">{currentUser.username}</p>
                  <p className="text-[11px] font-medium text-[#78716C] dark:text-zinc-400 capitalize truncate mt-0.5">{currentUser.role.replace('_', ' ').toLowerCase()}</p>
                </div>
              )}
            </div>

            <div className={`flex items-center gap-0.5 shrink-0 ${isNavCollapsed ? 'flex-col' : ''}`}>
              {!isMobile && (
                <button
                  onClick={toggleSidebar}
                  className="p-1.5 rounded-lg text-[#78716C] dark:text-zinc-400 hover:text-[#1C1917] dark:hover:text-white hover:bg-[#FAF6F2] dark:hover:bg-white/[0.08] transition-colors"
                  title={isExpanded ? 'Collapse Sidebar' : 'Expand Sidebar'}
                >
                  {isExpanded ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
                </button>
              )}

              {(isExpanded && !isStickyMode) || isStickyMode ? (
                <>
                  {isMobile && (
                    <button
                      onClick={toggleMobileSticky}
                      className="p-1.5 rounded-lg text-[#78716C] dark:text-zinc-400 hover:text-[#385596] dark:hover:text-amazio-accent hover:bg-[#FAF6F2] dark:hover:bg-white/[0.08] transition-colors"
                      title={isStickyMode ? 'Floating Mode' : 'Pin to Rail'}
                    >
                      {isStickyMode ? <PinOff size={16} /> : <Pin size={16} />}
                    </button>
                  )}
                  <button
                    onClick={handleLogout}
                    className="p-1.5 rounded-lg text-[#78716C] dark:text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-white/[0.08] transition-colors"
                    title="Sign Out"
                  >
                    <LogOut size={16} />
                  </button>
                </>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      <style>{`
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>
    </aside>
  );
};

export default Sidebar;
