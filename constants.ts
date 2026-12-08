import { Settings, Users, ClipboardList, Medal, Gavel } from 'lucide-react';
import { Result, UserRole, ManagerActionPermissions, ManagerPermissionAction, RoleTemplate } from './types';

export const TABS = {
  LANDING: 'Home',
  DASHBOARD: 'Dashboard',
  PROJECTOR: 'Projector Mode',
  GENERAL_SETTINGS: 'Settings',
  TEAMS_CATEGORIES: 'Teams & Categories',
  ITEMS: 'Items', 
  GRADE_POINTS: 'Codes & Grades',
  JUDGES_MANAGEMENT: 'Judges & Assignments',
  DATA_ENTRY: 'Data Entry',
  SCHEDULE: 'Schedule',
  ITEM_TIMER: 'Stage Timer',
  SCORING_RESULTS: 'Scoring & Results',
  POINTS: 'Points',
  REPORTS: 'Reports',
  CREATIVE_STUDIO: 'E-Poster & Certificate',
  PARTICIPANT_PORTAL: 'Participant Portal',
};

export const ADMIN_TABS = {
  OVERVIEW: 'Admin Overview',
  MANAGERS: 'Managers Management',
  PROGRAMMES: 'Programmes Management',
  PARTICIPANTS_OWNERSHIP: 'Participants & Ownership',
  ACCESS_PERMISSIONS: 'Access & Permissions',
  MANAGER_CONTINUITY: 'Manager Continuity',
  AUDIT_LOGS: 'Activity & Audit Logs',
  BACKUP_RESTORE: 'Backup & Restore',
  SYSTEM_SETTINGS: 'System Settings',
} as const;

export const ADMIN_SIDEBAR_GROUPS = [
  {
    title: 'Governance',
    tabs: [
      ADMIN_TABS.OVERVIEW,
      ADMIN_TABS.MANAGERS,
      ADMIN_TABS.PROGRAMMES,
      ADMIN_TABS.PARTICIPANTS_OWNERSHIP,
    ],
  },
  {
    title: 'Security & Continuity',
    tabs: [
      ADMIN_TABS.ACCESS_PERMISSIONS,
      ADMIN_TABS.MANAGER_CONTINUITY,
      ADMIN_TABS.AUDIT_LOGS,
      ADMIN_TABS.BACKUP_RESTORE,
      ADMIN_TABS.SYSTEM_SETTINGS,
    ],
  },
];

export const MANAGER_PERMISSION_ACTIONS: { key: ManagerPermissionAction; label: string; description: string }[] = [
  { key: 'view', label: 'View', description: 'Access assigned workspace views and registries' },
  { key: 'create', label: 'Create', description: 'Add teams, categories, items, participants, and judges' },
  { key: 'edit', label: 'Edit', description: 'Modify registrations, schedules, and programme configurations' },
  { key: 'delete', label: 'Delete', description: 'Remove entries or execute programme-scoped resets' },
  { key: 'export', label: 'Export', description: 'Generate reports, certificates, posters, and backups' },
  { key: 'declare', label: 'Declare', description: 'Publish official item results to leaderboard and portal' },
  { key: 'unlock', label: 'Unlock', description: 'Reopen declared results for mark adjustments' },
  { key: 'manage', label: 'Manage', description: 'Configure programme settings, instructions, and operators' },
];

export const ALL_MANAGER_WORKSPACE_TABS = [
  TABS.DASHBOARD,
  TABS.PROJECTOR,
  TABS.GENERAL_SETTINGS,
  TABS.TEAMS_CATEGORIES,
  TABS.ITEMS,
  TABS.DATA_ENTRY,
  TABS.GRADE_POINTS,
  TABS.JUDGES_MANAGEMENT,
  TABS.SCHEDULE,
  TABS.ITEM_TIMER,
  TABS.SCORING_RESULTS,
  TABS.POINTS,
  TABS.REPORTS,
  TABS.CREATIVE_STUDIO,
  TABS.PARTICIPANT_PORTAL,
];

export const DEFAULT_MANAGER_ACTION_PERMISSIONS: ManagerActionPermissions = {
  visibleTabs: [...ALL_MANAGER_WORKSPACE_TABS],
  allowSettingsAccess: true,
  allowedSettingsSubViews: ['details', 'display', 'users', 'instructions', 'data'],
  actions: {
    view: true,
    create: true,
    edit: true,
    delete: true,
    export: true,
    declare: true,
    unlock: true,
    manage: true,
  },
  templateId: 'tpl_full_director',
};

export const DEFAULT_ROLE_TEMPLATES: RoleTemplate[] = [
  {
    id: 'tpl_full_director',
    name: 'Full Programme Director',
    description: 'Complete workspace access including settings, declarations, exports, and programme-scoped reset.',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    permissions: {
      visibleTabs: [...ALL_MANAGER_WORKSPACE_TABS],
      allowSettingsAccess: true,
      allowedSettingsSubViews: ['details', 'display', 'users', 'instructions', 'data'],
      actions: { view: true, create: true, edit: true, delete: true, export: true, declare: true, unlock: true, manage: true },
    },
  },
  {
    id: 'tpl_ops_coordinator',
    name: 'Operations Coordinator',
    description: 'Manage participants, schedules, scoring, and reports without destructive deletion or settings admin.',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    permissions: {
      visibleTabs: [
        TABS.DASHBOARD, TABS.PROJECTOR, TABS.TEAMS_CATEGORIES, TABS.ITEMS,
        TABS.DATA_ENTRY, TABS.GRADE_POINTS, TABS.JUDGES_MANAGEMENT, TABS.SCHEDULE,
        TABS.ITEM_TIMER, TABS.SCORING_RESULTS, TABS.POINTS, TABS.REPORTS, TABS.CREATIVE_STUDIO,
      ],
      allowSettingsAccess: false,
      allowedSettingsSubViews: [],
      actions: { view: true, create: true, edit: true, delete: false, export: true, declare: true, unlock: false, manage: false },
    },
  },
  {
    id: 'tpl_stage_host',
    name: 'Stage & Results Lead',
    description: 'Focused on live stage timing, scoring, declarations, points, and projector broadcasts.',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    permissions: {
      visibleTabs: [TABS.DASHBOARD, TABS.PROJECTOR, TABS.SCHEDULE, TABS.ITEM_TIMER, TABS.SCORING_RESULTS, TABS.POINTS, TABS.REPORTS],
      allowSettingsAccess: false,
      allowedSettingsSubViews: [],
      actions: { view: true, create: false, edit: true, delete: false, export: true, declare: true, unlock: false, manage: false },
    },
  },
  {
    id: 'tpl_auditor_readonly',
    name: 'Read-Only Observer',
    description: 'View dashboard, schedules, points, and export reports without modifying programme records.',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    permissions: {
      visibleTabs: [TABS.DASHBOARD, TABS.PROJECTOR, TABS.SCHEDULE, TABS.POINTS, TABS.REPORTS],
      allowSettingsAccess: false,
      allowedSettingsSubViews: [],
      actions: { view: true, create: false, edit: false, delete: false, export: true, declare: false, unlock: false, manage: false },
    },
  },
];

// Search keywords for sub-pages and deep content
export const TAB_SEARCH_INDEX: { [key: string]: string[] } = {
    [TABS.DASHBOARD]: ['overview', 'stats', 'summary', 'latest', 'recent', 'terminal status', 'recent verdict'],
    [TABS.PROJECTOR]: ['live', 'display', 'screen', 'broadcast', 'scoreboard', 'cinematic', 'announcement'],
    [TABS.GENERAL_SETTINGS]: [
        'event details', 'display', 'layout', 'users', 'access', 'instructions', 'data', 'continuity', 
        'backup', 'restore', 'institution', 'logo', 'fonts', 'malayalam', 'arabic', 'permissions', 
        'branding', 'typography', 'export', 'import', 'reset'
    ],
    [TABS.TEAMS_CATEGORIES]: ['houses', 'levels', 'groups', 'scopes', 'categories', 'team leader', 'assistant coordinator'],
    [TABS.ITEMS]: ['registry', 'participants', 'list', 'disciplines', 'entries', 'enrollment', 'performance type', 'medium', 'duration'],
    [TABS.GRADE_POINTS]: [
        'codes', 'grades', 'lots', 'mapping', 'results logic', 'prizes', 'scoring rules', 
        'lot machine', 'spin', 'batch assign', 'overrides', 'point tiers', 'range'
    ],
    [TABS.JUDGES_MANAGEMENT]: ['assignments', 'registry', 'coverage', 'officials', 'evaluators', 'adjudicators', 'assign items'],
    [TABS.DATA_ENTRY]: ['items', 'participants', 'registry', 'list', 'delegates', 'chest number', 'enrollment'],
    [TABS.SCHEDULE]: ['timeline', 'stage', 'venue', 'calendar', 'dates', 'time', 'slots', 'ai schedule', 'optimize', 'manual scheduling'],
    [TABS.ITEM_TIMER]: ['clock', 'stopwatch', 'bell', 'warning', 'stage control', 'mute', 'overtime', 'resonant bell'],
    [TABS.SCORING_RESULTS]: ['terminal', 'judgement', 'verdict', 'declaration', 'marks', 'points', 'scoring', 'mean mark', 'standing', 'unlock'],
    [TABS.POINTS]: ['analytics', 'leaderboard', 'standing', 'tally', 'rank', 'merit', 'contributors', 'toppers', 'individual ranking'],
    [TABS.REPORTS]: [
        'print', 'pdf', 'export', 'documents', 'checklist', 'profiles', 'cards', 'id cards', 
        'valuation sheet', 'matrix', 'manual', 'program manual', 'prize winners'
    ],
    [TABS.CREATIVE_STUDIO]: ['poster', 'certificate', 'design', 'graphics', 'visual', 'e-poster', 'templates', 'canvas', 'background', 'download image'],
};

// Pages accessible without authentication
export const GUEST_PERMISSIONS = [
  TABS.LANDING,
  TABS.DASHBOARD,
  TABS.CREATIVE_STUDIO,
  TABS.PROJECTOR,
  TABS.PARTICIPANT_PORTAL,
];

// Map each tab to a Tailwind color base
export const TAB_COLORS: { [key: string]: string } = {
    [TABS.LANDING]: 'emerald',
    [TABS.DASHBOARD]: 'sky',
    [TABS.PROJECTOR]: 'purple',
    [TABS.DATA_ENTRY]: 'emerald',
    [TABS.ITEMS]: 'teal',
    [TABS.TEAMS_CATEGORIES]: 'emerald',
    [TABS.GRADE_POINTS]: 'amber',
    [TABS.JUDGES_MANAGEMENT]: 'indigo',
    [TABS.SCHEDULE]: 'purple',
    [TABS.ITEM_TIMER]: 'orange',
    [TABS.SCORING_RESULTS]: 'rose',
    [TABS.GENERAL_SETTINGS]: 'zinc',
    [TABS.POINTS]: 'yellow',
    [TABS.REPORTS]: 'cyan',
    [TABS.CREATIVE_STUDIO]: 'pink',
    [TABS.PARTICIPANT_PORTAL]: 'emerald',
};

export const TAB_DISPLAY_NAMES: { [key: string]: string } = {
    [TABS.LANDING]: 'Welcome Home',
    [TABS.ITEMS]: 'Items & Participants',
    [TABS.CREATIVE_STUDIO]: 'E-Poster & Certificate',
    [TABS.ITEM_TIMER]: 'Stage Timer',
    [TABS.PROJECTOR]: 'Live Projector',
    [TABS.PARTICIPANT_PORTAL]: 'Participant Portal',
};

export const PAGES_WITH_GLOBAL_FILTERS = [
    TABS.DATA_ENTRY,
    TABS.ITEMS,
    TABS.POINTS,
    TABS.REPORTS,
    TABS.GRADE_POINTS,
    TABS.SCORING_RESULTS,
    TABS.ITEM_TIMER,
    TABS.JUDGES_MANAGEMENT,
];

export const USER_ROLES = {
    ADMIN: UserRole.ADMIN,
    MANAGER: UserRole.MANAGER,
    TEAM_LEADER: UserRole.TEAM_LEADER,
    THIRD_PARTY: UserRole.THIRD_PARTY,
    JUDGE: UserRole.JUDGE,
};

export const DEFAULT_PAGE_PERMISSIONS: { [key in UserRole]: string[] } = {
    [UserRole.ADMIN]: Object.values(TABS),
    [UserRole.MANAGER]: Object.values(TABS),
    [UserRole.TEAM_LEADER]: [
        TABS.LANDING,
        TABS.DASHBOARD,
        TABS.DATA_ENTRY,
        TABS.SCHEDULE,
        TABS.POINTS,
        TABS.REPORTS,
        TABS.CREATIVE_STUDIO,
        TABS.PARTICIPANT_PORTAL,
    ],
    [UserRole.THIRD_PARTY]: [
        TABS.LANDING,
        TABS.DASHBOARD,
        TABS.REPORTS,
        TABS.CREATIVE_STUDIO,
        TABS.SCHEDULE,
        TABS.PARTICIPANT_PORTAL,
    ],
    [UserRole.JUDGE]: [
        TABS.LANDING,
        TABS.DASHBOARD,
        TABS.SCORING_RESULTS,
        TABS.ITEM_TIMER,
        TABS.PARTICIPANT_PORTAL,
    ],
};

export const INITIALIZATION_SUB_PAGE_ICONS = {
    'Settings': Settings,
    'Teams & Categories': Users,
    'Items': ClipboardList,
    'Codes & Grades': Medal,
    'Judges & Assignments': Gavel,
};

export const SIDEBAR_GROUPS = [
    {
        title: 'Core',
        tabs: [
            TABS.DASHBOARD,
            TABS.PROJECTOR
        ]
    },
    {
        title: 'Setup & Registry',
        tabs: [
            TABS.GENERAL_SETTINGS,
            TABS.TEAMS_CATEGORIES,
            TABS.ITEMS,
            TABS.DATA_ENTRY,
            TABS.GRADE_POINTS,
            TABS.JUDGES_MANAGEMENT
        ]
    },
    {
        title: 'Live Operations',
        tabs: [
            TABS.SCHEDULE,
            TABS.ITEM_TIMER,
            TABS.SCORING_RESULTS
        ]
    },
    {
        title: 'Analytics & Media',
        tabs: [
            TABS.POINTS, 
            TABS.REPORTS, 
            TABS.CREATIVE_STUDIO
        ]
    }
];

export const MILESTONES = [10, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100];

export const getMilestoneState = (declaredResults: Result[], totalItemsCount: number) => {
    const count = declaredResults.length;
    if (totalItemsCount > 0 && count >= totalItemsCount) {
        return {
            isReached: true,
            isTotal: true,
            milestoneCount: count,
            results: declaredResults,
            label: 'Total Items Declaration',
        };
    }
    const reachedMilestones = MILESTONES.filter(m => m <= count);
    if (reachedMilestones.length === 0) {
        return {
            isReached: false,
            isTotal: false,
            milestoneCount: 0,
            results: [] as Result[],
            label: 'Pending Milestone 10',
        };
    }
    const activeMilestone = reachedMilestones[reachedMilestones.length - 1];
    return {
        isReached: true,
        isTotal: false,
        milestoneCount: activeMilestone,
        results: declaredResults.slice(0, activeMilestone),
        label: `After ${activeMilestone} Result Points`,
    };
};

export const getMilestoneRange = (declaredResults: Result[], totalItemsCount: number) => {
    const count = declaredResults.length;
    const isTotal = totalItemsCount > 0 && count >= totalItemsCount;
    const reachedMilestones = MILESTONES.filter(m => m <= count);

    if (!isTotal && reachedMilestones.length === 0) {
        return {
            isReached: false,
            milestone: 0,
            rangeLabel: 'Pending Milestone 10',
            results: [] as Result[],
        };
    }

    if (isTotal) {
        const lastMilestone = reachedMilestones.length > 0 ? reachedMilestones[reachedMilestones.length - 1] : 0;
        const startIdx = lastMilestone === 0 ? 0 : lastMilestone - 1;
        return {
            isReached: true,
            milestone: count,
            rangeLabel: `Final Results (${startIdx + 1} - ${count})`,
            results: declaredResults.slice(startIdx, count),
        };
    }

    const currentMilestone = reachedMilestones[reachedMilestones.length - 1];
    const prevMilestone = reachedMilestones.length > 1 ? reachedMilestones[reachedMilestones.length - 2] : 0;
    const startIdx = prevMilestone === 0 ? 0 : prevMilestone - 1;
    const endIdx = currentMilestone - 1;
    return {
        isReached: true,
        milestone: currentMilestone,
        rangeLabel: `Results ${startIdx + 1} - ${endIdx}`,
        results: declaredResults.slice(startIdx, endIdx),
    };
};
