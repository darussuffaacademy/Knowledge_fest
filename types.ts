
export enum ItemType {
  SINGLE = 'Single',
  GROUP = 'Group',
}

export enum PerformanceType {
  ON_STAGE = 'On Stage',
  OFF_STAGE = 'Off Stage',
}

export enum ResultStatus {
  NOT_UPLOADED = 'Not Uploaded',
  UPLOADED = 'Uploaded',
  UPDATED = 'Updated',
  DECLARED = 'Declared',
}

export enum UserRole {
    ADMIN = 'Admin',
    MANAGER = 'Manager',
    TEAM_LEADER = 'Team Leader',
    THIRD_PARTY = 'Third Party',
    JUDGE = 'Judge',
}

export type UserAccountStatus = 'active' | 'inactive';

export type ManagerPermissionAction =
  | 'view'
  | 'create'
  | 'edit'
  | 'delete'
  | 'export'
  | 'declare'
  | 'unlock'
  | 'manage';

export interface ManagerActionPermissions {
  visibleTabs: string[];
  allowSettingsAccess: boolean;
  allowedSettingsSubViews?: string[];
  actions: Record<ManagerPermissionAction, boolean>;
  templateId?: string;
}

export interface RoleTemplate {
  id: string;
  name: string;
  description: string;
  permissions: ManagerActionPermissions;
  createdAt: string;
  updatedAt: string;
}

export interface UserProfileMeta {
  fullName?: string;
  phone?: string;
  department?: string;
  notes?: string;
}

export interface User {
    id: string; 
    username: string;
    role: UserRole;
    email?: string;
    status?: UserAccountStatus;
    programmeId?: string;
    assignedProgrammeIds?: string[];
    defaultProgrammeId?: string;
    actionPermissions?: ManagerActionPermissions;
    profile?: UserProfileMeta;
    createdAt?: string;
    lastLoginAt?: string;
    lastActivityAt?: string;
    accessResetAt?: string;
    teamId?: string; 
    judgeId?: string; 
}

export type ProgrammeStatus = 'Draft' | 'Active' | 'Paused' | 'Completed' | 'Archived';

export type ContinuityStatus =
  | 'Healthy'
  | 'Attention Needed'
  | 'Paused'
  | 'Handover Pending'
  | 'Archived';

export interface ContinuityNote {
  id: string;
  authorId: string;
  authorName: string;
  content: string;
  category?: 'status' | 'handover' | 'interruption' | 'future';
  createdAt: string;
}

export interface ProgrammeActivityItem {
  id: string;
  actor: string;
  actorRole: string;
  action: string;
  summary: string;
  timestamp: string;
}

export interface Programme {
  id: string;
  name: string;
  editionNumber: number;
  editionYear: string;
  description?: string;
  status: ProgrammeStatus;
  continuityStatus?: ContinuityStatus;
  assignedManagerIds: string[];
  assignedManagerEmails: string[];
  primaryManagerId?: string;
  createdAt: string;
  updatedAt: string;
  lastActivityAt?: string;
  lastSavedAt?: string;
  lastActivitySummary?: string;
  continuityNotes?: ContinuityNote[];
  activityHistory?: ProgrammeActivityItem[];
}

export interface ProgrammeBackup {
  id: string;
  programmeId: string;
  programmeName: string;
  label: string;
  type: 'manual' | 'pre_restore' | 'pre_reset' | 'auto';
  createdBy: string;
  createdAt: string;
  sizeBytes?: number;
  summary?: {
    participants: number;
    teams: number;
    items: number;
    results: number;
  };
  snapshot: Partial<AppState>;
}

export interface OwnershipRecord {
  id: string;
  fromProgrammeId?: string;
  toProgrammeId: string;
  fromManagerId?: string;
  toManagerId?: string;
  transferredBy: string;
  reason?: string;
  timestamp: string;
}

export interface AuditLogEntry {
  id: string;
  actor: string;
  actorId?: string;
  actorRole: string;
  programmeId: string;
  programmeName?: string;
  action: string;
  affectedRecord: string;
  timestamp: string;
  metadata?: Record<string, any>;
}

export interface Judge {
  id: string;
  name: string;
  place?: string;
  profession?: string;
  programmeId?: string;
}

export interface FontConfig {
    url: string; 
    name: string; 
    family: string; 
}

export interface GeneralFontConfig extends FontConfig {
    id: string;
}

export interface CanvasElement {
    id: string;
    type: 'text' | 'image' | 'shape';
    content: string; 
    x: number; 
    y: number; 
    width?: number; 
    height?: number; 
    fontSize?: number; 
    color?: string;
    fontWeight?: string; 
    fontStyle?: string; 
    textDecoration?: 'none' | 'underline' | 'line-through'; 
    textTransform?: 'none' | 'uppercase' | 'lowercase'; 
    textAlign?: 'left' | 'center' | 'right';
    fontFamily?: string; 
    backgroundColor?: string; 
    backgroundPadding?: number; 
    textStroke?: { color: string; width: number }; 
    textShadow?: { color: string; blur: number; offsetX: number; offsetY: number }; 
    lineHeight?: number; 
    letterSpacing?: number; 

    borderRadius?: number; 
    borderColor?: string; 
    borderWidth?: number; 

    shapeType?: 'rectangle' | 'circle'; 

    zIndex: number;
    locked?: boolean;
    opacity?: number; 
    rotation?: number; 
}

export interface Template {
    id: string;
    name: string;
    bg: string;
    bgImage?: string; 
    text: string;
    accent: string;
    border: string;
    description: string;
    isCustom?: boolean;
    elements?: CanvasElement[]; 
    canvasConfig?: { 
        width: number; 
        height: number;
        orientation: 'portrait' | 'landscape';
    };
}

export interface ProjectorSettings {
    showResults: boolean;
    showLeaderboard: boolean;
    showStats: boolean;
    showUpcoming: boolean;
    resultsLimit: number;
    pointsLimit: number; 
    rotationSpeed: number; 
}

export interface HomePageSettings {
    badgeText?: string;
    editionText?: string;
    heroTitle?: string;
    heroQuote?: string;
    heroDescription?: string;
    portalTitle?: string;
    portalSubtitle?: string;
    showStats?: boolean;
    showLiveDashboardBtn?: boolean;
    showLiveProjectorBtn?: boolean;
    showCreativeStudioBtn?: boolean;
    customHeroBannerUrl?: string;
}

export interface Settings {
  organizingTeam: string;
  heading: string;
  description: string;
  eventDates?: string[]; 
  homePage?: HomePageSettings;
  maxItemsPerParticipant: {
    onStage: number;
    offStage: number;
  };
  maxTotalItemsPerParticipant?: number | null; 
  defaultParticipantsPerItem: number;
  generalInstructions: string;
  rankingStrategy?: string; 
  autoCodeAssignment?: boolean;
  enableFloatingNav?: boolean; 
  mobileSidebarMode?: 'floating' | 'sticky'; 
  adminAccessCode?: string;
  adminCodeProtectedEdits?: {
      festivalEditions?: boolean;
      institutionCore?: boolean;
      eventBranding?: boolean;
      homePage?: boolean;
      operators?: boolean;
  };
  
  eventDays?: string[];
  stages?: string[];
  timeSlots?: string[];
  scheduleDisplayPriority?: 'TIME_FIRST' | 'DATE_FIRST';

  projector?: ProjectorSettings;

  defaultPoints: {
    single: {
      first: number;
      second: number;
      third: number;
    };
    group: {
      first: number;
      second: number;
      third: number;
    };
  };
  standingRewards?: {
    single: {
      first: number;
      second: number;
      third: number;
    };
    group: {
      first: number;
      second: number;
      third: number;
    };
  };
  reportSettings: {
    heading: string;
    description: string;
    header: string;
    footer: string;
    defaultShowHeader?: boolean;
    defaultShowFooter?: boolean;
  };
  institutionDetails?: {
      name: string;
      address: string;
      email: string;
      contactNumber: string;
      description?: string;
      logoUrl?: string; 
  };
  branding?: {
      eventName?: string;
      description?: string;
      typographyUrl?: string; 
      typographyUrlLight?: string; 
      typographyUrlDark?: string; 
      teamLogoUrl?: string; 
  };
}

export interface Category {
  id: string;
  name: string;
  maxOnStage?: number;
  maxOffStage?: number;
  maxCombined?: number; 
  isGeneralCategory?: boolean;
  programmeId?: string;
}

export interface Team {
  id: string;
  name: string;
  programmeId?: string;
}

export interface Item {
  id: string;
  name: string;
  code?: string; 
  description: string;
  categoryId: string;
  type: ItemType;
  performanceType: PerformanceType;
  points: {
    first: number;
    second: number;
    third: number;
  };
  gradePointsOverride?: { [gradeId: string]: number }; 
  maxParticipants: number;
  maxGroupsPerTeam?: number; 
  medium: string;
  duration: number; 
  programmeId?: string;
}

export interface Grade {
  id: string;
  name: string;
  lowerLimit: number;
  upperLimit: number;
  points: number;
}

export interface GradePointConfig {
  single: Grade[];
  group: Grade[];
}

export interface CodeLetter {
  id: string;
  code: string;
  type?: 'General' | 'On-Stage' | 'Off-Stage';
  programmeId?: string;
}

export interface Participant {
  id: string;
  chestNumber: string;
  name: string;
  place?: string; 
  teamId: string;
  categoryId: string;
  itemIds: string[];
  groupLeaderItemIds?: string[]; 
  itemGroups?: { [itemId: string]: number }; 
  groupChestNumbers?: { [itemId: string]: string }; 
  role?: 'leader' | 'assistant';
  programmeId?: string;
  managerId?: string;
  ownershipHistory?: OwnershipRecord[];
}

export interface ScheduledEvent {
  id: string;
  itemId: string;
  categoryId: string;
  date: string;
  time: string;
  stage: string;
  programmeId?: string;
}

export interface JudgeAssignment {
  id: string; 
  itemId: string;
  categoryId: string;
  judgeIds: string[];
  programmeId?: string;
}

export interface TabulationEntry {
  id: string; 
  itemId: string;
  categoryId: string;
  participantId: string;
  codeLetter: string;
  customChestNumber?: string; 
  marks: { [judgeId: string]: number | null };
  finalMark: number | null;
  position: number | null;
  gradeId: string | null;
  programmeId?: string;
}

export interface Result {
    itemId: string;
    categoryId: string;
    status: ResultStatus;
    programmeId?: string;
    winners: {
        participantId: string;
        position: number;
        mark: number | null;
        gradeId: string | null;
    }[];
}

export interface Edition {
  id: string;
  editionNumber: number;
  name: string;
  year: string | number;
  createdAt?: string;
  isArchived?: boolean;
}

export interface AppState {
  programmeId?: string;
  settings: Settings;
  instructions: { [page: string]: string };
  lotPool: string[];
  // High-volume assets moved to top level for split-document storage
  customFonts: {
      malayalam?: FontConfig;
      arabic?: FontConfig;
      english?: FontConfig;
      englishPrimary?: FontConfig;
      englishSecondary?: FontConfig;
  };
  generalCustomFonts: GeneralFontConfig[];
  customBackgrounds: string[];
  customTemplates: Template[];
  customFooters: string[];
  
  categories: Category[];
  teams: Team[];
  items: Item[];
  gradePoints: GradePointConfig;
  codeLetters: CodeLetter[];
  participants: Participant[];
  schedule: ScheduledEvent[];
  judgeAssignments: JudgeAssignment[];
  tabulation: TabulationEntry[];
  results: Result[];
  judges: Judge[];
  users: User[];
  permissions: { [key in UserRole]: string[] };
}
