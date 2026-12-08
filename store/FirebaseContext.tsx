import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback, useMemo, useRef } from 'react';
import {
  doc, onSnapshot, setDoc, getDoc, getDocs, deleteDoc,
  collection, query, where, orderBy, limit
} from 'firebase/firestore';
import { signInWithEmailAndPassword, signOut, onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { db, auth } from '../firebase/config';
import {
  AppState, User, UserRole, ItemType, ResultStatus, Result, TabulationEntry,
  ScheduledEvent, Team, Grade, Judge, CodeLetter, Participant, JudgeAssignment,
  Category, Item, PerformanceType, FontConfig, GeneralFontConfig, Template,
  Settings, Edition, Programme, ProgrammeStatus, ContinuityNote, ProgrammeBackup,
  AuditLogEntry, RoleTemplate, ManagerActionPermissions, ManagerPermissionAction,
  OwnershipRecord, ContinuityStatus
} from '../types';
import {
  DEFAULT_PAGE_PERMISSIONS, TABS, GUEST_PERMISSIONS, ADMIN_TABS,
  DEFAULT_MANAGER_ACTION_PERMISSIONS, DEFAULT_ROLE_TEMPLATES, ALL_MANAGER_WORKSPACE_TABS
} from '../constants';

const DEFAULT_EDITIONS: Edition[] = [
  {
    id: 'edition_1',
    editionNumber: 1,
    name: 'Amazio Knowledge Fest 2026',
    year: '2026',
    createdAt: '2026-01-01T00:00:00.000Z',
    isArchived: false,
  },
];

export const DEFAULT_PROGRAMME_ID = 'prog_default';

export const createEmptyAppState = (programmeId?: string, programmeName = 'Amazio Knowledge Fest 2026'): AppState => ({
  programmeId,
  settings: {
    organizingTeam: 'Amazio Committee',
    heading: programmeName,
    description: 'Official festival management terminal.',
    eventDates: [],
    maxItemsPerParticipant: { onStage: 5, offStage: 5 },
    maxTotalItemsPerParticipant: null,
    defaultParticipantsPerItem: 10,
    generalInstructions: `Welcome to ${programmeName}! Adhere to the schedule and rules.`,
    rankingStrategy: 'highest_mark',
    autoCodeAssignment: false,
    enableFloatingNav: false,
    mobileSidebarMode: 'floating',
    adminAccessCode: '1234',
    adminCodeProtectedEdits: {
      festivalEditions: false,
      institutionCore: false,
      eventBranding: false,
      homePage: false,
      operators: false,
    },
    eventDays: [],
    stages: [],
    timeSlots: [],
    scheduleDisplayPriority: 'TIME_FIRST',
    projector: {
      showResults: true,
      showLeaderboard: true,
      showStats: true,
      showUpcoming: true,
      resultsLimit: 3,
      pointsLimit: 10,
      rotationSpeed: 12000,
    },
    defaultPoints: {
      single: { first: 5, second: 3, third: 1 },
      group: { first: 10, second: 7, third: 5 },
    },
    standingRewards: {
      single: { first: 0, second: 0, third: 0 },
      group: { first: 0, second: 0, third: 0 },
    },
    reportSettings: {
      heading: `${programmeName} Report`,
      description: 'Official Documentation',
      header: `${programmeName} Manager`,
      footer: 'Amazio Edition',
      defaultShowHeader: true,
      defaultShowFooter: true,
    },
    institutionDetails: { name: '', address: '', email: '', contactNumber: '', description: '', logoUrl: '' },
    branding: { typographyUrl: '', teamLogoUrl: '' },
    homePage: {
      badgeText: 'The Rooted Tree',
      editionText: '2026 EDITION',
      heroTitle: 'AMAZIO',
      heroQuote: '"Where Art Meets Orchestration"',
      heroDescription: 'Welcome to the official management terminal for the Art Fest. Explore live results, schedules, and the creative studio through our public channels.',
      portalTitle: 'Operator Access',
      portalSubtitle: 'Secure Core Authentication',
      showStats: true,
      showLiveDashboardBtn: true,
      showLiveProjectorBtn: true,
      showCreativeStudioBtn: true,
      customHeroBannerUrl: '',
    },
  },
  instructions: {},
  lotPool: [],
  customFonts: {},
  generalCustomFonts: [],
  customTemplates: [],
  customFooters: [],
  customBackgrounds: [],
  categories: [],
  teams: [],
  items: [],
  gradePoints: { single: [], group: [] },
  codeLetters: [],
  participants: [],
  schedule: [],
  judgeAssignments: [],
  tabulation: [],
  results: [],
  judges: [],
  users: [
    { id: 'user_admin_01', username: 'Admin', role: UserRole.ADMIN, email: 'admin@artfest.com', status: 'active' },
    { id: 'user_amazio_01', username: 'Amazio', role: UserRole.MANAGER, email: 'amazio@artfest.com', status: 'active', assignedProgrammeIds: [DEFAULT_PROGRAMME_ID], defaultProgrammeId: DEFAULT_PROGRAMME_ID },
    { id: 'user_gemini_01', username: 'Gemini', role: UserRole.MANAGER, email: 'gemini@artfest.com', status: 'active', assignedProgrammeIds: [DEFAULT_PROGRAMME_ID], defaultProgrammeId: DEFAULT_PROGRAMME_ID },
  ],
  permissions: DEFAULT_PAGE_PERMISSIONS,
});

const defaultState: AppState = createEmptyAppState(DEFAULT_PROGRAMME_ID);

const SETTINGS_DOC_MAPPING: Record<string, (keyof Settings)[]> = {
  settings_core: ['organizingTeam', 'heading', 'description', 'eventDates'],
  settings_constraints: ['maxItemsPerParticipant', 'maxTotalItemsPerParticipant', 'defaultParticipantsPerItem'],
  settings_logistics: ['eventDays', 'stages', 'timeSlots', 'scheduleDisplayPriority'],
  settings_scoring: ['defaultPoints', 'rankingStrategy', 'autoCodeAssignment', 'standingRewards'],
  settings_projector: ['projector'],
  settings_institution: ['institutionDetails'],
  settings_branding: ['branding'],
  settings_reports: ['reportSettings'],
  settings_ux: ['generalInstructions', 'enableFloatingNav', 'mobileSidebarMode'],
  settings_homePage: ['homePage'],
  settings_security: ['adminAccessCode', 'adminCodeProtectedEdits'],
};

const PROG_DATA_KEYS = [
  'categories', 'teams', 'items', 'gradePoints', 'codeLetters', 'participants',
  'schedule', 'judgeAssignments', 'tabulation', 'results', 'judges', 'users',
  'permissions', 'instructions', 'lotPool', 'customFonts', 'generalCustomFonts',
  'customTemplates', 'customFooters', 'customBackgrounds',
];

const ALL_WORKSPACE_DOC_KEYS = [
  ...PROG_DATA_KEYS,
  ...Object.keys(SETTINGS_DOC_MAPPING),
];

const isPermissionDeniedError = (err: any): boolean => {
  const code = String(err?.code || '').toLowerCase();
  const msg = String(err?.message || '').toLowerCase();
  return code === 'permission-denied' || msg.includes('missing or insufficient permissions');
};

const compatDataDocId = (programmeId: string, key: string) => `mp_data_${programmeId}__${key}`;
const compatBackupsDocId = (programmeId: string) => `mp_backups_${programmeId}`;
const compatBackupSnapDocId = (programmeId: string, backupId: string) => `mp_backup_${programmeId}__${backupId}`;

const cleanData = (data: any): any => {
  if (Array.isArray(data)) return data.map(cleanData);
  if (data !== null && typeof data === 'object') {
    return Object.fromEntries(
      Object.entries(data)
        .filter(([_, value]) => value !== undefined)
        .map(([key, value]) => [key, cleanData(value)])
    );
  }
  return data;
};

const toEmail = (username: string) => `${username.trim().toLowerCase()}@artfest.com`;
const isAdminHandle = (user?: User | null) => user?.username?.trim().toLowerCase() === 'admin';
const isManagerRole = (user?: User | null) =>
  !!user && !isAdminHandle(user) && String(user.role || '').trim().toLowerCase() === 'manager';

const ALL_SETTINGS_SUBVIEWS = ['details', 'display', 'users', 'instructions', 'data'];

export const normalizeManagerPermissions = (
  raw?: Partial<ManagerActionPermissions> | null,
  prev?: Partial<ManagerActionPermissions> | null
): ManagerActionPermissions => {
  const actions = {
    ...DEFAULT_MANAGER_ACTION_PERMISSIONS.actions,
    ...(raw?.actions || {}),
  };

  let visibleTabs = Array.isArray(raw?.visibleTabs)
    ? Array.from(new Set(raw.visibleTabs))
    : [...DEFAULT_MANAGER_ACTION_PERMISSIONS.visibleTabs];

  let allowedSettingsSubViews = Array.isArray(raw?.allowedSettingsSubViews)
    ? Array.from(new Set(raw.allowedSettingsSubViews))
    : [...DEFAULT_MANAGER_ACTION_PERMISSIONS.allowedSettingsSubViews];

  // Detect explicit Settings enablement intent when turning Settings on from a previously blocked state
  const prevSettingsAllowed = prev
    ? prev.allowSettingsAccess !== false &&
      (prev.actions?.manage ?? true) &&
      (prev.visibleTabs || []).includes(TABS.GENERAL_SETTINGS)
    : false;

  let allowSettingsAccess = raw?.allowSettingsAccess !== undefined ? !!raw.allowSettingsAccess : true;

  // Keep Settings tab visibility, Manage capability, allowSettingsAccess, and sub-views consistent:
  if (raw?.allowSettingsAccess === false && prev?.allowSettingsAccess !== false) {
    // Explicitly blocked Settings toggle
    visibleTabs = visibleTabs.filter(t => t !== TABS.GENERAL_SETTINGS);
  } else if (prev && prevSettingsAllowed && !visibleTabs.includes(TABS.GENERAL_SETTINGS)) {
    // Explicitly unchecked Settings tab in Sidebar Visibility
    allowSettingsAccess = false;
  } else if (prev && prev.actions?.manage && !actions.manage) {
    // Explicitly turned off Manage capability
    allowSettingsAccess = false;
    visibleTabs = visibleTabs.filter(t => t !== TABS.GENERAL_SETTINGS);
  } else if (
    (raw?.allowSettingsAccess === true && prev?.allowSettingsAccess === false) ||
    (visibleTabs.includes(TABS.GENERAL_SETTINGS) && prev && !(prev.visibleTabs || []).includes(TABS.GENERAL_SETTINGS))
  ) {
    // Explicitly re-enabled Settings via either toggle or sidebar checkbox
    allowSettingsAccess = true;
    actions.manage = true;
    if (!visibleTabs.includes(TABS.GENERAL_SETTINGS)) {
      visibleTabs = [...visibleTabs, TABS.GENERAL_SETTINGS];
    }
    if (allowedSettingsSubViews.length === 0) {
      allowedSettingsSubViews = [...ALL_SETTINGS_SUBVIEWS];
    }
  }

  // Strictly require all 4 Settings conditions for canonical enforcement
  if (!actions.manage || !visibleTabs.includes(TABS.GENERAL_SETTINGS) || allowedSettingsSubViews.length === 0) {
    allowSettingsAccess = false;
    visibleTabs = visibleTabs.filter(t => t !== TABS.GENERAL_SETTINGS);
  }

  return {
    ...DEFAULT_MANAGER_ACTION_PERMISSIONS,
    ...(raw || {}),
    actions,
    visibleTabs,
    allowSettingsAccess,
    allowedSettingsSubViews,
  };
};

interface FirebaseContextType {
  state: AppState | null;
  currentUser: User | null;
  firebaseUser: FirebaseUser | null;
  loading: boolean;
  isOnline: boolean;

  // Multi-Programme Isolation & Continuity
  isRootAdmin: boolean;
  isDeactivatedUser: boolean;
  isReadOnlyPreview: boolean;
  previewManagerId: string | null;
  programmes: Programme[];
  activeProgrammeId: string | null;
  activeProgramme: Programme | null;
  switchProgramme: (programmeId: string) => Promise<{ ok: boolean; error?: string }>;
  openReadOnlyPreview: (programmeId: string, managerId?: string) => Promise<void>;
  exitReadOnlyPreview: () => void;
  adminActiveTab: string;
  setAdminActiveTab: (tab: string) => void;
  globalUsers: User[];
  roleTemplates: RoleTemplate[];
  auditLogs: AuditLogEntry[];
  programmeBackups: ProgrammeBackup[];
  allProgrammesData: Record<string, AppState>;
  loadingAllProgrammes: boolean;
  refreshAllProgrammesData: () => Promise<void>;
  syncStatus: 'synced' | 'saving' | 'offline' | 'error';
  lastSavedAt: string | null;

  // Permission Helpers
  hasPermission: (tab: string) => boolean;
  hasActionPermission: (action: ManagerPermissionAction) => boolean;
  hasSettingsSubViewPermission: (subView: string) => boolean;
  getEffectiveManagerPermissions: (user?: User | null) => ManagerActionPermissions;

  // Admin & Continuity Operations
  createProgramme: (payload: {
    name: string;
    editionNumber: number;
    editionYear: string;
    description?: string;
    status?: ProgrammeStatus;
    assignedManagerIds?: string[];
    templateSourceProgrammeId?: string;
  }) => Promise<Programme>;
  updateProgramme: (programme: Programme, auditSummary?: string) => Promise<void>;
  changeProgrammeStatus: (programmeId: string, status: ProgrammeStatus, reason?: string) => Promise<void>;
  assignProgrammeManagers: (programmeId: string, managerIds: string[], primaryManagerId?: string) => Promise<void>;
  deleteProgramme: (programmeId: string) => Promise<void>;
  createManagerAccount: (payload: {
    username: string;
    fullName?: string;
    phone?: string;
    department?: string;
    notes?: string;
    assignedProgrammeIds?: string[];
    actionPermissions?: ManagerActionPermissions;
  }) => Promise<User>;
  updateManagerAccount: (user: User) => Promise<void>;
  toggleManagerStatus: (managerId: string, status: 'active' | 'inactive') => Promise<void>;
  resetManagerAccess: (managerId: string) => Promise<void>;
  updateManagerPermissions: (managerId: string, permissions: ManagerActionPermissions) => Promise<void>;
  saveRoleTemplate: (template: RoleTemplate) => Promise<void>;
  deleteRoleTemplate: (templateId: string) => Promise<void>;
  addContinuityNote: (programmeId: string, content: string, category?: ContinuityNote['category']) => Promise<void>;
  deleteContinuityNote: (programmeId: string, noteId: string) => Promise<void>;
  transferParticipants: (payload: {
    participantIds: string[];
    fromProgrammeId: string;
    toProgrammeId: string;
    toManagerId?: string;
    reason?: string;
  }) => Promise<{ transferred: number; skippedDuplicates: string[]; warnings: string[] }>;
  assignParticipantOwnership: (payload: {
    programmeId: string;
    participantIds: string[];
    managerId: string;
    reason?: string;
  }) => Promise<void>;
  createProgrammeBackup: (programmeId: string, label: string, type?: ProgrammeBackup['type']) => Promise<ProgrammeBackup>;
  restoreProgrammeBackup: (programmeId: string, backup: ProgrammeBackup, createPreRestoreBackup?: boolean) => Promise<void>;
  resetProgrammeData: (programmeId: string, confirmationName: string) => Promise<{ ok: boolean; error?: string; backupId?: string }>;
  exportProgrammeJson: (programmeId: string) => Promise<void>;
  importProgrammeJson: (programmeId: string, file: File) => Promise<{ ok: boolean; error?: string }>;
  logAuditEvent: (entry: Omit<AuditLogEntry, 'id' | 'timestamp' | 'actor' | 'actorId' | 'actorRole'>) => Promise<void>;

  // Existing Edition & Workspace Filters / Views
  activeEditionId: string;
  activeEdition: Edition | null;
  editions: Edition[];
  switchEdition: (id: string) => Promise<void>;
  createEdition: (payload: { name: string; editionNumber: number; year: string | number; copyStructure?: boolean }) => Promise<void>;
  updateEdition: (payload: Edition) => Promise<void>;
  deleteEdition: (id: string) => Promise<void>;

  globalFilters: { teamId: string[]; categoryId: string[]; performanceType: string[]; itemType: string[]; itemId: string[]; status: ResultStatus[]; date: string[]; stage: string[]; assignmentStatus: string[] };
  setGlobalFilters: React.Dispatch<React.SetStateAction<{ teamId: string[]; categoryId: string[]; performanceType: string[]; itemType: string[]; itemId: string[]; status: ResultStatus[]; date: string[]; stage: string[]; assignmentStatus: string[] }>>;
  globalSearchTerm: string;
  setGlobalSearchTerm: React.Dispatch<React.SetStateAction<string>>;
  dataEntryView: 'ITEMS' | 'PARTICIPANTS';
  setDataEntryView: (view: 'ITEMS' | 'PARTICIPANTS') => void;
  itemsSubView: 'ITEMS' | 'PARTICIPANTS';
  setItemsSubView: (v: 'ITEMS' | 'PARTICIPANTS') => void;
  teamsSubView: 'TEAMS' | 'CATEGORIES';
  setTeamsSubView: (v: 'TEAMS' | 'CATEGORIES') => void;
  gradeSubView: 'CODES' | 'GRADES';
  setGradeSubView: (v: 'CODES' | 'GRADES') => void;
  scoringSubView: 'QUEUE' | 'LEDGER';
  setScoringSubView: (v: 'QUEUE' | 'LEDGER') => void;
  judgesSubView: 'ASSIGNMENTS' | 'REGISTRY' | 'OVERVIEW';
  setJudgesSubView: (v: 'ASSIGNMENTS' | 'REGISTRY' | 'OVERVIEW') => void;
  settingsSubView: string;
  setSettingsSubView: (v: string) => void;

  login: (username: string, pass: string, remember?: boolean) => Promise<void>;
  logout: () => Promise<void>;
  updateSettings: (payload: Partial<Settings>) => Promise<void>;
  updateLotPool: (pool: string[]) => Promise<void>;
  updateCustomFonts: (fonts: AppState['customFonts']) => Promise<void>;
  updateGeneralCustomFonts: (fonts: GeneralFontConfig[]) => Promise<void>;
  updateCustomBackgrounds: (bgs: string[]) => Promise<void>;

  addCategory: (payload: Omit<Category, 'id'>) => Promise<void>;
  addMultipleCategories: (payload: Category[]) => Promise<void>;
  updateCategory: (payload: Category) => Promise<void>;
  reorderCategories: (payload: Category[]) => Promise<void>;
  deleteMultipleCategories: (ids: string[]) => Promise<void>;

  addTeam: (payload: Omit<Team, 'id'>) => Promise<void>;
  addMultipleTeams: (payload: Team[]) => Promise<void>;
  updateTeam: (payload: Team) => Promise<void>;
  reorderTeams: (payload: Team[]) => Promise<void>;
  deleteMultipleTeams: (ids: string[]) => Promise<void>;

  addItem: (payload: Omit<Item, 'id'>) => Promise<void>;
  addMultipleItems: (payload: Item[]) => Promise<void>;
  updateItem: (payload: Item) => Promise<void>;
  deleteMultipleItems: (ids: string[]) => Promise<void>;

  addGrade: (payload: { itemType: 'single' | 'group'; grade: Omit<Grade, 'id'> }) => Promise<void>;
  updateGrade: (payload: { itemType: 'single' | 'group'; grade: Grade }) => Promise<void>;
  deleteGrade: (payload: { itemType: 'single' | 'group'; gradeId: string }) => Promise<void>;

  addCodeLetter: (payload: Omit<CodeLetter, 'id'>) => Promise<void>;
  addMultipleCodeLetters: (payload: CodeLetter[]) => Promise<void>;
  updateCodeLetter: (payload: CodeLetter) => Promise<void>;
  reorderCodeLetters: (payload: CodeLetter[]) => Promise<void>;
  deleteCodeLetter: (id: string) => Promise<void>;
  deleteMultipleCodeLetters: (ids: string[]) => Promise<void>;

  addJudge: (payload: Omit<Judge, 'id'>) => Promise<void>;
  updateJudge: (payload: Judge) => Promise<void>;
  reorderJudges: (payload: Judge[]) => Promise<void>;
  deleteMultipleJudges: (ids: string[]) => Promise<void>;
  updateItemJudges: (payload: Omit<JudgeAssignment, 'id'>) => Promise<void>;
  setJudgeAssignments: (payload: JudgeAssignment[]) => Promise<void>;

  addParticipant: (payload: Omit<Participant, 'id'>) => Promise<void>;
  addMultipleParticipants: (payload: Participant[]) => Promise<void>;
  updateParticipant: (payload: Participant) => Promise<void>;
  updateMultipleParticipants: (payload: Participant[]) => Promise<void>;
  deleteMultipleParticipants: (ids: string[]) => Promise<void>;

  setSchedule: (payload: ScheduledEvent[]) => Promise<void>;
  addScheduleEvent: (payload: ScheduledEvent) => Promise<void>;
  deleteScheduleEvent: (id: string) => Promise<void>;
  deleteMultipleScheduleEvents: (ids: string[]) => Promise<void>;
  clearSchedule: () => Promise<void>;

  updateTabulationEntry: (payload: TabulationEntry) => Promise<void>;
  updateMultipleTabulationEntries: (payload: TabulationEntry[]) => Promise<void>;
  deleteEventTabulation: (itemId: string) => Promise<void>;
  saveResult: (payload: Result) => Promise<void>;

  addUser: (payload: Omit<User, 'id'>) => Promise<void>;
  updateUser: (payload: User) => Promise<void>;
  deleteUser: (id: string) => Promise<void>;
  updatePermissions: (payload: { role: UserRole; pages: string[] }) => Promise<void>;
  updateInstruction: (payload: { page: string; text: string }) => Promise<void>;
  backupData: () => void;
  restoreData: (file: File) => Promise<void>;
  resetSystem: () => Promise<void>;
  resetPoints: () => Promise<void>;
}

const defaultContextValue: FirebaseContextType = {
  state: defaultState,
  currentUser: null,
  firebaseUser: null,
  loading: false,
  isOnline: true,
  isRootAdmin: false,
  isDeactivatedUser: false,
  isReadOnlyPreview: false,
  previewManagerId: null,
  programmes: [],
  activeProgrammeId: DEFAULT_PROGRAMME_ID,
  activeProgramme: null,
  switchProgramme: async () => ({ ok: true }),
  openReadOnlyPreview: async () => {},
  exitReadOnlyPreview: () => {},
  adminActiveTab: ADMIN_TABS.OVERVIEW,
  setAdminActiveTab: () => {},
  globalUsers: defaultState.users,
  roleTemplates: DEFAULT_ROLE_TEMPLATES,
  auditLogs: [],
  programmeBackups: [],
  allProgrammesData: {},
  loadingAllProgrammes: false,
  refreshAllProgrammesData: async () => {},
  syncStatus: 'synced',
  lastSavedAt: null,
  hasPermission: () => true,
  hasActionPermission: () => true,
  hasSettingsSubViewPermission: () => true,
  getEffectiveManagerPermissions: () => DEFAULT_MANAGER_ACTION_PERMISSIONS,
  createProgramme: async () => ({
    id: 'prog_temp',
    name: 'Temp',
    editionNumber: 1,
    editionYear: '2026',
    status: 'Draft',
    assignedManagerIds: [],
    assignedManagerEmails: [],
    createdAt: '',
    updatedAt: '',
  }),
  updateProgramme: async () => {},
  changeProgrammeStatus: async () => {},
  assignProgrammeManagers: async () => {},
  deleteProgramme: async () => {},
  createManagerAccount: async () => ({ id: 'u', username: 'u', role: UserRole.MANAGER }),
  updateManagerAccount: async () => {},
  toggleManagerStatus: async () => {},
  resetManagerAccess: async () => {},
  updateManagerPermissions: async () => {},
  saveRoleTemplate: async () => {},
  deleteRoleTemplate: async () => {},
  addContinuityNote: async () => {},
  deleteContinuityNote: async () => {},
  transferParticipants: async () => ({ transferred: 0, skippedDuplicates: [], warnings: [] }),
  assignParticipantOwnership: async () => {},
  createProgrammeBackup: async () => ({
    id: 'b',
    programmeId: '',
    programmeName: '',
    label: '',
    type: 'manual',
    createdBy: '',
    createdAt: '',
    snapshot: {},
  }),
  restoreProgrammeBackup: async () => {},
  resetProgrammeData: async () => ({ ok: false }),
  exportProgrammeJson: async () => {},
  importProgrammeJson: async () => ({ ok: false }),
  logAuditEvent: async () => {},
  activeEditionId: 'edition_1',
  activeEdition: DEFAULT_EDITIONS[0],
  editions: DEFAULT_EDITIONS,
  switchEdition: async () => {},
  createEdition: async () => {},
  updateEdition: async () => {},
  deleteEdition: async () => {},
  globalFilters: { teamId: [], categoryId: [], performanceType: [], itemType: [], itemId: [], status: [], date: [], stage: [], assignmentStatus: [] },
  setGlobalFilters: () => {},
  globalSearchTerm: '',
  setGlobalSearchTerm: () => {},
  dataEntryView: 'ITEMS',
  setDataEntryView: () => {},
  itemsSubView: 'ITEMS',
  setItemsSubView: () => {},
  teamsSubView: 'TEAMS',
  setTeamsSubView: () => {},
  gradeSubView: 'CODES',
  setGradeSubView: () => {},
  scoringSubView: 'QUEUE',
  setScoringSubView: () => {},
  judgesSubView: 'ASSIGNMENTS',
  setJudgesSubView: () => {},
  settingsSubView: 'details',
  setSettingsSubView: () => {},
  login: async () => {},
  logout: async () => {},
  updateSettings: async () => {},
  updateLotPool: async () => {},
  updateCustomFonts: async () => {},
  updateGeneralCustomFonts: async () => {},
  updateCustomBackgrounds: async () => {},
  addCategory: async () => {},
  addMultipleCategories: async () => {},
  updateCategory: async () => {},
  reorderCategories: async () => {},
  deleteMultipleCategories: async () => {},
  addTeam: async () => {},
  addMultipleTeams: async () => {},
  updateTeam: async () => {},
  reorderTeams: async () => {},
  deleteMultipleTeams: async () => {},
  addItem: async () => {},
  addMultipleItems: async () => {},
  updateItem: async () => {},
  deleteMultipleItems: async () => {},
  addGrade: async () => {},
  updateGrade: async () => {},
  deleteGrade: async () => {},
  addCodeLetter: async () => {},
  addMultipleCodeLetters: async () => {},
  updateCodeLetter: async () => {},
  reorderCodeLetters: async () => {},
  deleteCodeLetter: async () => {},
  deleteMultipleCodeLetters: async () => {},
  addJudge: async () => {},
  updateJudge: async () => {},
  reorderJudges: async () => {},
  deleteMultipleJudges: async () => {},
  updateItemJudges: async () => {},
  setJudgeAssignments: async () => {},
  addParticipant: async () => {},
  addMultipleParticipants: async () => {},
  updateParticipant: async () => {},
  updateMultipleParticipants: async () => {},
  deleteMultipleParticipants: async () => {},
  setSchedule: async () => {},
  addScheduleEvent: async () => {},
  deleteScheduleEvent: async () => {},
  deleteMultipleScheduleEvents: async () => {},
  clearSchedule: async () => {},
  updateTabulationEntry: async () => {},
  updateMultipleTabulationEntries: async () => {},
  deleteEventTabulation: async () => {},
  saveResult: async () => {},
  addUser: async () => {},
  updateUser: async () => {},
  deleteUser: async () => {},
  updatePermissions: async () => {},
  updateInstruction: async () => {},
  backupData: () => {},
  restoreData: async () => {},
  resetSystem: async () => {},
  resetPoints: async () => {},
};

export const FirebaseContext = createContext<FirebaseContextType>(defaultContextValue);

const BASE_COLLECTION = 'artfest_v2';

const assembleAppStateFromDocs = (docsMap: Record<string, any>, programmeId?: string): AppState => {
  const base = createEmptyAppState(programmeId);
  const next: AppState = { ...base };

  Object.entries(docsMap).forEach(([key, value]) => {
    if (key.startsWith('settings_') && value && typeof value === 'object') {
      next.settings = { ...next.settings, ...value };
      return;
    }
    if (key === 'gradePoints' && value && typeof value === 'object') {
      next.gradePoints = {
        single: Array.isArray(value.single) ? value.single : base.gradePoints.single,
        group: Array.isArray(value.group) ? value.group : base.gradePoints.group,
      };
      return;
    }
    if (key === 'codeLetters') {
      const list = Array.isArray(value) ? value : [];
      next.codeLetters = list.map((c: any, idx: number) => ({
        ...c,
        id: c?.id || `c_${c?.code || 'code'}_${idx}_${Date.now()}`,
      }));
      return;
    }
    if (key === 'users') {
      const list = Array.isArray(value) ? value : base.users;
      next.users = list.map((u: any) => {
        const isAdm = u.username?.trim().toLowerCase() === 'admin';
        return {
          ...u,
          username: isAdm ? 'Admin' : u.username,
          email: u.email || toEmail(u.username || ''),
          status: u.status || 'active',
          role: isAdm ? UserRole.ADMIN : (u.role === UserRole.ADMIN ? UserRole.MANAGER : u.role),
        };
      });
      return;
    }
    if (key in base) {
      const defaultVal = (base as any)[key];
      if (Array.isArray(defaultVal)) {
        (next as any)[key] = Array.isArray(value) ? value : defaultVal;
      } else if (value !== null && value !== undefined) {
        (next as any)[key] = value;
      }
    }
  });

  return next;
};

export const FirebaseProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AppState | null>(null);
  const [legacyState, setLegacyState] = useState<AppState | null>(null);
  const [globalUsers, setGlobalUsers] = useState<User[]>(defaultState.users);
  const [globalUsersLoaded, setGlobalUsersLoaded] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [workspaceLoading, setWorkspaceLoading] = useState(false);
  const [legacyLoadingMap, setLegacyLoadingMap] = useState<Record<string, boolean>>({});
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [syncStatus, setSyncStatus] = useState<'synced' | 'saving' | 'offline' | 'error'>(
    navigator.onLine ? 'synced' : 'offline'
  );
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);

  const [programmes, setProgrammes] = useState<Programme[]>([]);
  const [programmesLoaded, setProgrammesLoaded] = useState(false);
  const [activeProgrammeId, setActiveProgrammeId] = useState<string | null>(() => {
    try {
      return localStorage.getItem('artfest_active_programme') || null;
    } catch {
      return null;
    }
  });
  const [readOnlyPreviewProgrammeId, setReadOnlyPreviewProgrammeId] = useState<string | null>(null);
  const [previewManagerId, setPreviewManagerId] = useState<string | null>(null);
  const [adminActiveTab, setAdminActiveTab] = useState<string>(ADMIN_TABS.OVERVIEW);

  const [roleTemplates, setRoleTemplates] = useState<RoleTemplate[]>(DEFAULT_ROLE_TEMPLATES);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [programmeBackups, setProgrammeBackups] = useState<ProgrammeBackup[]>([]);
  const [allProgrammesData, setAllProgrammesData] = useState<Record<string, AppState>>({});
  const [loadingAllProgrammes, setLoadingAllProgrammes] = useState(false);

  const [storageMode, setStorageMode] = useState<'native' | 'compat'>('native');
  const storageModeRef = useRef<'native' | 'compat'>('native');
  const [totalRegistryCount, setTotalRegistryCount] = useState<number>(0);

  const activateCompatMode = useCallback(() => {
    if (storageModeRef.current !== 'compat') {
      storageModeRef.current = 'compat';
      setStorageMode('compat');
    }
  }, []);

  const migrationRanRef = useRef(false);

  const [globalFilters, setGlobalFilters] = useState({
    teamId: [] as string[],
    categoryId: [] as string[],
    performanceType: [] as string[],
    itemType: [] as string[],
    itemId: [] as string[],
    status: [] as ResultStatus[],
    date: [] as string[],
    stage: [] as string[],
    assignmentStatus: [] as string[],
  });
  const [globalSearchTerm, setGlobalSearchTerm] = useState('');

  const [dataEntryView, setDataEntryView] = useState<'ITEMS' | 'PARTICIPANTS'>('ITEMS');
  const [itemsSubView, setItemsSubView] = useState<'ITEMS' | 'PARTICIPANTS'>('ITEMS');
  const [teamsSubView, setTeamsSubView] = useState<'TEAMS' | 'CATEGORIES'>('TEAMS');
  const [gradeSubView, setGradeSubView] = useState<'CODES' | 'GRADES'>('CODES');
  const [scoringSubView, setScoringSubView] = useState<'QUEUE' | 'LEDGER'>('QUEUE');
  const [judgesSubView, setJudgesSubView] = useState<'ASSIGNMENTS' | 'REGISTRY' | 'OVERVIEW'>('ASSIGNMENTS');
  const [settingsSubView, setSettingsSubView] = useState('details');

  const [editions, setEditions] = useState<Edition[]>(() => {
    try {
      const saved = localStorage.getItem('artfest_editions');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return DEFAULT_EDITIONS;
  });

  const [activeEditionId, setActiveEditionId] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('artfest_active_edition');
      if (saved) return saved;
    } catch {}
    return 'edition_1';
  });

  const activeEdition = useMemo(() => {
    return editions.find(e => e.id === activeEditionId) || editions[0] || DEFAULT_EDITIONS[0];
  }, [editions, activeEditionId]);

  useEffect(() => {
    const handleStatusChange = () => {
      const online = navigator.onLine;
      setIsOnline(online);
      setSyncStatus(online ? 'synced' : 'offline');
    };
    window.addEventListener('online', handleStatusChange);
    window.addEventListener('offline', handleStatusChange);
    return () => {
      window.removeEventListener('online', handleStatusChange);
      window.removeEventListener('offline', handleStatusChange);
    };
  }, []);

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthLoading(false);
    });
    return () => unsubscribeAuth();
  }, []);

  // Derive authenticated operator from globalUsers or active workspace users
  const firebaseEmail = useMemo(() => (firebaseUser?.email || '').trim().toLowerCase(), [firebaseUser]);
  const firebaseUsername = useMemo(() => firebaseEmail.split('@')[0] || '', [firebaseEmail]);
  const isRootAdmin = useMemo(() => !!firebaseUser && firebaseUsername === 'admin', [firebaseUser, firebaseUsername]);

  const currentUser: User | null = useMemo(() => {
    if (!firebaseUser || !firebaseUsername) return null;
    const matchFn = (u: User) =>
      u.username?.trim().toLowerCase() === firebaseUsername || u.email?.trim().toLowerCase() === firebaseEmail;

    const globalMatches = globalUsers.filter(matchFn);
    const activeStateMatch = (state?.users || []).find(matchFn) || null;

    // Prefer the authoritative global record that holds Admin-assigned actionPermissions / status
    const fromGlobal =
      globalMatches.find(u => !!u.actionPermissions) ||
      globalMatches[globalMatches.length - 1] ||
      null;

    if (fromGlobal) {
      if (fromGlobal.status === 'inactive' && !isAdminHandle(fromGlobal)) {
        return null;
      }
      if (activeStateMatch && !fromGlobal.actionPermissions && activeStateMatch.actionPermissions) {
        return { ...fromGlobal, actionPermissions: activeStateMatch.actionPermissions };
      }
      return fromGlobal;
    }

    if (activeStateMatch) {
      if (activeStateMatch.status === 'inactive' && !isAdminHandle(activeStateMatch)) {
        return null;
      }
      return activeStateMatch;
    }
    return null;
  }, [firebaseUser, firebaseUsername, firebaseEmail, globalUsers, state?.users]);

  const isDeactivatedUser = useMemo(() => {
    if (!firebaseUser || !firebaseUsername) return false;
    const found =
      globalUsers.find(u => u.username?.trim().toLowerCase() === firebaseUsername) ||
      (state?.users || []).find(u => u.username?.trim().toLowerCase() === firebaseUsername);
    return !!found && found.status === 'inactive' && !isAdminHandle(found);
  }, [firebaseUser, firebaseUsername, globalUsers, state?.users]);

  // 1. Subscribe to global users registry (when signed in)
  useEffect(() => {
    if (!firebaseUser) {
      setGlobalUsers(defaultState.users);
      setGlobalUsersLoaded(true);
      return;
    }
    setGlobalUsersLoaded(false);
    const unsub = onSnapshot(
      doc(db, BASE_COLLECTION, 'users'),
      (snap) => {
        const val = snap.data()?.value;
        if (Array.isArray(val) && val.length > 0) {
          const sanitized: User[] = val.map((u: any) => {
            const isAdm = u.username?.trim().toLowerCase() === 'admin';
            const rawRole = String(u.role || '').trim();
            const normalizedRole = isAdm
              ? UserRole.ADMIN
              : rawRole.toLowerCase() === 'admin' || rawRole.toLowerCase() === 'manager'
              ? UserRole.MANAGER
              : (u.role as UserRole);
            return {
              ...u,
              username: isAdm ? 'Admin' : u.username,
              email: u.email || toEmail(u.username || ''),
              status: u.status || 'active',
              role: normalizedRole,
            };
          });
          // Deduplicate by lowercase username while preserving permission-configured entry
          const dedupedMap = new Map<string, User>();
          sanitized.forEach(u => {
            const key = (u.username || u.id || '').trim().toLowerCase();
            if (!key) return;
            const prev = dedupedMap.get(key);
            if (!prev) {
              dedupedMap.set(key, u);
            } else {
              dedupedMap.set(key, {
                ...prev,
                ...u,
                actionPermissions: u.actionPermissions || prev.actionPermissions,
                assignedProgrammeIds: u.assignedProgrammeIds?.length ? u.assignedProgrammeIds : prev.assignedProgrammeIds,
              });
            }
          });
          setGlobalUsers(Array.from(dedupedMap.values()));
        }
        setGlobalUsersLoaded(true);
      },
      (err) => {
        console.warn('Global users listener skipped or restricted:', err?.message);
        setGlobalUsersLoaded(true);
      }
    );
    return () => unsub();
  }, [firebaseUser]);

  // 2. Subscribe to legacy / public showcase artfest_v2 docs (used for public landing page & initial migration source)
  useEffect(() => {
    const publicKeys = [
      'settings_core', 'settings_homePage', 'settings_branding', 'settings_projector',
      'settings_ux', 'categories', 'teams', 'items', 'participants', 'schedule',
      'results', 'gradePoints', 'customFonts', 'generalCustomFonts', 'customBackgrounds',
      'customTemplates', 'customFooters', 'codeLetters', 'judgeAssignments', 'tabulation',
      'judges', 'instructions', 'lotPool', 'permissions',
      'settings_constraints', 'settings_logistics', 'settings_scoring',
      'settings_institution', 'settings_reports',
    ];
    const initialMap: Record<string, boolean> = {};
    publicKeys.forEach(k => { initialMap[k] = true; });
    setLegacyLoadingMap(initialMap);

    const legacyDocsBuffer: Record<string, any> = {};
    const unsubs = publicKeys.map(key =>
      onSnapshot(
        doc(db, BASE_COLLECTION, key),
        (snap) => {
          const val = snap.data()?.value;
          legacyDocsBuffer[key] = val;
          setLegacyState(assembleAppStateFromDocs(legacyDocsBuffer, DEFAULT_PROGRAMME_ID));
          setLegacyLoadingMap(prev => ({ ...prev, [key]: false }));
        },
        () => {
          setLegacyLoadingMap(prev => ({ ...prev, [key]: false }));
        }
      )
    );

    return () => unsubs.forEach(u => u());
  }, []);

  const persistProgrammeRecord = useCallback(
    async (programmeId: string, payload: Record<string, any>, merge = true) => {
      const cleaned = cleanData(payload);
      if (storageModeRef.current === 'native') {
        try {
          await setDoc(doc(db, 'programmes', programmeId), cleaned, { merge });
          return;
        } catch (err) {
          if (!isPermissionDeniedError(err)) throw err;
          activateCompatMode();
        }
      }
      const regRef = doc(db, BASE_COLLECTION, 'mp_programmes');
      const regSnap = await getDoc(regRef);
      const currentList: any[] = Array.isArray(regSnap.data()?.value) ? regSnap.data()!.value : [];
      const idx = currentList.findIndex(p => p.id === programmeId);
      let nextList: any[];
      if (idx >= 0) {
        const mergedItem = merge ? { ...currentList[idx], ...cleaned } : cleaned;
        nextList = currentList.map((p, i) => (i === idx ? mergedItem : p));
      } else {
        nextList = [...currentList, cleaned];
      }
      await setDoc(regRef, { value: cleanData(nextList) });
    },
    [activateCompatMode]
  );

  const removeProgrammeRecord = useCallback(
    async (programmeId: string) => {
      if (storageModeRef.current === 'native') {
        try {
          await deleteDoc(doc(db, 'programmes', programmeId));
          return;
        } catch (err) {
          if (!isPermissionDeniedError(err)) throw err;
          activateCompatMode();
        }
      }
      const regRef = doc(db, BASE_COLLECTION, 'mp_programmes');
      const regSnap = await getDoc(regRef);
      const currentList: any[] = Array.isArray(regSnap.data()?.value) ? regSnap.data()!.value : [];
      const nextList = currentList.filter(p => p.id !== programmeId);
      await setDoc(regRef, { value: cleanData(nextList) });
    },
    [activateCompatMode]
  );

  const persistWorkspaceDataDoc = useCallback(
    async (programmeId: string, key: string, value: any, updatedBy: string, updatedAt: string) => {
      const docPayload = cleanData({
        programmeId,
        value,
        updatedAt,
        updatedBy,
      });
      if (storageModeRef.current === 'native') {
        try {
          await setDoc(doc(db, 'programmes', programmeId, 'data', key), docPayload, { merge: false });
          return;
        } catch (err) {
          if (!isPermissionDeniedError(err)) throw err;
          activateCompatMode();
        }
      }
      await setDoc(doc(db, BASE_COLLECTION, compatDataDocId(programmeId, key)), docPayload, { merge: false });
    },
    [activateCompatMode]
  );

  const persistRoleTemplate = useCallback(
    async (tpl: RoleTemplate) => {
      const cleaned = cleanData(tpl);
      if (storageModeRef.current === 'native') {
        try {
          await setDoc(doc(db, 'role_templates', tpl.id), cleaned);
          return;
        } catch (err) {
          if (!isPermissionDeniedError(err)) throw err;
          activateCompatMode();
        }
      }
      const ref = doc(db, BASE_COLLECTION, 'mp_role_templates');
      const snap = await getDoc(ref);
      const current: RoleTemplate[] = Array.isArray(snap.data()?.value) ? snap.data()!.value : DEFAULT_ROLE_TEMPLATES;
      const exists = current.some(t => t.id === tpl.id);
      const next = exists ? current.map(t => (t.id === tpl.id ? cleaned : t)) : [...current, cleaned];
      await setDoc(ref, { value: cleanData(next) });
    },
    [activateCompatMode]
  );

  const removeRoleTemplate = useCallback(
    async (templateId: string) => {
      if (storageModeRef.current === 'native') {
        try {
          await deleteDoc(doc(db, 'role_templates', templateId));
          return;
        } catch (err) {
          if (!isPermissionDeniedError(err)) throw err;
          activateCompatMode();
        }
      }
      const ref = doc(db, BASE_COLLECTION, 'mp_role_templates');
      const snap = await getDoc(ref);
      const current: RoleTemplate[] = Array.isArray(snap.data()?.value) ? snap.data()!.value : DEFAULT_ROLE_TEMPLATES;
      await setDoc(ref, { value: cleanData(current.filter(t => t.id !== templateId)) });
    },
    [activateCompatMode]
  );

  const persistAuditEntry = useCallback(
    async (fullEntry: AuditLogEntry) => {
      const cleaned = cleanData(fullEntry);
      if (storageModeRef.current === 'native') {
        try {
          await setDoc(doc(db, 'audit_logs', fullEntry.id), cleaned);
          return;
        } catch (err) {
          if (!isPermissionDeniedError(err)) throw err;
          activateCompatMode();
        }
      }
      const ref = doc(db, BASE_COLLECTION, 'mp_audit_logs');
      const snap = await getDoc(ref);
      const current: AuditLogEntry[] = Array.isArray(snap.data()?.value) ? snap.data()!.value : [];
      const next = [cleaned, ...current.filter(e => e.id !== fullEntry.id)].slice(0, 250);
      await setDoc(ref, { value: cleanData(next) });
    },
    [activateCompatMode]
  );

  // 3. Subscribe to Programmes registry (native Firestore collection or artfest_v2 isolated registry)
  useEffect(() => {
    if (authLoading) return;
    if (!firebaseUser) {
      setProgrammes([]);
      setTotalRegistryCount(0);
      setProgrammesLoaded(true);
      return;
    }

    setProgrammesLoaded(false);

    if (storageMode === 'compat') {
      const unsub = onSnapshot(
        doc(db, BASE_COLLECTION, 'mp_programmes'),
        (snap) => {
          const rawList: Programme[] = Array.isArray(snap.data()?.value) ? snap.data()!.value : [];
          setTotalRegistryCount(rawList.length);
          let visible = rawList;
          if (!isRootAdmin) {
            visible = rawList.filter((p: any) => {
              const suspended = Array.isArray(p.suspendedEmails) ? p.suspendedEmails : [];
              if (suspended.includes(firebaseEmail)) return false;
              const mgrEmails = Array.isArray(p.assignedManagerEmails) ? p.assignedManagerEmails : [];
              const opEmails = Array.isArray(p.assignedOperatorEmails) ? p.assignedOperatorEmails : [];
              return mgrEmails.includes(firebaseEmail) || opEmails.includes(firebaseEmail);
            });
          }
          const sorted = [...visible].sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
          setProgrammes(sorted);
          setProgrammesLoaded(true);
        },
        (err) => {
          console.warn('Compat programmes listener warning:', err?.message);
          setProgrammes([]);
          setProgrammesLoaded(true);
        }
      );
      return () => unsub();
    }

    const progsCol = collection(db, 'programmes');

    if (isRootAdmin) {
      const unsub = onSnapshot(
        progsCol,
        (snap) => {
          const list = snap.docs.map(d => ({ ...(d.data() as Programme), id: d.id }));
          list.sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
          setTotalRegistryCount(list.length);
          setProgrammes(list);
          setProgrammesLoaded(true);
        },
        (err) => {
          if (isPermissionDeniedError(err)) {
            activateCompatMode();
            return;
          }
          console.warn('Admin programmes query error:', err?.message);
          setProgrammesLoaded(true);
        }
      );
      return () => unsub();
    } else {
      const mapById = new Map<string, Programme>();
      let mgrReady = false;
      let opReady = false;

      const syncCombined = () => {
        if (mgrReady || opReady) {
          const arr = Array.from(mapById.values()).sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
          setTotalRegistryCount(Math.max(arr.length, 1));
          setProgrammes(arr);
          if (mgrReady && opReady) setProgrammesLoaded(true);
        }
      };

      const qMgr = query(progsCol, where('assignedManagerEmails', 'array-contains', firebaseEmail));
      const qOp = query(progsCol, where('assignedOperatorEmails', 'array-contains', firebaseEmail));

      const unsubMgr = onSnapshot(
        qMgr,
        (snap) => {
          const currentIds = new Set(snap.docs.map(d => d.id));
          snap.docs.forEach(d => mapById.set(d.id, { ...(d.data() as Programme), id: d.id }));
          for (const [id, prog] of mapById.entries()) {
            if (!currentIds.has(id) && !(prog as any).assignedOperatorEmails?.includes(firebaseEmail)) {
              mapById.delete(id);
            }
          }
          mgrReady = true;
          syncCombined();
        },
        (err) => {
          if (isPermissionDeniedError(err)) {
            activateCompatMode();
            return;
          }
          mgrReady = true;
          setProgrammesLoaded(true);
        }
      );

      const unsubOp = onSnapshot(
        qOp,
        (snap) => {
          snap.docs.forEach(d => mapById.set(d.id, { ...(d.data() as Programme), id: d.id }));
          opReady = true;
          syncCombined();
        },
        (err) => {
          if (isPermissionDeniedError(err)) {
            activateCompatMode();
            return;
          }
          opReady = true;
          setProgrammesLoaded(true);
        }
      );

      return () => {
        unsubMgr();
        unsubOp();
      };
    }
  }, [authLoading, firebaseUser, firebaseEmail, isRootAdmin, storageMode, activateCompatMode]);

  // 4. Safe Backward-Compatible Migration on Admin Login
  useEffect(() => {
    if (!isRootAdmin || !programmesLoaded || migrationRanRef.current) return;
    if (Object.values(legacyLoadingMap).some(v => v)) return;

    if (programmes.length === 0 && legacyState) {
      migrationRanRef.current = true;
      (async () => {
        try {
          // If native rules were newly deployed and compat data already exists, promote compat records seamlessly
          if (storageModeRef.current === 'native') {
            try {
              const compatSnap = await getDoc(doc(db, BASE_COLLECTION, 'mp_programmes'));
              const compatProgs: Programme[] = Array.isArray(compatSnap.data()?.value) ? compatSnap.data()!.value : [];
              if (compatProgs.length > 0) {
                for (const p of compatProgs) {
                  await setDoc(doc(db, 'programmes', p.id), cleanData(p));
                  const dataSnaps = await Promise.all(
                    ALL_WORKSPACE_DOC_KEYS.map(async k => {
                      const ds = await getDoc(doc(db, BASE_COLLECTION, compatDataDocId(p.id, k)));
                      return [k, ds.exists() ? ds.data() : null] as const;
                    })
                  );
                  await Promise.all(
                    dataSnaps
                      .filter(([, payload]) => payload !== null)
                      .map(([k, payload]) => setDoc(doc(db, 'programmes', p.id, 'data', k), cleanData(payload)))
                  );
                }
                return;
              }
            } catch (promoErr) {
              if (isPermissionDeniedError(promoErr)) {
                activateCompatMode();
              }
            }
          }

          const now = new Date().toISOString();
          const managerUsers = globalUsers.filter(u => isManagerRole(u) && u.status !== 'inactive');
          const managerIds = managerUsers.map(u => u.id);
          const managerEmails = managerUsers.map(u => (u.email || toEmail(u.username)).toLowerCase());
          const operatorEmails = globalUsers
            .filter(u => !isAdminHandle(u) && !isManagerRole(u))
            .map(u => (u.email || toEmail(u.username)).toLowerCase());

          const defaultProg: Programme = {
            id: DEFAULT_PROGRAMME_ID,
            name: legacyState.settings.heading || 'Amazio Knowledge Fest 2026',
            editionNumber: 1,
            editionYear: '2026',
            description: legacyState.settings.description || 'Primary Festival Programme',
            status: 'Active',
            continuityStatus: 'Healthy',
            assignedManagerIds: managerIds,
            assignedManagerEmails: managerEmails,
            primaryManagerId: managerIds[0] || '',
            createdAt: now,
            updatedAt: now,
            lastActivityAt: now,
            lastSavedAt: now,
            lastActivitySummary: 'Migrated existing festival workspace safely into isolated programme storage.',
            continuityNotes: [],
            activityHistory: [
              {
                id: `act_${Date.now()}`,
                actor: 'Admin',
                actorRole: 'Admin',
                action: 'MIGRATION',
                summary: 'Initialized isolated programme workspace from existing records.',
                timestamp: now,
              },
            ],
          };

          await persistProgrammeRecord(DEFAULT_PROGRAMME_ID, {
            ...defaultProg,
            assignedOperatorEmails: operatorEmails,
          }, false);

          const writes: Promise<any>[] = [];
          for (const key of PROG_DATA_KEYS) {
            let val = key === 'users' ? globalUsers : (legacyState as any)[key];
            if (Array.isArray(val)) {
              val = val.map((item: any) => ({ ...item, programmeId: item.programmeId || DEFAULT_PROGRAMME_ID }));
            }
            writes.push(persistWorkspaceDataDoc(DEFAULT_PROGRAMME_ID, key, val, 'Admin', now));
          }

          for (const [docId, settingKeys] of Object.entries(SETTINGS_DOC_MAPPING)) {
            const payload: any = {};
            settingKeys.forEach(k => {
              payload[k] = (legacyState.settings as any)[k];
            });
            writes.push(persistWorkspaceDataDoc(DEFAULT_PROGRAMME_ID, docId, payload, 'Admin', now));
          }

          const updatedUsers = globalUsers.map(u => {
            if (isAdminHandle(u)) return { ...u, email: 'admin@artfest.com', status: 'active' as const };
            return {
              ...u,
              email: u.email || toEmail(u.username),
              status: u.status || ('active' as const),
              assignedProgrammeIds: u.assignedProgrammeIds?.length ? u.assignedProgrammeIds : [DEFAULT_PROGRAMME_ID],
              defaultProgrammeId: u.defaultProgrammeId || DEFAULT_PROGRAMME_ID,
              programmeId: u.programmeId || DEFAULT_PROGRAMME_ID,
            };
          });
          writes.push(setDoc(doc(db, BASE_COLLECTION, 'users'), { value: cleanData(updatedUsers) }));

          for (const tpl of DEFAULT_ROLE_TEMPLATES) {
            writes.push(persistRoleTemplate(tpl));
          }

          const auditId = `audit_${Date.now()}`;
          writes.push(
            persistAuditEntry({
              id: auditId,
              actor: 'Admin',
              actorId: currentUser?.id || 'user_admin_01',
              actorRole: 'Admin',
              programmeId: DEFAULT_PROGRAMME_ID,
              programmeName: defaultProg.name,
              action: 'WORKSPACE_MIGRATED',
              affectedRecord: DEFAULT_PROGRAMME_ID,
              timestamp: now,
              metadata: { migratedManagers: managerIds.length },
            })
          );

          await Promise.all(writes);
        } catch (err) {
          console.warn('Migration paused:', (err as any)?.message || err);
        }
      })();
    } else if (programmes.length > 0) {
      migrationRanRef.current = true;
    }
  }, [
    isRootAdmin,
    programmesLoaded,
    programmes.length,
    legacyLoadingMap,
    legacyState,
    globalUsers,
    currentUser?.id,
    persistProgrammeRecord,
    persistWorkspaceDataDoc,
    persistRoleTemplate,
    persistAuditEntry,
    activateCompatMode,
  ]);

  // 5. Determine Active Programme ID safely (with strict URL/tampering protection)
  useEffect(() => {
    if (!firebaseUser) {
      setActiveProgrammeId(null);
      return;
    }
    if (readOnlyPreviewProgrammeId && isRootAdmin) {
      setActiveProgrammeId(readOnlyPreviewProgrammeId);
      return;
    }
    if (!programmesLoaded) return;

    const searchParams = new URLSearchParams(window.location.search);
    const requestedFromUrl = searchParams.get('programmeId');

    if (isRootAdmin) {
      if (requestedFromUrl && programmes.some(p => p.id === requestedFromUrl)) {
        setActiveProgrammeId(requestedFromUrl);
      } else if (activeProgrammeId && programmes.some(p => p.id === activeProgrammeId)) {
        // Keep current
      } else {
        setActiveProgrammeId(programmes[0]?.id || DEFAULT_PROGRAMME_ID);
      }
      return;
    }

    if (programmes.length === 0) {
      setActiveProgrammeId(null);
      return;
    }

    if (requestedFromUrl && programmes.some(p => p.id === requestedFromUrl)) {
      setActiveProgrammeId(requestedFromUrl);
      return;
    }

    if (activeProgrammeId && programmes.some(p => p.id === activeProgrammeId)) {
      return;
    }

    const preferredId = currentUser?.defaultProgrammeId || currentUser?.programmeId;
    const preferred = preferredId ? programmes.find(p => p.id === preferredId) : null;
    const chosen = preferred?.id || programmes[0].id;
    setActiveProgrammeId(chosen);
    try { localStorage.setItem('artfest_active_programme', chosen); } catch {}
  }, [firebaseUser, readOnlyPreviewProgrammeId, isRootAdmin, programmesLoaded, programmes, activeProgrammeId, currentUser]);

  const activeProgramme = useMemo(() => {
    if (!activeProgrammeId) return null;
    return programmes.find(p => p.id === activeProgrammeId) || null;
  }, [programmes, activeProgrammeId]);

  // 6. Subscribe to Active Programme's isolated workspace data
  useEffect(() => {
    if (!firebaseUser || (!activeProgrammeId && programmesLoaded && totalRegistryCount === 0 && !isRootAdmin)) {
      setState(legacyState || defaultState);
      setWorkspaceLoading(false);
      return;
    }

    if (!activeProgrammeId) {
      if (programmesLoaded && !isRootAdmin && programmes.length === 0) {
        setState(createEmptyAppState('unassigned', 'No Programme Assigned'));
      }
      setWorkspaceLoading(false);
      return;
    }

    if (!isRootAdmin && !programmes.some(p => p.id === activeProgrammeId)) {
      setState(createEmptyAppState('unauthorized', 'Unauthorized Workspace'));
      setWorkspaceLoading(false);
      return;
    }

    setWorkspaceLoading(true);

    if (storageMode === 'compat') {
      const docsBuffer: Record<string, any> = {};
      const pendingKeys = new Set(ALL_WORKSPACE_DOC_KEYS);

      const unsubs = ALL_WORKSPACE_DOC_KEYS.map(key =>
        onSnapshot(
          doc(db, BASE_COLLECTION, compatDataDocId(activeProgrammeId, key)),
          (snap) => {
            if (snap.exists()) {
              docsBuffer[key] = snap.data()?.value;
            } else {
              delete docsBuffer[key];
            }
            pendingKeys.delete(key);
            if (pendingKeys.size === 0) {
              if (Object.keys(docsBuffer).length === 0) {
                const progMeta = programmes.find(p => p.id === activeProgrammeId);
                setState(createEmptyAppState(activeProgrammeId, progMeta?.name || 'Programme Workspace'));
              } else {
                setState(assembleAppStateFromDocs(docsBuffer, activeProgrammeId));
              }
              setWorkspaceLoading(false);
            }
          },
          () => {
            pendingKeys.delete(key);
            if (pendingKeys.size === 0) setWorkspaceLoading(false);
          }
        )
      );
      return () => unsubs.forEach(u => u());
    }

    const dataCol = collection(db, 'programmes', activeProgrammeId, 'data');
    const unsub = onSnapshot(
      dataCol,
      (snap) => {
        if (snap.empty) {
          const progMeta = programmes.find(p => p.id === activeProgrammeId);
          setState(createEmptyAppState(activeProgrammeId, progMeta?.name || 'Programme Workspace'));
        } else {
          const docsMap: Record<string, any> = {};
          snap.docs.forEach(d => {
            docsMap[d.id] = d.data()?.value;
          });
          setState(assembleAppStateFromDocs(docsMap, activeProgrammeId));
        }
        setWorkspaceLoading(false);
      },
      (err) => {
        if (isPermissionDeniedError(err)) {
          activateCompatMode();
          return;
        }
        console.warn(`Workspace listener denied/failed for ${activeProgrammeId}:`, err?.message);
        setWorkspaceLoading(false);
      }
    );

    return () => unsub();
  }, [firebaseUser, activeProgrammeId, programmesLoaded, programmes, totalRegistryCount, isRootAdmin, legacyState, storageMode, activateCompatMode]);

  // 7. Role Templates, Audit Logs, Programme Backups
  useEffect(() => {
    if (!firebaseUser) {
      setAuditLogs([]);
      setProgrammeBackups([]);
      return;
    }

    const unsubs: (() => void)[] = [];

    if (storageMode === 'compat') {
      unsubs.push(
        onSnapshot(
          doc(db, BASE_COLLECTION, 'mp_role_templates'),
          (snap) => {
            const val = snap.data()?.value;
            setRoleTemplates(Array.isArray(val) && val.length > 0 ? val : DEFAULT_ROLE_TEMPLATES);
          },
          () => {}
        )
      );

      unsubs.push(
        onSnapshot(
          doc(db, BASE_COLLECTION, 'mp_audit_logs'),
          (snap) => {
            const val: AuditLogEntry[] = Array.isArray(snap.data()?.value) ? snap.data()!.value : [];
            const filtered = isRootAdmin
              ? val
              : val.filter(l => l.programmeId === activeProgrammeId);
            setAuditLogs(filtered.sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || '')));
          },
          () => {}
        )
      );

      const targetBackupProgIds = isRootAdmin
        ? programmes.map(p => p.id)
        : (activeProgrammeId && programmes.some(p => p.id === activeProgrammeId) ? [activeProgrammeId] : []);

      if (targetBackupProgIds.length === 0) {
        setProgrammeBackups([]);
      } else {
        const backupsByProg = new Map<string, ProgrammeBackup[]>();
        targetBackupProgIds.forEach(pid => {
          unsubs.push(
            onSnapshot(
              doc(db, BASE_COLLECTION, compatBackupsDocId(pid)),
              (snap) => {
                const list: ProgrammeBackup[] = Array.isArray(snap.data()?.value) ? snap.data()!.value : [];
                backupsByProg.set(pid, list);
                const merged = Array.from(backupsByProg.values())
                  .flat()
                  .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
                setProgrammeBackups(merged);
              },
              () => {}
            )
          );
        });
      }

      return () => unsubs.forEach(u => u());
    }

    // Native mode listeners
    unsubs.push(
      onSnapshot(
        collection(db, 'role_templates'),
        (snap) => {
          if (!snap.empty) {
            setRoleTemplates(snap.docs.map(d => ({ ...(d.data() as RoleTemplate), id: d.id })));
          } else {
            setRoleTemplates(DEFAULT_ROLE_TEMPLATES);
          }
        },
        (err) => {
          if (isPermissionDeniedError(err)) activateCompatMode();
        }
      )
    );

    if (isRootAdmin) {
      const qLogs = query(collection(db, 'audit_logs'), orderBy('timestamp', 'desc'), limit(250));
      unsubs.push(
        onSnapshot(
          qLogs,
          (snap) => {
            setAuditLogs(snap.docs.map(d => ({ ...(d.data() as AuditLogEntry), id: d.id })));
          },
          (err) => {
            if (isPermissionDeniedError(err)) activateCompatMode();
          }
        )
      );
    } else if (activeProgrammeId && programmes.some(p => p.id === activeProgrammeId)) {
      const qProgLogs = query(
        collection(db, 'audit_logs'),
        where('programmeId', '==', activeProgrammeId),
        limit(100)
      );
      unsubs.push(
        onSnapshot(
          qProgLogs,
          (snap) => {
            const list = snap.docs.map(d => ({ ...(d.data() as AuditLogEntry), id: d.id }));
            list.sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''));
            setAuditLogs(list);
          },
          (err) => {
            if (isPermissionDeniedError(err)) activateCompatMode();
          }
        )
      );
    }

    const targetBackupProgIds = isRootAdmin
      ? programmes.map(p => p.id)
      : (activeProgrammeId && programmes.some(p => p.id === activeProgrammeId) ? [activeProgrammeId] : []);

    if (targetBackupProgIds.length === 0) {
      setProgrammeBackups([]);
    } else {
      const backupsByProg = new Map<string, ProgrammeBackup[]>();
      targetBackupProgIds.forEach(pid => {
        unsubs.push(
          onSnapshot(
            collection(db, 'programmes', pid, 'backups'),
            (snap) => {
              const list = snap.docs.map(d => ({ ...(d.data() as ProgrammeBackup), id: d.id }));
              backupsByProg.set(pid, list);
              const merged = Array.from(backupsByProg.values())
                .flat()
                .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
              setProgrammeBackups(merged);
            },
            (err) => {
              if (isPermissionDeniedError(err)) activateCompatMode();
            }
          )
        );
      });
    }

    return () => unsubs.forEach(u => u());
  }, [firebaseUser, isRootAdmin, activeProgrammeId, programmes, storageMode, activateCompatMode]);

  // 8. Admin cross-programme aggregation loader
  const refreshAllProgrammesData = useCallback(async () => {
    if (!isRootAdmin || programmes.length === 0) return;
    setLoadingAllProgrammes(true);
    try {
      const entries = await Promise.all(
        programmes.map(async (prog) => {
          if (storageModeRef.current === 'native') {
            try {
              const snap = await getDocs(collection(db, 'programmes', prog.id, 'data'));
              if (snap.empty) {
                return [prog.id, createEmptyAppState(prog.id, prog.name)] as const;
              }
              const docsMap: Record<string, any> = {};
              snap.docs.forEach(d => {
                docsMap[d.id] = d.data()?.value;
              });
              return [prog.id, assembleAppStateFromDocs(docsMap, prog.id)] as const;
            } catch (err) {
              if (!isPermissionDeniedError(err)) {
                return [prog.id, createEmptyAppState(prog.id, prog.name)] as const;
              }
              activateCompatMode();
            }
          }

          try {
            const docEntries = await Promise.all(
              ALL_WORKSPACE_DOC_KEYS.map(async key => {
                const ds = await getDoc(doc(db, BASE_COLLECTION, compatDataDocId(prog.id, key)));
                return [key, ds.exists() ? ds.data()?.value : undefined] as const;
              })
            );
            const docsMap: Record<string, any> = {};
            docEntries.forEach(([k, val]) => {
              if (val !== undefined) docsMap[k] = val;
            });
            if (Object.keys(docsMap).length === 0) {
              return [prog.id, createEmptyAppState(prog.id, prog.name)] as const;
            }
            return [prog.id, assembleAppStateFromDocs(docsMap, prog.id)] as const;
          } catch {
            return [prog.id, createEmptyAppState(prog.id, prog.name)] as const;
          }
        })
      );
      setAllProgrammesData(Object.fromEntries(entries));
    } finally {
      setLoadingAllProgrammes(false);
    }
  }, [isRootAdmin, programmes, activateCompatMode]);

  useEffect(() => {
    if (isRootAdmin && programmesLoaded && programmes.length > 0) {
      refreshAllProgrammesData();
    }
  }, [isRootAdmin, programmesLoaded, programmes.length, storageMode, refreshAllProgrammesData]);

  // Legacy Editions listener (preserved for backward compatibility)
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, BASE_COLLECTION, 'editions'),
      (snap) => {
        const data = snap.data();
        if (data && Array.isArray(data.value) && data.value.length > 0) {
          setEditions(data.value);
          try { localStorage.setItem('artfest_editions', JSON.stringify(data.value)); } catch {}
        }
      },
      () => {}
    );
    return () => unsub();
  }, []);

  const isReadOnlyPreview = useMemo(() => {
    if (readOnlyPreviewProgrammeId !== null) return true;
    if (!isRootAdmin && activeProgramme && activeProgramme.status === 'Archived') return true;
    return false;
  }, [readOnlyPreviewProgrammeId, isRootAdmin, activeProgramme]);

  // Audit Log helper
  const logAuditEvent = useCallback(
    async (entry: Omit<AuditLogEntry, 'id' | 'timestamp' | 'actor' | 'actorId' | 'actorRole'>) => {
      if (!firebaseUser) return;
      try {
        const now = new Date().toISOString();
        const id = `audit_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const fullEntry: AuditLogEntry = {
          id,
          actor: currentUser?.username || firebaseUsername || 'Operator',
          actorId: currentUser?.id || firebaseUser.uid,
          actorRole: currentUser?.role || (isRootAdmin ? UserRole.ADMIN : UserRole.MANAGER),
          timestamp: now,
          ...entry,
        };
        await persistAuditEntry(fullEntry);
      } catch (err) {
        console.warn('Audit log write skipped:', err);
      }
    },
    [firebaseUser, currentUser, firebaseUsername, isRootAdmin, persistAuditEntry]
  );

  // Core Programme-Isolated Write Helper
  const writeDoc = useCallback(
    async (key: string, value: any, explicitProgrammeId?: string) => {
      const targetProgId = explicitProgrammeId || activeProgrammeId;
      if (isReadOnlyPreview && !explicitProgrammeId) {
        throw new Error('Workspace is in Read-Only mode. Modifications are disabled.');
      }

      if (!isRootAdmin && targetProgId && !programmes.some(p => p.id === targetProgId)) {
        throw new Error('Access denied: You are not authorized for this programme.');
      }

      const targetProg = programmes.find(p => p.id === targetProgId);
      if (!isRootAdmin && targetProg?.status === 'Archived') {
        throw new Error('This programme is Archived and locked. Contact Admin to reopen it.');
      }

      setSyncStatus('saving');
      try {
        const sanitizedValue = cleanData(value);
        const sizeEstimate = JSON.stringify(sanitizedValue).length;
        if (sizeEstimate > 980000) {
          throw new Error(`Data block '${key}' is nearing 1MB Firestore limit. Please remove old assets.`);
        }

        const now = new Date().toISOString();
        const updatedBy = currentUser?.username || firebaseUsername || 'System';

        if (targetProgId) {
          await persistWorkspaceDataDoc(targetProgId, key, sanitizedValue, updatedBy, now);

          if (targetProg && key !== 'users') {
            const actItem = {
              id: `act_${Date.now()}`,
              actor: currentUser?.username || firebaseUsername || 'Operator',
              actorRole: currentUser?.role || 'Manager',
              action: `UPDATED_${key.toUpperCase()}`,
              summary: `Updated ${key} records`,
              timestamp: now,
            };
            const nextHistory = [actItem, ...(targetProg.activityHistory || [])].slice(0, 40);
            persistProgrammeRecord(
              targetProgId,
              {
                ...targetProg,
                updatedAt: now,
                lastActivityAt: now,
                lastSavedAt: now,
                lastActivitySummary: `Updated ${key} by ${actItem.actor}`,
                activityHistory: nextHistory,
              },
              true
            ).catch(() => {});
          }
        } else {
          await setDoc(doc(db, BASE_COLLECTION, key), { value: sanitizedValue }, { merge: false });
        }

        setLastSavedAt(now);
        setSyncStatus(navigator.onLine ? 'synced' : 'offline');
      } catch (err: any) {
        console.warn(`Firestore write error for ${key}:`, err?.message || err);
        setSyncStatus(navigator.onLine ? 'error' : 'offline');
        if (err?.message?.includes('1MB') || err?.message?.includes('Read-Only') || err?.message?.includes('Archived')) {
          throw err;
        }
      }
    },
    [
      activeProgrammeId,
      isReadOnlyPreview,
      isRootAdmin,
      programmes,
      currentUser,
      firebaseUsername,
      persistWorkspaceDataDoc,
      persistProgrammeRecord,
    ]
  );

  // Permissions evaluation
  const getEffectiveManagerPermissions = useCallback(
    (targetUser?: User | null): ManagerActionPermissions => {
      const u = targetUser !== undefined ? targetUser : currentUser;
      if (!u || isAdminHandle(u)) return DEFAULT_MANAGER_ACTION_PERMISSIONS;
      if (u.actionPermissions) {
        return normalizeManagerPermissions(u.actionPermissions);
      }
      return DEFAULT_MANAGER_ACTION_PERMISSIONS;
    },
    [currentUser]
  );

  const hasPermission = useCallback(
    (tab: string) => {
      if (GUEST_PERMISSIONS.includes(tab)) {
        if (!currentUser) return true;
        if (tab === TABS.LANDING) return true;
      }
      if (!currentUser) return false;
      if (isAdminHandle(currentUser)) return true;

      if (isManagerRole(currentUser)) {
        const eff = getEffectiveManagerPermissions(currentUser);
        if (!eff.actions.view) return tab === TABS.LANDING;
        if (tab === TABS.GENERAL_SETTINGS) {
          return (
            eff.allowSettingsAccess &&
            eff.actions.manage &&
            eff.visibleTabs.includes(TABS.GENERAL_SETTINGS) &&
            eff.allowedSettingsSubViews.length > 0
          );
        }
        return eff.visibleTabs.includes(tab);
      }

      const rolePermissions =
        state?.permissions?.[currentUser.role] ?? DEFAULT_PAGE_PERMISSIONS[currentUser.role] ?? [];
      return rolePermissions.includes(tab);
    },
    [currentUser, state?.permissions, getEffectiveManagerPermissions]
  );

  const hasActionPermission = useCallback(
    (action: ManagerPermissionAction) => {
      if (isReadOnlyPreview) return action === 'view' || action === 'export';
      if (!currentUser) return false;
      if (isAdminHandle(currentUser)) return true;
      if (isManagerRole(currentUser)) {
        const eff = getEffectiveManagerPermissions(currentUser);
        return !!eff.actions[action];
      }
      // Team Leader / Judge / Third Party follow page-level permissions
      return true;
    },
    [isReadOnlyPreview, currentUser, getEffectiveManagerPermissions]
  );

  const hasSettingsSubViewPermission = useCallback(
    (subView: string) => {
      if (!currentUser) return false;
      if (isAdminHandle(currentUser)) return true;
      if (!hasPermission(TABS.GENERAL_SETTINGS)) return false;
      if (isManagerRole(currentUser)) {
        const eff = getEffectiveManagerPermissions(currentUser);
        if (!eff.allowSettingsAccess || !eff.actions.manage || !eff.visibleTabs.includes(TABS.GENERAL_SETTINGS)) {
          return false;
        }
        // Explicitly empty array means NO Settings sub-views allowed
        return Array.isArray(eff.allowedSettingsSubViews) && eff.allowedSettingsSubViews.includes(subView);
      }
      return true;
    },
    [currentUser, hasPermission, getEffectiveManagerPermissions]
  );

  // Keep active settingsSubView aligned to a permitted sub-view whenever permissions update
  useEffect(() => {
    if (!currentUser || isAdminHandle(currentUser)) return;
    if (!hasPermission(TABS.GENERAL_SETTINGS)) return;
    if (!hasSettingsSubViewPermission(settingsSubView)) {
      const firstPermitted = ALL_SETTINGS_SUBVIEWS.find(sv => hasSettingsSubViewPermission(sv));
      if (firstPermitted && firstPermitted !== settingsSubView) {
        setSettingsSubView(firstPermitted);
      }
    }
  }, [currentUser, settingsSubView, hasPermission, hasSettingsSubViewPermission]);

  const assertCapability = useCallback(
    (action: ManagerPermissionAction, requiredTab?: string, contextLabel?: string) => {
      if (!currentUser) throw new Error('Authentication required.');
      if (isReadOnlyPreview) throw new Error('Workspace is in Read-Only mode. Modifications are disabled.');
      if (isRootAdmin) return;
      if (requiredTab && !hasPermission(requiredTab)) {
        throw new Error(`Permission denied: Access to "${requiredTab}" is restricted for this account.`);
      }
      if (isManagerRole(currentUser) && !hasActionPermission(action)) {
        throw new Error(
          `Permission denied: Your account lacks the "${action}" permission${contextLabel ? ` for ${contextLabel}` : ''}.`
        );
      }
    },
    [currentUser, isReadOnlyPreview, isRootAdmin, hasPermission, hasActionPermission]
  );

  const switchProgramme = useCallback(
    async (programmeId: string) => {
      if (!isRootAdmin && !programmes.some(p => p.id === programmeId)) {
        return { ok: false, error: 'Unauthorized: You do not have access to this programme.' };
      }
      setActiveProgrammeId(programmeId);
      try { localStorage.setItem('artfest_active_programme', programmeId); } catch {}
      return { ok: true };
    },
    [isRootAdmin, programmes]
  );

  const openReadOnlyPreview = useCallback(async (programmeId: string, managerId?: string) => {
    if (!isRootAdmin) return;
    setPreviewManagerId(managerId || null);
    setReadOnlyPreviewProgrammeId(programmeId);
    setActiveProgrammeId(programmeId);
    window.location.hash = encodeURIComponent(TABS.DASHBOARD);
  }, [isRootAdmin]);

  const exitReadOnlyPreview = useCallback(() => {
    setReadOnlyPreviewProgrammeId(null);
    setPreviewManagerId(null);
  }, []);

  // Auth Actions
  const login = async (username: string, pass: string) => {
    const email = `${username.trim()}@artfest.com`;
    await signInWithEmailAndPassword(auth, email, pass);
  };

  const logout = async () => {
    setReadOnlyPreviewProgrammeId(null);
    setPreviewManagerId(null);
    await signOut(auth);
  };

  // --- Admin Governance & Continuity Operations ---

  const createProgramme = async (payload: {
    name: string;
    editionNumber: number;
    editionYear: string;
    description?: string;
    status?: ProgrammeStatus;
    assignedManagerIds?: string[];
    templateSourceProgrammeId?: string;
  }) => {
    if (!isRootAdmin) throw new Error('Only Admin can create programmes.');
    const now = new Date().toISOString();
    const progId = `prog_${Date.now()}`;
    const mgrIds = payload.assignedManagerIds || [];
    const mgrEmails = mgrIds
      .map(id => globalUsers.find(u => u.id === id))
      .filter(Boolean)
      .map(u => (u!.email || toEmail(u!.username)).toLowerCase());

    const newProg: Programme = {
      id: progId,
      name: payload.name.trim(),
      editionNumber: payload.editionNumber || 1,
      editionYear: String(payload.editionYear || '2026'),
      description: payload.description || '',
      status: payload.status || 'Active',
      continuityStatus: payload.status === 'Paused' ? 'Paused' : payload.status === 'Archived' ? 'Archived' : 'Healthy',
      assignedManagerIds: mgrIds,
      assignedManagerEmails: mgrEmails,
      primaryManagerId: mgrIds[0] || '',
      createdAt: now,
      updatedAt: now,
      lastActivityAt: now,
      lastSavedAt: now,
      lastActivitySummary: 'Programme workspace created by Admin.',
      continuityNotes: [],
      activityHistory: [
        {
          id: `act_${Date.now()}`,
          actor: 'Admin',
          actorRole: 'Admin',
          action: 'PROGRAMME_CREATED',
          summary: `Created programme workspace "${payload.name.trim()}"`,
          timestamp: now,
        },
      ],
    };

    await persistProgrammeRecord(
      progId,
      {
        ...newProg,
        assignedOperatorEmails: [],
        suspendedEmails: [],
      },
      false
    );

    // Initialize isolated data documents
    const sourceData = payload.templateSourceProgrammeId ? allProgrammesData[payload.templateSourceProgrammeId] : null;
    const initState = createEmptyAppState(progId, newProg.name);
    if (sourceData) {
      initState.categories = (sourceData.categories || []).map(c => ({ ...c, programmeId: progId }));
      initState.gradePoints = sourceData.gradePoints;
      initState.settings.defaultPoints = sourceData.settings.defaultPoints;
      initState.settings.standingRewards = sourceData.settings.standingRewards;
    }

    const writes: Promise<any>[] = [];
    for (const key of PROG_DATA_KEYS) {
      const val = key === 'users' ? [] : (initState as any)[key];
      writes.push(persistWorkspaceDataDoc(progId, key, val, 'Admin', now));
    }
    for (const [docId, settingKeys] of Object.entries(SETTINGS_DOC_MAPPING)) {
      const docPayload: any = {};
      settingKeys.forEach(k => { docPayload[k] = (initState.settings as any)[k]; });
      writes.push(persistWorkspaceDataDoc(progId, docId, docPayload, 'Admin', now));
    }

    // Update assignedManager users
    if (mgrIds.length > 0) {
      const nextGlobalUsers = globalUsers.map(u => {
        if (!mgrIds.includes(u.id)) return u;
        const nextAssigned = Array.from(new Set([...(u.assignedProgrammeIds || []), progId]));
        return { ...u, assignedProgrammeIds: nextAssigned, defaultProgrammeId: u.defaultProgrammeId || progId };
      });
      writes.push(setDoc(doc(db, BASE_COLLECTION, 'users'), { value: cleanData(nextGlobalUsers) }));
    }

    await Promise.all(writes);
    await logAuditEvent({
      programmeId: progId,
      programmeName: newProg.name,
      action: 'PROGRAMME_CREATED',
      affectedRecord: progId,
      metadata: { assignedManagerIds: mgrIds, status: newProg.status },
    });
    await refreshAllProgrammesData();
    return newProg;
  };

  const updateProgramme = async (programme: Programme, auditSummary?: string) => {
    if (!isRootAdmin) throw new Error('Only Admin can update programme metadata.');
    const now = new Date().toISOString();
    const updated: Programme = { ...programme, updatedAt: now };
    await persistProgrammeRecord(programme.id, updated, true);
    await logAuditEvent({
      programmeId: programme.id,
      programmeName: programme.name,
      action: 'PROGRAMME_UPDATED',
      affectedRecord: programme.id,
      metadata: { summary: auditSummary || 'Updated programme configuration' },
    });
  };

  const changeProgrammeStatus = async (programmeId: string, status: ProgrammeStatus, reason?: string) => {
    if (!isRootAdmin) throw new Error('Only Admin can change programme status.');
    const prog = programmes.find(p => p.id === programmeId);
    if (!prog) return;
    const now = new Date().toISOString();
    const prevStatus = prog.status;
    const nextContinuity: ContinuityStatus =
      status === 'Archived' ? 'Archived' :
      status === 'Paused' ? 'Paused' :
      status === 'Active' ? 'Healthy' : prog.continuityStatus || 'Healthy';

    const actItem = {
      id: `act_${Date.now()}`,
      actor: 'Admin',
      actorRole: 'Admin',
      action: status === 'Archived' ? 'PROGRAMME_ARCHIVED' : prevStatus === 'Archived' ? 'PROGRAMME_REOPENED' : 'PROGRAMME_STATUS_CHANGED',
      summary: `Status changed from ${prevStatus} to ${status}${reason ? ` (${reason})` : ''}`,
      timestamp: now,
    };

    await persistProgrammeRecord(
      programmeId,
      {
        ...prog,
        status,
        continuityStatus: nextContinuity,
        updatedAt: now,
        lastActivityAt: now,
        lastActivitySummary: actItem.summary,
        activityHistory: [actItem, ...(prog.activityHistory || [])].slice(0, 50),
      },
      true
    );

    await logAuditEvent({
      programmeId,
      programmeName: prog.name,
      action: actItem.action,
      affectedRecord: programmeId,
      metadata: { from: prevStatus, to: status, reason },
    });
  };

  const assignProgrammeManagers = async (programmeId: string, managerIds: string[], primaryManagerId?: string) => {
    if (!isRootAdmin) throw new Error('Only Admin can assign programme managers.');
    const prog = programmes.find(p => p.id === programmeId);
    if (!prog) return;
    const now = new Date().toISOString();

    const uniqueIds = Array.from(new Set(managerIds));
    const managerEmails = uniqueIds
      .map(id => globalUsers.find(u => u.id === id))
      .filter(Boolean)
      .map(u => (u!.email || toEmail(u!.username)).toLowerCase());

    const actItem = {
      id: `act_${Date.now()}`,
      actor: 'Admin',
      actorRole: 'Admin',
      action: 'OWNERSHIP_TRANSFERRED',
      summary: `Updated assigned managers (${uniqueIds.length} assigned)`,
      timestamp: now,
    };

    await persistProgrammeRecord(
      programmeId,
      {
        ...prog,
        assignedManagerIds: uniqueIds,
        assignedManagerEmails: managerEmails,
        primaryManagerId: primaryManagerId || uniqueIds[0] || '',
        updatedAt: now,
        lastActivityAt: now,
        lastActivitySummary: actItem.summary,
        activityHistory: [actItem, ...(prog.activityHistory || [])].slice(0, 50),
      },
      true
    );

    // Sync globalUsers assignedProgrammeIds
    const nextUsers = globalUsers.map(u => {
      if (!isManagerRole(u)) return u;
      const current = new Set(u.assignedProgrammeIds || []);
      if (uniqueIds.includes(u.id)) current.add(programmeId);
      else current.delete(programmeId);
      const nextArr = Array.from(current);
      return {
        ...u,
        assignedProgrammeIds: nextArr,
        defaultProgrammeId: nextArr.includes(u.defaultProgrammeId || '') ? u.defaultProgrammeId : nextArr[0] || '',
      };
    });
    await setDoc(doc(db, BASE_COLLECTION, 'users'), { value: cleanData(nextUsers) });

    await logAuditEvent({
      programmeId,
      programmeName: prog.name,
      action: 'MANAGER_ASSIGNED',
      affectedRecord: programmeId,
      metadata: { assignedManagerIds: uniqueIds, primaryManagerId: primaryManagerId || uniqueIds[0] || '' },
    });
  };

  const deleteProgramme = async (programmeId: string) => {
    if (!isRootAdmin) throw new Error('Only Admin can delete programmes.');
    if (programmeId === DEFAULT_PROGRAMME_ID && programmes.length <= 1) {
      throw new Error('Cannot delete the only remaining programme.');
    }
    const prog = programmes.find(p => p.id === programmeId);
    await removeProgrammeRecord(programmeId);
    const nextUsers = globalUsers.map(u => ({
      ...u,
      assignedProgrammeIds: (u.assignedProgrammeIds || []).filter(id => id !== programmeId),
    }));
    await setDoc(doc(db, BASE_COLLECTION, 'users'), { value: cleanData(nextUsers) });
    await logAuditEvent({
      programmeId,
      programmeName: prog?.name || programmeId,
      action: 'PROGRAMME_DELETED',
      affectedRecord: programmeId,
    });
  };

  const createManagerAccount = async (payload: {
    username: string;
    fullName?: string;
    phone?: string;
    department?: string;
    notes?: string;
    assignedProgrammeIds?: string[];
    actionPermissions?: ManagerActionPermissions;
  }) => {
    if (!isRootAdmin) throw new Error('Only Admin can create manager accounts.');
    const trimmed = payload.username.trim();
    if (!trimmed || trimmed.toLowerCase() === 'admin') {
      throw new Error('Invalid manager handle.');
    }
    if (globalUsers.some(u => u.username.trim().toLowerCase() === trimmed.toLowerCase())) {
      throw new Error(`Operator handle "${trimmed}" already exists.`);
    }

    const now = new Date().toISOString();
    const newId = `mgr_${Date.now()}`;
    const email = toEmail(trimmed);
    const assignedIds = payload.assignedProgrammeIds || [];

    const newUser: User = {
      id: newId,
      username: trimmed,
      role: UserRole.MANAGER,
      email,
      status: 'active',
      assignedProgrammeIds: assignedIds,
      defaultProgrammeId: assignedIds[0] || '',
      actionPermissions: payload.actionPermissions || DEFAULT_MANAGER_ACTION_PERMISSIONS,
      profile: {
        fullName: payload.fullName || trimmed,
        phone: payload.phone || '',
        department: payload.department || '',
        notes: payload.notes || '',
      },
      createdAt: now,
      lastActivityAt: now,
    };

    await setDoc(doc(db, BASE_COLLECTION, 'users'), { value: cleanData([...globalUsers, newUser]) });

    for (const progId of assignedIds) {
      const prog = programmes.find(p => p.id === progId);
      if (prog) {
        const nextIds = Array.from(new Set([...(prog.assignedManagerIds || []), newId]));
        const nextEmails = Array.from(new Set([...(prog.assignedManagerEmails || []), email]));
        await persistProgrammeRecord(
          progId,
          {
            ...prog,
            assignedManagerIds: nextIds,
            assignedManagerEmails: nextEmails,
            primaryManagerId: prog.primaryManagerId || newId,
            updatedAt: now,
          },
          true
        );
      }
    }

    await logAuditEvent({
      programmeId: assignedIds[0] || 'global',
      programmeName: 'Global Registry',
      action: 'MANAGER_CREATED',
      affectedRecord: `${trimmed} (${newId})`,
      metadata: { assignedProgrammeIds: assignedIds },
    });

    return newUser;
  };

  const updateManagerAccount = async (updatedUser: User) => {
    if (!isRootAdmin) throw new Error('Only Admin can edit manager accounts.');
    const now = new Date().toISOString();
    const isAdm = isAdminHandle(updatedUser);
    const email = (updatedUser.email || toEmail(updatedUser.username)).toLowerCase();
    const sanitized: User = {
      ...updatedUser,
      username: isAdm ? 'Admin' : updatedUser.username.trim(),
      email,
      role: isAdm ? UserRole.ADMIN : UserRole.MANAGER,
    };

    const nextUsers = globalUsers.map(u => (u.id === sanitized.id ? sanitized : u));
    await setDoc(doc(db, BASE_COLLECTION, 'users'), { value: cleanData(nextUsers) });

    if (!isAdm && sanitized.assignedProgrammeIds) {
      const targetSet = new Set(sanitized.assignedProgrammeIds);
      for (const prog of programmes) {
        const hasMgr = (prog.assignedManagerIds || []).includes(sanitized.id);
        const shouldHave = targetSet.has(prog.id);
        if (hasMgr !== shouldHave) {
          const nextIds = shouldHave
            ? Array.from(new Set([...(prog.assignedManagerIds || []), sanitized.id]))
            : (prog.assignedManagerIds || []).filter(id => id !== sanitized.id);
          const nextEmails = nextIds
            .map(id => nextUsers.find(u => u.id === id))
            .filter(Boolean)
            .map(u => (u!.email || toEmail(u!.username)).toLowerCase());
          await persistProgrammeRecord(
            prog.id,
            {
              ...prog,
              assignedManagerIds: nextIds,
              assignedManagerEmails: nextEmails,
              primaryManagerId: prog.primaryManagerId === sanitized.id && !shouldHave ? (nextIds[0] || '') : (prog.primaryManagerId || nextIds[0] || ''),
              updatedAt: now,
            },
            true
          );
        }
      }
    }

    await logAuditEvent({
      programmeId: sanitized.assignedProgrammeIds?.[0] || 'global',
      action: 'MANAGER_UPDATED',
      affectedRecord: sanitized.username,
    });
  };

  const toggleManagerStatus = async (managerId: string, status: 'active' | 'inactive') => {
    if (!isRootAdmin) throw new Error('Only Admin can activate/deactivate managers.');
    const target = globalUsers.find(u => u.id === managerId);
    if (!target || isAdminHandle(target)) return;

    const now = new Date().toISOString();
    const email = (target.email || toEmail(target.username)).toLowerCase();
    const nextUsers = globalUsers.map(u => (u.id === managerId ? { ...u, status } : u));
    await setDoc(doc(db, BASE_COLLECTION, 'users'), { value: cleanData(nextUsers) });

    for (const prog of programmes) {
      if ((prog.assignedManagerIds || []).includes(managerId)) {
        const currentSuspended = new Set<string>((prog as any).suspendedEmails || []);
        if (status === 'inactive') currentSuspended.add(email);
        else currentSuspended.delete(email);
        await persistProgrammeRecord(
          prog.id,
          {
            ...prog,
            suspendedEmails: Array.from(currentSuspended),
            updatedAt: now,
          },
          true
        );
      }
    }

    await logAuditEvent({
      programmeId: target.assignedProgrammeIds?.[0] || 'global',
      action: status === 'active' ? 'MANAGER_ACTIVATED' : 'MANAGER_DEACTIVATED',
      affectedRecord: target.username,
      metadata: { retainedData: true },
    });
  };

  const resetManagerAccess = async (managerId: string) => {
    if (!isRootAdmin) throw new Error('Only Admin can reset manager access.');
    const target = globalUsers.find(u => u.id === managerId);
    if (!target) return;
    const now = new Date().toISOString();
    const nextUsers = globalUsers.map(u =>
      u.id === managerId
        ? {
            ...u,
            status: 'active' as const,
            accessResetAt: now,
          }
        : u
    );
    await setDoc(doc(db, BASE_COLLECTION, 'users'), { value: cleanData(nextUsers) });
    await logAuditEvent({
      programmeId: target.assignedProgrammeIds?.[0] || 'global',
      action: 'MANAGER_ACCESS_RESET',
      affectedRecord: target.username,
    });
  };

  const updateManagerPermissions = async (managerId: string, permissions: ManagerActionPermissions) => {
    if (!isRootAdmin) throw new Error('Only Admin can update manager permissions.');
    const target = globalUsers.find(u => u.id === managerId);
    if (!target) return;

    const canonicalPerms = normalizeManagerPermissions(permissions, target.actionPermissions);
    const nextUsers = globalUsers.map(u => (u.id === managerId ? { ...u, actionPermissions: canonicalPerms } : u));
    await setDoc(doc(db, BASE_COLLECTION, 'users'), { value: cleanData(nextUsers) });

    // Mirror onto assigned programme user lists so fallback reads stay 100% in sync
    const targetHandle = target.username.trim().toLowerCase();
    const targetProgs = programmes.filter(
      p => (p.assignedManagerIds || []).includes(managerId) || (target.assignedProgrammeIds || []).includes(p.id)
    );
    const now = new Date().toISOString();
    await Promise.all(
      targetProgs.map(async prog => {
        const progUsers = allProgrammesData[prog.id]?.users;
        if (Array.isArray(progUsers) && progUsers.some(u => u.id === managerId || u.username?.trim().toLowerCase() === targetHandle)) {
          const syncedUsers = progUsers.map(u =>
            u.id === managerId || u.username?.trim().toLowerCase() === targetHandle
              ? { ...u, actionPermissions: canonicalPerms }
              : u
          );
          await persistWorkspaceDataDoc(prog.id, 'users', syncedUsers, 'Admin', now).catch(() => {});
        }
      })
    );

    await logAuditEvent({
      programmeId: target.assignedProgrammeIds?.[0] || 'global',
      action: 'PERMISSIONS_CHANGED',
      affectedRecord: target.username,
      metadata: {
        templateId: canonicalPerms.templateId || 'custom',
        allowSettingsAccess: canonicalPerms.allowSettingsAccess,
        visibleTabsCount: canonicalPerms.visibleTabs.length,
        actions: canonicalPerms.actions,
        allowedSettingsSubViews: canonicalPerms.allowedSettingsSubViews,
      },
    });
  };

  const saveRoleTemplate = async (template: RoleTemplate) => {
    if (!isRootAdmin) throw new Error('Only Admin can manage role templates.');
    const now = new Date().toISOString();
    const cleanTpl: RoleTemplate = { ...template, updatedAt: now, createdAt: template.createdAt || now };
    await persistRoleTemplate(cleanTpl);
    await logAuditEvent({
      programmeId: 'global',
      action: 'ROLE_TEMPLATE_SAVED',
      affectedRecord: cleanTpl.name,
    });
  };

  const deleteRoleTemplate = async (templateId: string) => {
    if (!isRootAdmin) throw new Error('Only Admin can delete role templates.');
    await removeRoleTemplate(templateId);
    await logAuditEvent({
      programmeId: 'global',
      action: 'ROLE_TEMPLATE_DELETED',
      affectedRecord: templateId,
    });
  };

  const addContinuityNote = async (programmeId: string, content: string, category: ContinuityNote['category'] = 'status') => {
    if (!isRootAdmin) throw new Error('Only Admin can add continuity notes.');
    const prog = programmes.find(p => p.id === programmeId);
    if (!prog || !content.trim()) return;
    const now = new Date().toISOString();
    const note: ContinuityNote = {
      id: `note_${Date.now()}`,
      authorId: currentUser?.id || 'user_admin_01',
      authorName: currentUser?.username || 'Admin',
      content: content.trim(),
      category,
      createdAt: now,
    };
    const nextNotes = [note, ...(prog.continuityNotes || [])];
    await persistProgrammeRecord(programmeId, { ...prog, continuityNotes: nextNotes, updatedAt: now }, true);
    await logAuditEvent({
      programmeId,
      programmeName: prog.name,
      action: 'CONTINUITY_NOTE_ADDED',
      affectedRecord: note.id,
      metadata: { category },
    });
  };

  const deleteContinuityNote = async (programmeId: string, noteId: string) => {
    if (!isRootAdmin) throw new Error('Only Admin can delete continuity notes.');
    const prog = programmes.find(p => p.id === programmeId);
    if (!prog) return;
    const nextNotes = (prog.continuityNotes || []).filter(n => n.id !== noteId);
    await persistProgrammeRecord(programmeId, { ...prog, continuityNotes: nextNotes, updatedAt: new Date().toISOString() }, true);
  };

  // Safe cross-programme & intra-programme Participant Transfer + Ownership History
  const transferParticipants = async (payload: {
    participantIds: string[];
    fromProgrammeId: string;
    toProgrammeId: string;
    toManagerId?: string;
    reason?: string;
  }) => {
    if (!isRootAdmin) throw new Error('Only Admin can transfer participants across programmes or managers.');
    const { participantIds, fromProgrammeId, toProgrammeId, toManagerId, reason } = payload;
    const sourceData = allProgrammesData[fromProgrammeId];
    const targetData = allProgrammesData[toProgrammeId];
    if (!sourceData || !targetData) {
      throw new Error('Source or target programme state could not be loaded.');
    }

    const now = new Date().toISOString();
    const targetProg = programmes.find(p => p.id === toProgrammeId);
    const resolvedManagerId = toManagerId || targetProg?.primaryManagerId || targetProg?.assignedManagerIds?.[0] || '';

    // Same-programme ownership reassignment only
    if (fromProgrammeId === toProgrammeId) {
      const nextParticipants = (sourceData.participants || []).map(p => {
        if (!participantIds.includes(p.id)) return p;
        const rec: OwnershipRecord = {
          id: `own_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          fromProgrammeId,
          toProgrammeId,
          fromManagerId: p.managerId,
          toManagerId: resolvedManagerId,
          transferredBy: currentUser?.username || 'Admin',
          reason: reason || 'Manager ownership reassigned by Admin',
          timestamp: now,
        };
        return {
          ...p,
          programmeId: toProgrammeId,
          managerId: resolvedManagerId,
          ownershipHistory: [...(p.ownershipHistory || []), rec],
        };
      });

      await writeDoc('participants', nextParticipants, toProgrammeId);
      await logAuditEvent({
        programmeId: toProgrammeId,
        programmeName: targetProg?.name,
        action: 'PARTICIPANT_OWNERSHIP_ASSIGNED',
        affectedRecord: `${participantIds.length} participant(s)`,
        metadata: { toManagerId: resolvedManagerId, reason },
      });
      await refreshAllProgrammesData();
      return { transferred: participantIds.length, skippedDuplicates: [], warnings: [] };
    }

    // Cross-programme transfer preserving team, category, item enrollments, tabulations, results
    const skippedDuplicates: string[] = [];
    const warnings: string[] = [];
    const movingParticipants = (sourceData.participants || []).filter(p => participantIds.includes(p.id));
    const existingTargetChests = new Set((targetData.participants || []).map(p => p.chestNumber.trim().toLowerCase()));
    const existingTargetIds = new Set((targetData.participants || []).map(p => p.id));

    let nextTargetTeams = [...(targetData.teams || [])];
    let nextTargetCategories = [...(targetData.categories || [])];
    let nextTargetItems = [...(targetData.items || [])];
    let nextTargetParticipants = [...(targetData.participants || [])];
    let nextTargetTabulation = [...(targetData.tabulation || [])];
    let nextTargetResults = [...(targetData.results || [])];

    const movedIds = new Set<string>();

    for (const p of movingParticipants) {
      if (existingTargetIds.has(p.id) || existingTargetChests.has(p.chestNumber.trim().toLowerCase())) {
        skippedDuplicates.push(`${p.name} (#${p.chestNumber})`);
        continue;
      }

      // Map or safely copy Team by name
      const srcTeam = (sourceData.teams || []).find(t => t.id === p.teamId);
      let targetTeamId = p.teamId;
      if (srcTeam) {
        const matchingTargetTeam = nextTargetTeams.find(t => t.name.trim().toLowerCase() === srcTeam.name.trim().toLowerCase());
        if (matchingTargetTeam) {
          targetTeamId = matchingTargetTeam.id;
        } else {
          const clonedTeam: Team = { ...srcTeam, id: srcTeam.id, programmeId: toProgrammeId };
          nextTargetTeams.push(clonedTeam);
          targetTeamId = clonedTeam.id;
        }
      }

      // Map or safely copy Category by name
      const srcCat = (sourceData.categories || []).find(c => c.id === p.categoryId);
      let targetCatId = p.categoryId;
      if (srcCat) {
        const matchingTargetCat = nextTargetCategories.find(c => c.name.trim().toLowerCase() === srcCat.name.trim().toLowerCase());
        if (matchingTargetCat) {
          targetCatId = matchingTargetCat.id;
        } else {
          const clonedCat: Category = { ...srcCat, id: srcCat.id, programmeId: toProgrammeId };
          nextTargetCategories.push(clonedCat);
          targetCatId = clonedCat.id;
        }
      }

      // Preserve enrolled items in target if missing
      const mappedItemIds: string[] = [];
      for (const itemId of p.itemIds || []) {
        const srcItem = (sourceData.items || []).find(i => i.id === itemId);
        if (!srcItem) continue;
        const matchingTargetItem = nextTargetItems.find(
          i => i.id === srcItem.id || i.name.trim().toLowerCase() === srcItem.name.trim().toLowerCase()
        );
        if (matchingTargetItem) {
          mappedItemIds.push(matchingTargetItem.id);
        } else {
          const clonedItem: Item = { ...srcItem, categoryId: targetCatId, programmeId: toProgrammeId };
          nextTargetItems.push(clonedItem);
          mappedItemIds.push(clonedItem.id);
        }
      }

      // Preserve participant's tabulation entries
      const pTabs = (sourceData.tabulation || []).filter(t => t.participantId === p.id);
      pTabs.forEach(t => {
        if (!nextTargetTabulation.some(ex => ex.id === t.id)) {
          nextTargetTabulation.push({ ...t, categoryId: targetCatId, programmeId: toProgrammeId });
        }
      });

      // Preserve winner entries if declared in source
      (sourceData.results || []).forEach(r => {
        const matchingWinners = (r.winners || []).filter(w => w.participantId === p.id);
        if (matchingWinners.length > 0) {
          const existingResIdx = nextTargetResults.findIndex(tr => tr.itemId === r.itemId && tr.categoryId === targetCatId);
          if (existingResIdx >= 0) {
            const existingW = nextTargetResults[existingResIdx].winners || [];
            const merged = [...existingW, ...matchingWinners.filter(mw => !existingW.some(ew => ew.participantId === mw.participantId))];
            nextTargetResults[existingResIdx] = { ...nextTargetResults[existingResIdx], winners: merged };
          } else {
            nextTargetResults.push({ ...r, categoryId: targetCatId, programmeId: toProgrammeId, winners: matchingWinners });
          }
        }
      });

      const ownershipRec: OwnershipRecord = {
        id: `own_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        fromProgrammeId,
        toProgrammeId,
        fromManagerId: p.managerId,
        toManagerId: resolvedManagerId,
        transferredBy: currentUser?.username || 'Admin',
        reason: reason || 'Cross-programme transfer by Admin',
        timestamp: now,
      };

      nextTargetParticipants.push({
        ...p,
        teamId: targetTeamId,
        categoryId: targetCatId,
        itemIds: mappedItemIds,
        programmeId: toProgrammeId,
        managerId: resolvedManagerId,
        ownershipHistory: [...(p.ownershipHistory || []), ownershipRec],
      });
      existingTargetChests.add(p.chestNumber.trim().toLowerCase());
      movedIds.add(p.id);
    }

    if (movedIds.size > 0) {
      // Remove moved participants from source (preserving other records in source)
      const remainingSourceParticipants = (sourceData.participants || []).filter(p => !movedIds.has(p.id));
      const remainingSourceTabs = (sourceData.tabulation || []).filter(t => !movedIds.has(t.participantId));

      await Promise.all([
        writeDoc('teams', nextTargetTeams, toProgrammeId),
        writeDoc('categories', nextTargetCategories, toProgrammeId),
        writeDoc('items', nextTargetItems, toProgrammeId),
        writeDoc('participants', nextTargetParticipants, toProgrammeId),
        writeDoc('tabulation', nextTargetTabulation, toProgrammeId),
        writeDoc('results', nextTargetResults, toProgrammeId),
        writeDoc('participants', remainingSourceParticipants, fromProgrammeId),
        writeDoc('tabulation', remainingSourceTabs, fromProgrammeId),
      ]);

      await logAuditEvent({
        programmeId: toProgrammeId,
        programmeName: targetProg?.name,
        action: 'PARTICIPANT_TRANSFERRED',
        affectedRecord: `${movedIds.size} participant(s) from ${fromProgrammeId} to ${toProgrammeId}`,
        metadata: { participantIds: Array.from(movedIds), fromProgrammeId, toProgrammeId, toManagerId: resolvedManagerId, reason },
      });

      await refreshAllProgrammesData();
    }

    return { transferred: movedIds.size, skippedDuplicates, warnings };
  };

  const assignParticipantOwnership = async (payload: {
    programmeId: string;
    participantIds: string[];
    managerId: string;
    reason?: string;
  }) => {
    await transferParticipants({
      participantIds: payload.participantIds,
      fromProgrammeId: payload.programmeId,
      toProgrammeId: payload.programmeId,
      toManagerId: payload.managerId,
      reason: payload.reason || 'Bulk ownership assignment',
    });
  };

  // Backups & Restore
  const createProgrammeBackup = async (
    programmeId: string,
    label: string,
    type: ProgrammeBackup['type'] = 'manual'
  ): Promise<ProgrammeBackup> => {
    const prog = programmes.find(p => p.id === programmeId);
    const dataToSnap =
      programmeId === activeProgrammeId && state
        ? state
        : allProgrammesData[programmeId] || createEmptyAppState(programmeId, prog?.name);

    const now = new Date().toISOString();
    const id = `bak_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    const compactSnapshot: Partial<AppState> = {
      programmeId,
      settings: dataToSnap.settings,
      instructions: dataToSnap.instructions,
      lotPool: dataToSnap.lotPool,
      categories: dataToSnap.categories,
      teams: dataToSnap.teams,
      items: dataToSnap.items,
      gradePoints: dataToSnap.gradePoints,
      codeLetters: dataToSnap.codeLetters,
      participants: dataToSnap.participants,
      schedule: dataToSnap.schedule,
      judgeAssignments: dataToSnap.judgeAssignments,
      tabulation: dataToSnap.tabulation,
      results: dataToSnap.results,
      judges: dataToSnap.judges,
      permissions: dataToSnap.permissions,
    };

    const backup: ProgrammeBackup = {
      id,
      programmeId,
      programmeName: prog?.name || dataToSnap.settings.heading || programmeId,
      label: label || `Snapshot ${new Date().toLocaleString()}`,
      type,
      createdBy: currentUser?.username || 'System',
      createdAt: now,
      sizeBytes: JSON.stringify(compactSnapshot).length,
      summary: {
        participants: (dataToSnap.participants || []).length,
        teams: (dataToSnap.teams || []).length,
        items: (dataToSnap.items || []).length,
        results: (dataToSnap.results || []).length,
      },
      snapshot: compactSnapshot,
    };

    if (storageModeRef.current === 'native') {
      try {
        await setDoc(doc(db, 'programmes', programmeId, 'backups', id), cleanData(backup));
      } catch (err) {
        if (!isPermissionDeniedError(err)) throw err;
        activateCompatMode();
      }
    }
    if (storageModeRef.current === 'compat') {
      const { snapshot: snapPayload, ...metaOnly } = backup;
      await setDoc(doc(db, BASE_COLLECTION, compatBackupSnapDocId(programmeId, id)), cleanData({ snapshot: snapPayload }));
      const listRef = doc(db, BASE_COLLECTION, compatBackupsDocId(programmeId));
      const listSnap = await getDoc(listRef);
      const current: ProgrammeBackup[] = Array.isArray(listSnap.data()?.value) ? listSnap.data()!.value : [];
      const next = [{ ...metaOnly, snapshot: {} }, ...current].slice(0, 40);
      await setDoc(listRef, { value: cleanData(next) });
    }

    await logAuditEvent({
      programmeId,
      programmeName: backup.programmeName,
      action: 'BACKUP_CREATED',
      affectedRecord: backup.label,
      metadata: { backupId: id, type },
    });
    return backup;
  };

  const restoreProgrammeBackup = async (
    programmeId: string,
    backup: ProgrammeBackup,
    createPreRestoreBackup = true
  ) => {
    if (backup.programmeId !== programmeId && !isRootAdmin) {
      throw new Error('Isolation error: Cannot restore a backup belonging to another programme.');
    }
    if (createPreRestoreBackup) {
      await createProgrammeBackup(programmeId, `Auto Safety Snapshot before restoring "${backup.label}"`, 'pre_restore');
    }

    let snap = backup.snapshot || {};
    if (Object.keys(snap).length === 0) {
      try {
        const snapDoc = await getDoc(doc(db, BASE_COLLECTION, compatBackupSnapDocId(programmeId, backup.id)));
        snap = snapDoc.data()?.snapshot || {};
      } catch {}
    }

    const writes: Promise<any>[] = [];

    for (const key of PROG_DATA_KEYS) {
      if (key === 'users') continue;
      if ((snap as any)[key] !== undefined) {
        writes.push(writeDoc(key, (snap as any)[key], programmeId));
      }
    }

    if (snap.settings) {
      for (const [docId, settingKeys] of Object.entries(SETTINGS_DOC_MAPPING)) {
        const docPayload: any = {};
        settingKeys.forEach(k => {
          docPayload[k] = (snap.settings as any)[k];
        });
        writes.push(writeDoc(docId, docPayload, programmeId));
      }
    }

    await Promise.all(writes);
    await logAuditEvent({
      programmeId,
      programmeName: backup.programmeName,
      action: 'BACKUP_RESTORED',
      affectedRecord: backup.label,
      metadata: { backupId: backup.id, preRestoreBackup: createPreRestoreBackup },
    });
    if (isRootAdmin) await refreshAllProgrammesData();
  };

  // Strict Programme-Scoped Delete All Data / Reset
  const resetProgrammeData = async (programmeId: string, confirmationName: string) => {
    const prog = programmes.find(p => p.id === programmeId);
    const progName = prog?.name || state?.settings.heading || programmeId;

    if (!isRootAdmin && !programmes.some(p => p.id === programmeId)) {
      return { ok: false, error: 'Unauthorized: Cannot reset another manager’s programme.' };
    }
    if (!isRootAdmin && (!hasPermission(TABS.GENERAL_SETTINGS) || !hasSettingsSubViewPermission('data') || !hasActionPermission('delete'))) {
      return { ok: false, error: 'Permission denied: Programme reset requires Settings (Continuity) & Delete capability.' };
    }
    if (confirmationName.trim().toLowerCase() !== progName.trim().toLowerCase()) {
      return { ok: false, error: `Confirmation mismatch. Please type "${progName}" exactly.` };
    }

    // Save recoverable Trash / Pre-Reset backup snapshot first!
    const preResetBackup = await createProgrammeBackup(programmeId, `Trash Archive (Pre-Reset: ${new Date().toLocaleString()})`, 'pre_reset');

    const empty = createEmptyAppState(programmeId, progName);
    const resettableKeys = [
      'categories', 'teams', 'items', 'codeLetters', 'participants',
      'schedule', 'judgeAssignments', 'tabulation', 'results', 'judges', 'lotPool',
    ];

    await Promise.all(resettableKeys.map(k => writeDoc(k, (empty as any)[k], programmeId)));

    await logAuditEvent({
      programmeId,
      programmeName: progName,
      action: 'PROGRAMME_RESET',
      affectedRecord: progName,
      metadata: { preResetBackupId: preResetBackup.id, preservedUsersAndOtherProgrammes: true },
    });

    if (isRootAdmin) await refreshAllProgrammesData();
    return { ok: true, backupId: preResetBackup.id };
  };

  const exportProgrammeJson = async (programmeId: string) => {
    if (!isRootAdmin && !programmes.some(p => p.id === programmeId)) {
      throw new Error('Unauthorized export attempt.');
    }
    if (!isRootAdmin && (!hasActionPermission('export') || (!hasPermission(TABS.GENERAL_SETTINGS) && !hasPermission(TABS.REPORTS)))) {
      throw new Error('Permission denied: Export capability is disabled for your account.');
    }
    const prog = programmes.find(p => p.id === programmeId);
    const dataToExport =
      programmeId === activeProgrammeId && state
        ? state
        : allProgrammesData[programmeId] || state;
    if (!dataToExport) return;

    const envelope = {
      meta: {
        schema: 'amazio-programme-v2',
        programmeId,
        programmeName: prog?.name || dataToExport.settings.heading,
        exportedBy: currentUser?.username || 'Operator',
        exportedAt: new Date().toISOString(),
      },
      data: dataToExport,
    };

    const blob = new Blob([JSON.stringify(envelope, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    const safeName = (prog?.name || programmeId).replace(/[^a-zA-Z0-9_-]/g, '_');
    a.href = URL.createObjectURL(blob);
    a.download = `${safeName}_backup.json`;
    a.click();

    await logAuditEvent({
      programmeId,
      programmeName: prog?.name,
      action: 'BACKUP_EXPORTED',
      affectedRecord: `${safeName}_backup.json`,
    });
  };

  const importProgrammeJson = async (programmeId: string, file: File) => {
    if (!isRootAdmin && !programmes.some(p => p.id === programmeId)) {
      return { ok: false, error: 'Unauthorized: Cannot restore into another programme.' };
    }
    if (!isRootAdmin && (!hasPermission(TABS.GENERAL_SETTINGS) || !hasSettingsSubViewPermission('data') || !hasActionPermission('manage'))) {
      return { ok: false, error: 'Permission denied: Programme restore requires Settings (Continuity) & Manage capability.' };
    }
    const text = await file.text();
    const parsed = JSON.parse(text);
    const fileProgId = parsed?.meta?.programmeId;
    const payloadData: Partial<AppState> = parsed?.meta?.schema === 'amazio-programme-v2' ? parsed.data : parsed;

    // Prevent cross-programme backup file tampering by Managers
    if (!isRootAdmin && (!fileProgId || fileProgId !== programmeId)) {
      return {
        ok: false,
        error: `Access denied: This backup belongs to another programme (${fileProgId || 'unscoped'}) and cannot be imported here.`,
      };
    }

    const bak: ProgrammeBackup = {
      id: `imp_${Date.now()}`,
      programmeId,
      programmeName: programmes.find(p => p.id === programmeId)?.name || programmeId,
      label: `File Import (${file.name})`,
      type: 'manual',
      createdBy: currentUser?.username || 'Operator',
      createdAt: new Date().toISOString(),
      snapshot: payloadData,
    };

    await restoreProgrammeBackup(programmeId, bak, true);
    return { ok: true };
  };

  // --- Standard Entity Operations (Strictly Scoped to activeProgrammeId) ---

  const genericOps = (listName: keyof AppState, requiredTab?: string) => ({
    add: async (payload: any) => {
      if (!state) return;
      assertCapability('create', requiredTab, String(listName));
      const currentList = Array.isArray(state[listName]) ? (state[listName] as any[]) : [];
      const stamped = {
        ...payload,
        id: `${listName}_${Date.now()}`,
        programmeId: activeProgrammeId || payload.programmeId,
        ...(listName === 'participants' && !payload.managerId && currentUser
          ? { managerId: activeProgramme?.primaryManagerId || currentUser.id }
          : {}),
      };
      await writeDoc(listName as string, [...currentList, stamped]);
    },
    update: async (payload: any) => {
      if (!state) return;
      assertCapability('edit', requiredTab, String(listName));
      const currentList = Array.isArray(state[listName]) ? (state[listName] as any[]) : [];
      const stamped = { ...payload, programmeId: activeProgrammeId || payload.programmeId };
      const newList = currentList.map(item => (item.id === payload.id ? stamped : item));
      await writeDoc(listName as string, newList);
    },
    deleteMultiple: async (ids: string[]) => {
      if (!state) return;
      assertCapability('delete', requiredTab, String(listName));
      const currentList = Array.isArray(state[listName]) ? (state[listName] as any[]) : [];
      const newList = currentList.filter(item => !ids.includes(item.id));
      await writeDoc(listName as string, newList);
    },
  });

  const catOps = genericOps('categories', TABS.TEAMS_CATEGORIES);
  const teamOps = genericOps('teams', TABS.TEAMS_CATEGORIES);
  const itemOps = genericOps('items', TABS.ITEMS);
  const partOps = genericOps('participants');

  const switchEdition = async (id: string) => {
    setActiveEditionId(id);
    try { localStorage.setItem('artfest_active_edition', id); } catch {}
  };

  const createEdition = async (payload: { name: string; editionNumber: number; year: string | number; copyStructure?: boolean }) => {
    assertCapability('manage', TABS.GENERAL_SETTINGS, 'Festival Editions');
    if (!isRootAdmin && !hasSettingsSubViewPermission('details')) {
      throw new Error('Permission denied: Event Details sub-section is restricted.');
    }
    const newEd: Edition = {
      id: `edition_${Date.now()}`,
      editionNumber: payload.editionNumber,
      name: payload.name,
      year: payload.year,
      createdAt: new Date().toISOString(),
      isArchived: false,
    };
    const nextEditions = [...editions, newEd].sort((a, b) => a.editionNumber - b.editionNumber);
    setEditions(nextEditions);
    try { localStorage.setItem('artfest_editions', JSON.stringify(nextEditions)); } catch {}
    await setDoc(doc(db, BASE_COLLECTION, 'editions'), { value: cleanData(nextEditions) });
    await switchEdition(newEd.id);
  };

  const updateEdition = async (payload: Edition) => {
    assertCapability('manage', TABS.GENERAL_SETTINGS, 'Festival Editions');
    if (!isRootAdmin && !hasSettingsSubViewPermission('details')) {
      throw new Error('Permission denied: Event Details sub-section is restricted.');
    }
    const nextEditions = editions.map(e => (e.id === payload.id ? payload : e));
    setEditions(nextEditions);
    try { localStorage.setItem('artfest_editions', JSON.stringify(nextEditions)); } catch {}
    await setDoc(doc(db, BASE_COLLECTION, 'editions'), { value: cleanData(nextEditions) });
  };

  const deleteEdition = async (id: string) => {
    if (id === 'edition_1') return;
    assertCapability('delete', TABS.GENERAL_SETTINGS, 'Festival Editions');
    if (!isRootAdmin && !hasSettingsSubViewPermission('details')) {
      throw new Error('Permission denied: Event Details sub-section is restricted.');
    }
    const nextEditions = editions.filter(e => e.id !== id);
    setEditions(nextEditions);
    try { localStorage.setItem('artfest_editions', JSON.stringify(nextEditions)); } catch {}
    await setDoc(doc(db, BASE_COLLECTION, 'editions'), { value: cleanData(nextEditions) });
    if (activeEditionId === id) {
      await switchEdition(nextEditions[0]?.id || 'edition_1');
    }
  };

  const isLoading =
    authLoading ||
    (firebaseUser
      ? (!globalUsersLoaded || !programmesLoaded || workspaceLoading)
      : Object.values(legacyLoadingMap).some(v => v));

  const contextValue: FirebaseContextType = {
    state,
    currentUser,
    firebaseUser,
    loading: isLoading,
    isOnline,
    isRootAdmin,
    isDeactivatedUser,
    isReadOnlyPreview,
    previewManagerId,
    programmes,
    activeProgrammeId,
    activeProgramme,
    switchProgramme,
    openReadOnlyPreview,
    exitReadOnlyPreview,
    adminActiveTab,
    setAdminActiveTab,
    globalUsers,
    roleTemplates,
    auditLogs,
    programmeBackups,
    allProgrammesData,
    loadingAllProgrammes,
    refreshAllProgrammesData,
    syncStatus,
    lastSavedAt,
    hasPermission,
    hasActionPermission,
    hasSettingsSubViewPermission,
    getEffectiveManagerPermissions,
    createProgramme,
    updateProgramme,
    changeProgrammeStatus,
    assignProgrammeManagers,
    deleteProgramme,
    createManagerAccount,
    updateManagerAccount,
    toggleManagerStatus,
    resetManagerAccess,
    updateManagerPermissions,
    saveRoleTemplate,
    deleteRoleTemplate,
    addContinuityNote,
    deleteContinuityNote,
    transferParticipants,
    assignParticipantOwnership,
    createProgrammeBackup,
    restoreProgrammeBackup,
    resetProgrammeData,
    exportProgrammeJson,
    importProgrammeJson,
    logAuditEvent,

    login,
    logout,
    globalFilters,
    setGlobalFilters,
    globalSearchTerm,
    setGlobalSearchTerm,
    dataEntryView,
    setDataEntryView,
    itemsSubView,
    setItemsSubView,
    teamsSubView,
    setTeamsSubView,
    gradeSubView,
    setGradeSubView,
    scoringSubView,
    setScoringSubView,
    judgesSubView,
    setJudgesSubView,
    settingsSubView,
    setSettingsSubView,

    updateSettings: async (p) => {
      if (!state) return;
      const keys = Object.keys(p);
      const isMobileRailOnly = keys.length === 1 && keys[0] === 'mobileSidebarMode';

      if (!isRootAdmin && !isMobileRailOnly) {
        const DETAILS_KEYS = ['institutionDetails', 'organizingTeam', 'heading', 'description', 'eventDates', 'branding', 'homePage'];
        const DISPLAY_KEYS = ['enableFloatingNav', 'projector', 'reportSettings', 'mobileSidebarMode', 'maxItemsPerParticipant', 'maxTotalItemsPerParticipant', 'defaultParticipantsPerItem'];
        const USERS_KEYS = ['adminAccessCode', 'adminCodeProtectedEdits'];
        const INSTRUCTIONS_KEYS = ['generalInstructions'];
        const LOGISTICS_KEYS = ['eventDays', 'stages', 'timeSlots', 'scheduleDisplayPriority'];
        const SCORING_KEYS = ['defaultPoints', 'standingRewards', 'rankingStrategy', 'autoCodeAssignment'];

        for (const key of keys) {
          if (USERS_KEYS.includes(key)) {
            assertCapability('manage', TABS.GENERAL_SETTINGS, 'Users & Security Settings');
            if (!hasSettingsSubViewPermission('users')) throw new Error('Permission denied: Users & Access settings restricted.');
          } else if (DETAILS_KEYS.includes(key)) {
            assertCapability('manage', TABS.GENERAL_SETTINGS, 'Event Details');
            if (!hasSettingsSubViewPermission('details')) throw new Error('Permission denied: Event Details settings restricted.');
          } else if (INSTRUCTIONS_KEYS.includes(key)) {
            assertCapability('manage', TABS.GENERAL_SETTINGS, 'Instructions');
            if (!hasSettingsSubViewPermission('instructions')) throw new Error('Permission denied: Instructions settings restricted.');
          } else if (DISPLAY_KEYS.includes(key)) {
            assertCapability('manage', TABS.GENERAL_SETTINGS, 'Display & Layout');
            if (!hasSettingsSubViewPermission('display')) throw new Error('Permission denied: Display & Layout settings restricted.');
          } else if (LOGISTICS_KEYS.includes(key)) {
            const okViaSchedule = hasPermission(TABS.SCHEDULE) && hasActionPermission('edit');
            const okViaSettings = hasPermission(TABS.GENERAL_SETTINGS) && hasSettingsSubViewPermission('display') && hasActionPermission('manage');
            if (!okViaSchedule && !okViaSettings) throw new Error('Permission denied: Schedule configuration restricted.');
          } else if (SCORING_KEYS.includes(key)) {
            const okViaGrades = hasPermission(TABS.GRADE_POINTS) && hasActionPermission('edit');
            const okViaSettings = hasPermission(TABS.GENERAL_SETTINGS) && hasActionPermission('manage');
            if (!okViaGrades && !okViaSettings) throw new Error('Permission denied: Scoring rules configuration restricted.');
          } else {
            assertCapability('manage', TABS.GENERAL_SETTINGS, 'Settings');
          }
        }
      }

      const affectedDocs = new Set<string>();
      keys.forEach(key => {
        for (const [docId, docKeys] of Object.entries(SETTINGS_DOC_MAPPING)) {
          if ((docKeys as string[]).includes(key)) {
            affectedDocs.add(docId);
          }
        }
      });

      await Promise.all(
        Array.from(affectedDocs).map(docId => {
          const keysForThisDoc = SETTINGS_DOC_MAPPING[docId];
          const updatedDataForDoc: any = {};
          keysForThisDoc.forEach(k => {
            updatedDataForDoc[k] = (p as any)[k] !== undefined ? (p as any)[k] : (state.settings as any)[k];
          });
          return writeDoc(docId, updatedDataForDoc);
        })
      );

      if (activeProgrammeId) {
        logAuditEvent({
          programmeId: activeProgrammeId,
          programmeName: activeProgramme?.name,
          action: 'SETTINGS_CHANGED',
          affectedRecord: keys.join(', '),
        });
      }
    },

    updateLotPool: (p) => writeDoc('lotPool', p),
    updateCustomFonts: (p) => {
      assertCapability('manage', TABS.GENERAL_SETTINGS, 'Custom Fonts');
      if (!isRootAdmin && !hasSettingsSubViewPermission('display')) throw new Error('Permission denied: Display & Layout restricted.');
      return writeDoc('customFonts', p);
    },
    updateGeneralCustomFonts: (p) => {
      assertCapability('manage', TABS.GENERAL_SETTINGS, 'General Fonts');
      if (!isRootAdmin && !hasSettingsSubViewPermission('display')) throw new Error('Permission denied: Display & Layout restricted.');
      return writeDoc('generalCustomFonts', p);
    },
    updateCustomBackgrounds: (p) => {
      assertCapability('edit', TABS.CREATIVE_STUDIO, 'Custom Backgrounds');
      return writeDoc('customBackgrounds', p);
    },

    addCategory: catOps.add,
    addMultipleCategories: async (p) => {
      assertCapability('create', TABS.TEAMS_CATEGORIES, 'Categories');
      return writeDoc('categories', [
        ...(state?.categories || []),
        ...p.map(c => ({ ...c, programmeId: activeProgrammeId || c.programmeId })),
      ]);
    },
    updateCategory: catOps.update,
    reorderCategories: (p) => {
      assertCapability('edit', TABS.TEAMS_CATEGORIES, 'Categories');
      return writeDoc('categories', p);
    },
    deleteMultipleCategories: catOps.deleteMultiple,

    addTeam: teamOps.add,
    addMultipleTeams: async (p) => {
      assertCapability('create', TABS.TEAMS_CATEGORIES, 'Teams');
      return writeDoc('teams', [
        ...(state?.teams || []),
        ...p.map(t => ({ ...t, programmeId: activeProgrammeId || t.programmeId })),
      ]);
    },
    updateTeam: teamOps.update,
    reorderTeams: (p) => {
      assertCapability('edit', TABS.TEAMS_CATEGORIES, 'Teams');
      return writeDoc('teams', p);
    },
    deleteMultipleTeams: teamOps.deleteMultiple,

    addItem: itemOps.add,
    addMultipleItems: async (p) => {
      assertCapability('create', TABS.ITEMS, 'Items');
      return writeDoc('items', [
        ...(state?.items || []),
        ...p.map(i => ({ ...i, programmeId: activeProgrammeId || i.programmeId })),
      ]);
    },
    updateItem: itemOps.update,
    deleteMultipleItems: async (ids: string[]) => {
      if (!state) return;
      assertCapability('delete', TABS.ITEMS, 'Items');
      const newItems = (state.items || []).filter(item => !ids.includes(item.id));
      const promises: Promise<any>[] = [writeDoc('items', newItems)];

      let participantsChanged = false;
      const newParticipants = (state.participants || []).map(p => {
        const hasItem = (p.itemIds || []).some(id => ids.includes(id));
        if (!hasItem) return p;
        participantsChanged = true;
        const nextItemIds = (p.itemIds || []).filter(id => !ids.includes(id));
        const nextItemGroups = { ...(p.itemGroups || {}) };
        const nextLeaders = (p.groupLeaderItemIds || []).filter(id => !ids.includes(id));
        const nextChests = { ...(p.groupChestNumbers || {}) };
        ids.forEach(id => {
          delete nextItemGroups[id];
          delete nextChests[id];
        });
        return { ...p, itemIds: nextItemIds, itemGroups: nextItemGroups, groupLeaderItemIds: nextLeaders, groupChestNumbers: nextChests };
      });
      if (participantsChanged) promises.push(writeDoc('participants', newParticipants));
      if ((state.schedule || []).some(s => ids.includes(s.itemId))) promises.push(writeDoc('schedule', (state.schedule || []).filter(s => !ids.includes(s.itemId))));
      if ((state.judgeAssignments || []).some(j => ids.includes(j.itemId))) promises.push(writeDoc('judgeAssignments', (state.judgeAssignments || []).filter(j => !ids.includes(j.itemId))));
      if ((state.tabulation || []).some(t => ids.includes(t.itemId))) promises.push(writeDoc('tabulation', (state.tabulation || []).filter(t => !ids.includes(t.itemId))));
      if ((state.results || []).some(r => ids.includes(r.itemId))) promises.push(writeDoc('results', (state.results || []).filter(r => !ids.includes(r.itemId))));

      await Promise.all(promises);
      if (activeProgrammeId) {
        logAuditEvent({
          programmeId: activeProgrammeId,
          programmeName: activeProgramme?.name,
          action: 'ITEMS_DELETED',
          affectedRecord: `${ids.length} item(s)`,
        });
      }
    },

    addGrade: async ({ itemType, grade }) => {
      if (!state) return;
      assertCapability('create', TABS.GRADE_POINTS, 'Grade Tiers');
      const currentGrades = state.gradePoints?.[itemType] || [];
      const list = [...currentGrades, { ...grade, id: `g_${Date.now()}` }];
      await writeDoc('gradePoints', { ...(state.gradePoints || { single: [], group: [] }), [itemType]: list });
    },
    updateGrade: async ({ itemType, grade }) => {
      if (!state) return;
      assertCapability('edit', TABS.GRADE_POINTS, 'Grade Tiers');
      const currentGrades = state.gradePoints?.[itemType] || [];
      const list = currentGrades.map(g => (g.id === grade.id ? grade : g));
      await writeDoc('gradePoints', { ...(state.gradePoints || { single: [], group: [] }), [itemType]: list });
    },
    deleteGrade: async ({ itemType, gradeId }) => {
      if (!state) return;
      assertCapability('delete', TABS.GRADE_POINTS, 'Grade Tiers');
      const currentGrades = state.gradePoints?.[itemType] || [];
      const list = currentGrades.filter(g => g.id !== gradeId);
      await writeDoc('gradePoints', { ...(state.gradePoints || { single: [], group: [] }), [itemType]: list });
    },

    addCodeLetter: async (p) => {
      assertCapability('create', TABS.GRADE_POINTS, 'Code Letters');
      return writeDoc('codeLetters', [...(state?.codeLetters || []), { ...p, id: (p as any).id || `c_${p.code || Date.now()}_${Date.now()}`, programmeId: activeProgrammeId || undefined }]);
    },
    addMultipleCodeLetters: async (p) => {
      assertCapability('create', TABS.GRADE_POINTS, 'Code Letters');
      const itemsWithId = (p || []).map((item, idx) => ({
        ...item,
        id: item.id || `c_${item.code || 'code'}_${Date.now()}_${idx}`,
        programmeId: activeProgrammeId || item.programmeId,
      }));
      return writeDoc('codeLetters', [...(state?.codeLetters || []), ...itemsWithId]);
    },
    updateCodeLetter: async (p) => {
      assertCapability('edit', TABS.GRADE_POINTS, 'Code Letters');
      return writeDoc('codeLetters', (state?.codeLetters || []).map(c => (c.id === p.id ? p : c)));
    },
    reorderCodeLetters: (p) => {
      assertCapability('edit', TABS.GRADE_POINTS, 'Code Letters');
      return writeDoc('codeLetters', p);
    },
    deleteCodeLetter: async (id) => {
      assertCapability('delete', TABS.GRADE_POINTS, 'Code Letters');
      return writeDoc('codeLetters', (state?.codeLetters || []).filter(c => c.id !== id));
    },
    deleteMultipleCodeLetters: async (ids) => {
      assertCapability('delete', TABS.GRADE_POINTS, 'Code Letters');
      return writeDoc('codeLetters', (state?.codeLetters || []).filter(c => !ids.includes(c.id)));
    },

    addJudge: async (p) => {
      assertCapability('create', TABS.JUDGES_MANAGEMENT, 'Judges');
      return writeDoc('judges', [...(state?.judges || []), { ...p, id: `j_${Date.now()}`, programmeId: activeProgrammeId || undefined }]);
    },
    updateJudge: async (p) => {
      assertCapability('edit', TABS.JUDGES_MANAGEMENT, 'Judges');
      return writeDoc('judges', (state?.judges || []).map(j => (j.id === p.id ? p : j)));
    },
    reorderJudges: (p) => {
      assertCapability('edit', TABS.JUDGES_MANAGEMENT, 'Judges');
      return writeDoc('judges', p);
    },
    deleteMultipleJudges: async (ids) => {
      assertCapability('delete', TABS.JUDGES_MANAGEMENT, 'Judges');
      return writeDoc('judges', (state?.judges || []).filter(j => !ids.includes(j.id)));
    },
    updateItemJudges: async (p) => {
      assertCapability('edit', TABS.JUDGES_MANAGEMENT, 'Judge Assignments');
      const assignments = (state?.judgeAssignments || []).filter(a => a.itemId !== p.itemId);
      assignments.push({ ...p, id: `${p.itemId}-${p.categoryId}`, programmeId: activeProgrammeId || undefined });
      await writeDoc('judgeAssignments', assignments);
    },
    setJudgeAssignments: (p) => {
      assertCapability('edit', TABS.JUDGES_MANAGEMENT, 'Judge Assignments');
      return writeDoc('judgeAssignments', p);
    },

    addParticipant: partOps.add,
    addMultipleParticipants: async (p) => {
      assertCapability('create', undefined, 'Participants');
      return writeDoc('participants', [
        ...(state?.participants || []),
        ...(p || []).map(part => ({
          ...part,
          programmeId: activeProgrammeId || part.programmeId,
          managerId: part.managerId || activeProgramme?.primaryManagerId || currentUser?.id,
        })),
      ]);
    },
    updateParticipant: partOps.update,
    updateMultipleParticipants: async (p) => {
      assertCapability('edit', undefined, 'Participants');
      const map = new Map((p || []).map(x => [x.id, { ...x, programmeId: activeProgrammeId || x.programmeId }]));
      const next = (state?.participants || []).map(x => (map.has(x.id) ? map.get(x.id)! : x));
      await writeDoc('participants', next);
    },
    deleteMultipleParticipants: async (ids: string[]) => {
      if (!state) return;
      assertCapability('delete', undefined, 'Participants');
      const newParticipants = (state.participants || []).filter(p => !ids.includes(p.id));
      const promises: Promise<any>[] = [writeDoc('participants', newParticipants)];
      if ((state.tabulation || []).some(t => ids.includes(t.participantId))) {
        promises.push(writeDoc('tabulation', (state.tabulation || []).filter(t => !ids.includes(t.participantId))));
      }
      await Promise.all(promises);
      if (activeProgrammeId) {
        logAuditEvent({
          programmeId: activeProgrammeId,
          programmeName: activeProgramme?.name,
          action: 'PARTICIPANTS_DELETED',
          affectedRecord: `${ids.length} participant(s)`,
        });
      }
    },

    setSchedule: (p) => {
      assertCapability('edit', TABS.SCHEDULE, 'Schedule');
      return writeDoc('schedule', p);
    },
    addScheduleEvent: async (p) => {
      assertCapability('create', TABS.SCHEDULE, 'Schedule');
      return writeDoc('schedule', [...(state?.schedule || []), { ...p, programmeId: activeProgrammeId || p.programmeId }]);
    },
    deleteScheduleEvent: async (id: string) => {
      if (!state) return;
      assertCapability('delete', TABS.SCHEDULE, 'Schedule');
      await writeDoc('schedule', (state.schedule || []).filter(s => s.id !== id));
    },
    deleteMultipleScheduleEvents: async (ids: string[]) => {
      if (!state) return;
      assertCapability('delete', TABS.SCHEDULE, 'Schedule');
      await writeDoc('schedule', (state.schedule || []).filter(s => !ids.includes(s.id)));
    },
    clearSchedule: async () => {
      if (!state) return;
      assertCapability('delete', TABS.SCHEDULE, 'Schedule');
      await writeDoc('schedule', []);
    },

    updateTabulationEntry: async (p) => {
      assertCapability('edit', TABS.SCORING_RESULTS, 'Tabulation');
      const next = (state?.tabulation || []).filter(t => t.id !== p.id);
      next.push({ ...p, programmeId: activeProgrammeId || p.programmeId });
      await writeDoc('tabulation', next);
    },
    updateMultipleTabulationEntries: async (p) => {
      assertCapability('edit', TABS.SCORING_RESULTS, 'Tabulation');
      const map = new Map((p || []).map(x => [x.id, { ...x, programmeId: activeProgrammeId || x.programmeId }]));
      const next = (state?.tabulation || []).map(x => (map.has(x.id) ? map.get(x.id)! : x));
      (p || []).forEach(x => {
        if (!(state?.tabulation || []).find(t => t.id === x.id)) next.push({ ...x, programmeId: activeProgrammeId || x.programmeId });
      });
      await writeDoc('tabulation', next);
    },
    deleteEventTabulation: async (itemId) => {
      assertCapability('delete', TABS.SCORING_RESULTS, 'Tabulation');
      return writeDoc('tabulation', (state?.tabulation || []).filter(t => t.itemId !== itemId));
    },
    saveResult: async (payload: Result) => {
      if (!state) return;
      const existing = (state.results || []).find(r => r.itemId === payload.itemId);
      if (payload.status === ResultStatus.DECLARED) {
        assertCapability('declare', TABS.SCORING_RESULTS, 'Declare Results');
      } else if (existing?.status === ResultStatus.DECLARED) {
        assertCapability('unlock', TABS.SCORING_RESULTS, 'Unlock Results');
      } else {
        assertCapability('edit', TABS.SCORING_RESULTS, 'Results');
      }
      const stamped: Result = { ...payload, programmeId: activeProgrammeId || payload.programmeId };
      const nextResults = (state.results || []).filter(r => r.itemId !== payload.itemId);
      nextResults.push(stamped);
      await writeDoc('results', nextResults);
      if (activeProgrammeId) {
        logAuditEvent({
          programmeId: activeProgrammeId,
          programmeName: activeProgramme?.name,
          action: payload.status === ResultStatus.DECLARED ? 'RESULT_DECLARED' : 'RESULT_MODIFIED',
          affectedRecord: `Item ${payload.itemId}`,
          metadata: { status: payload.status, winnersCount: (payload.winners || []).length },
        });
      }
    },

    // Local Programme Operator management (Managers manage local Team Leaders, Judges, Third Party; Admin manages Managers globally)
    addUser: async (p) => {
      assertCapability('manage', TABS.GENERAL_SETTINGS, 'Users & Access');
      if (!isRootAdmin && !hasSettingsSubViewPermission('users')) {
        throw new Error('Permission denied: Users & Access sub-section is restricted.');
      }
      const isAdm = p.username?.trim().toLowerCase() === 'admin';
      const isMgr = p.role === UserRole.MANAGER || p.role === UserRole.ADMIN || isAdm;
      if (isMgr && !isRootAdmin) {
        throw new Error('Only Admin can add Manager accounts.');
      }
      const email = toEmail(p.username || '');
      const sanitized: User = {
        ...p,
        id: `u_${Date.now()}`,
        username: isAdm ? 'Admin' : (p.username || '').trim(),
        email,
        status: 'active',
        programmeId: activeProgrammeId || undefined,
        role: isAdm ? UserRole.ADMIN : p.role,
      };

      const nextList = [...(state?.users || []), sanitized];
      await writeDoc('users', nextList);

      // Update assignedOperatorEmails on programme doc so local operators can authenticate & access their assigned programme
      if (activeProgramme && !isMgr) {
        const nextOpEmails = Array.from(new Set([...((activeProgramme as any).assignedOperatorEmails || []), email]));
        await persistProgrammeRecord(activeProgramme.id, { assignedOperatorEmails: nextOpEmails }, true);
      }
    },
    updateUser: async (p) => {
      assertCapability('manage', TABS.GENERAL_SETTINGS, 'Users & Access');
      if (!isRootAdmin && !hasSettingsSubViewPermission('users')) {
        throw new Error('Permission denied: Users & Access sub-section is restricted.');
      }
      const isAdm = p.username?.trim().toLowerCase() === 'admin';
      const isMgr = p.role === UserRole.MANAGER || p.role === UserRole.ADMIN || isAdm;
      if (isMgr && !isRootAdmin) {
        throw new Error('Only Admin can update Manager accounts.');
      }
      const sanitized: User = {
        ...p,
        username: isAdm ? 'Admin' : (p.username || '').trim(),
        email: p.email || toEmail(p.username || ''),
        role: isAdm ? UserRole.ADMIN : p.role,
      };
      await writeDoc('users', (state?.users || []).map(u => (u.id === p.id ? sanitized : u)));
    },
    deleteUser: async (id) => {
      assertCapability('manage', TABS.GENERAL_SETTINGS, 'Users & Access');
      if (!isRootAdmin && !hasSettingsSubViewPermission('users')) {
        throw new Error('Permission denied: Users & Access sub-section is restricted.');
      }
      const target = (state?.users || []).find(u => u.id === id);
      if (target?.username?.trim().toLowerCase() === 'admin') return;
      if ((target?.role === UserRole.MANAGER || target?.role === UserRole.ADMIN) && !isRootAdmin) {
        throw new Error('Only Admin can delete Manager accounts.');
      }
      await writeDoc('users', (state?.users || []).filter(u => u.id !== id));
    },

    updatePermissions: async ({ role, pages }) => {
      assertCapability('manage', TABS.GENERAL_SETTINGS, 'Role Scopes');
      if (!isRootAdmin && !hasSettingsSubViewPermission('users')) {
        throw new Error('Permission denied: Users & Access sub-section is restricted.');
      }
      if (activeProgrammeId) {
        logAuditEvent({
          programmeId: activeProgrammeId,
          programmeName: activeProgramme?.name,
          action: 'ROLE_PERMISSIONS_UPDATED',
          affectedRecord: role,
          metadata: { pagesCount: pages.length },
        });
      }
      return writeDoc('permissions', { ...state?.permissions, [role]: pages });
    },
    updateInstruction: async ({ page, text }) => {
      assertCapability('manage', TABS.GENERAL_SETTINGS, 'Instructions');
      if (!isRootAdmin && !hasSettingsSubViewPermission('instructions')) {
        throw new Error('Permission denied: Instructions sub-section is restricted.');
      }
      return writeDoc('instructions', { ...state?.instructions, [page]: text });
    },

    // Programme-scoped backup, restore, and reset adapters
    backupData: () => {
      assertCapability('export', TABS.GENERAL_SETTINGS, 'Backup Export');
      if (activeProgrammeId) {
        exportProgrammeJson(activeProgrammeId);
        return;
      }
      const blob = new Blob([JSON.stringify(state)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'artfest.json';
      a.click();
    },
    restoreData: async (file) => {
      assertCapability('manage', TABS.GENERAL_SETTINGS, 'Backup Restore');
      if (!activeProgrammeId) return;
      const res = await importProgrammeJson(activeProgrammeId, file);
      if (!res.ok) {
        alert(res.error || 'Failed to restore programme backup.');
      } else {
        alert('Programme backup restored safely with a pre-restore recovery snapshot saved.');
      }
    },
    resetSystem: async () => {
      if (!activeProgrammeId) return;
      const progName = activeProgramme?.name || state?.settings.heading || activeProgrammeId;
      const typed = prompt(
        `PROGRAMME-SCOPED RESET\n\nThis will delete records ONLY inside "${progName}" (a recoverable Trash archive will be created first).\n\nOther programmes and global accounts are untouched.\n\nType "${progName}" to confirm:`
      );
      if (!typed) return;
      const res = await resetProgrammeData(activeProgrammeId, typed);
      if (!res.ok) {
        alert(res.error || 'Reset cancelled.');
      } else {
        alert(`Programme "${progName}" has been reset. A Trash backup snapshot (${res.backupId}) was saved for recovery.`);
      }
    },
    resetPoints: async () => {
      if (!state) return;
      await writeDoc('results', []);
      if (activeProgrammeId) {
        logAuditEvent({
          programmeId: activeProgrammeId,
          programmeName: activeProgramme?.name,
          action: 'RESULTS_RESET',
          affectedRecord: 'results',
        });
      }
    },

    activeEditionId,
    activeEdition,
    editions,
    switchEdition,
    createEdition,
    updateEdition,
    deleteEdition,
  };

  return <FirebaseContext.Provider value={contextValue}>{children}</FirebaseContext.Provider>;
};

export const useFirebase = () => useContext(FirebaseContext);
