export type ScreenId =
  | 'dashboard'
  | 'kanban'
  | 'agenda'
  | 'pizarron'
  | 'asistente-ia'
  | 'mapas-mentales'
  | 'cowork-equipo'
  | 'archivos'
  | 'profile'
  | 'settings'
  | 'auth';

export type PresenceStatus = 'available' | 'focus' | 'dnd' | 'away' | 'offline';

export interface UserProfile {
  username: string;
  email: string;
  avatarUrl: string;
  avatarLetter: string;
  avatarColor: string;
  bannerUrl?: string;
  bannerGradient?: string;
  presenceStatus?: PresenceStatus;
  statusMessage?: string;
  teamRole: string;
  teamName: string;
  language: 'es' | 'en';
  stats: {
    tasksCompleted: number;
    boardsCreated: number;
    upcomingEvents: number;
    focusHours: string;
  };
}

export interface TaskAttachment {
  id: string;
  name: string;
  size: string;
  type: 'image' | 'pdf' | 'figma' | 'code' | 'doc' | 'archive';
  url?: string;
  previewContent?: string;
  uploadedAt: string;
}

export interface TaskComment {
  id: string;
  authorName: string;
  avatarLetter: string;
  avatarColor: string;
  text: string;
  time: string;
}

export interface Workspace {
  id: string;
  name: string;
  subtitle: string;
  iconLetter: string;
  iconBg: string;
  isCowork: boolean;
  badge?: string;
}

export interface SubtaskItem {
  id: string;
  title: string;
  completed: boolean;
}

export interface TaskActivityItem {
  id: string;
  actor: string;
  text: string;
  time: string;
}

export interface KanbanTask {
  id: string;
  code: string;
  title: string;
  description?: string;
  technicalNotes?: string;
  column: 'todo' | 'in_progress' | 'review' | 'done';
  priority: 'Alta' | 'Media' | 'Urgente' | 'Normal';
  tags: string[];
  subtasks: { completed: number; total: number };
  subtaskItems?: SubtaskItem[];
  dueDate?: string;
  commentsCount?: number;
  comments?: TaskComment[];
  attachmentsCount?: number;
  attachments?: TaskAttachment[];
  activityLog?: TaskActivityItem[];
  assignee: {
    name: string;
    avatarLetter: string;
    avatarColor: string;
  };
  approvalBadge?: string;
  timeEstimate?: string;
}

export type CalendarSource = 'google_calendar' | 'nexus_core' | 'team_session';
export type CalendarSyncState = 'synced' | 'local' | 'pending';

export interface CalendarEvent {
  id: string;
  title: string;
  time: string;
  startTime: string; // e.g., "11:00 AM"
  endTime: string;   // e.g., "12:00 PM"
  day: number;       // 1 - 31
  type: CalendarSource;
  source?: CalendarSource;
  calendarId?: string;
  externalId?: string;
  syncState?: CalendarSyncState;
  start?: string;          // ISO 8601 datetime
  end?: string;            // ISO 8601 datetime
  timeZone?: string;       // e.g., "America/Bogota (GMT-5)"
  conferenceLink?: string; // e.g., "https://meet.google.com/nex-core-sync"
  notes?: string;
  ceremonyType?: 'planning' | 'daily' | 'review' | 'retrospective';
  categoryLabel?: string;
  subtitle?: string;
  completed?: boolean;
  hasMeet?: boolean;
  color?: string;
  attendeesCount?: number;
  location?: string;
}

export interface MindmapNodeItem {
  id: string;
  label: string;
  parentId?: string;
  branch: 'db' | 'frontend' | 'ai' | 'mesh';
  x: number;
  y: number;
  details?: string;
  badge?: string;
}

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: 'owner' | 'editor' | 'viewer' | 'admin';
  avatarLetter: string;
  avatarColor: string;
  statusText: string;
  statusType: 'active' | 'session_leader' | 'recent';
  presenceStatus?: PresenceStatus;
  statusMessage?: string;
  isCurrentUser?: boolean;
}
