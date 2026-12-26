// Data model shared by the main process and the renderer (see docs/especificacion.md, section 3)

export type ThemeSetting = 'light' | 'dark' | 'system'
export type Language = 'es' | 'en' | 'zh-CN'

/** Days before an exam that a reminder can be sent */
export const EXAM_REMINDER_DAYS = [14, 7, 5, 3, 2, 1] as const
/** Hours between repeated overdue reminders; 0 means "do not repeat" */
export const OVERDUE_REPEAT_HOURS = [1, 2, 3, 4, 0] as const

export interface NotificationSettings {
  enabled: boolean
  /** "HH:mm": daily summary, and also when exam reminders go out */
  summaryTime: string
  overdueRepeatHours: (typeof OVERDUE_REPEAT_HOURS)[number]
  examDaysBefore: number[]
  /** "HH:mm" to "HH:mm"; may wrap past midnight (22:00 to 08:00) */
  quietStart: string
  quietEnd: string
}

/** The lengths of the "Custom" study timer. */
export interface StudySettings {
  /** Length of a study block */
  focusMinutes: number
  breakMinutes: number
}

export const STUDY_LIMITS = {
  focusMinutes: { min: 1, max: 120 },
  breakMinutes: { min: 1, max: 60 }
} as const

/**
 * The study timer: the 20-20-20 for studying at the computer (20 minutes, then 20 seconds
 * looking far away), 45 + 5 minutes without it, or the user's own lengths.
 */
export const STUDY_MODES = ['computer', 'noComputer', 'custom'] as const
export type StudyMode = (typeof STUDY_MODES)[number]

/** Until the user picks one, each device starts with the mode that suits it. */
export const DEVICE_STUDY_MODE = { desktop: 'computer', phone: 'noComputer' } as const

/** The 20-20-20 rule: every so often, look at something far away for a few seconds. */
export interface EyeBreakSettings {
  enabled: boolean
  /** Minutes of computer use between eye breaks */
  intervalMinutes: number
  durationSeconds: number
  /** Minutes without mouse or keyboard after which the count starts again */
  idleResetMinutes: number
  /**
   * The 20-second rest of the study timer's 20-20-20 mode also covers the monitors with the
   * dark screen. Works even with the automatic eye breaks (`enabled`) turned off.
   */
  studyRestScreen: boolean
}

export const EYE_BREAK_LIMITS = {
  intervalMinutes: { min: 1, max: 120 },
  durationSeconds: { min: 5, max: 120 },
  idleResetMinutes: { min: 1, max: 30 }
} as const

export interface SpotifySettings {
  /** From the Spotify developer dashboard; empty until it is set up */
  clientId: string
  /** "spotify:playlist:..." to play while studying; empty if none chosen */
  studyPlaylistUri: string
  /** Kept so the name shows without asking Spotify */
  studyPlaylistName: string
  pauseOnBreak: boolean
  playOnStudyStart: boolean
}

/** The user's own Firebase project, where the synced data lives. Neither value is secret. */
export interface SyncSettings {
  /** "Web API Key" from the Firebase project settings; empty until it is set up */
  apiKey: string
  projectId: string
}

export interface Settings {
  theme: ThemeSetting
  language: Language
  notifications: NotificationSettings
  study: StudySettings
  /** Chosen on each device; null until then (see DEVICE_STUDY_MODE) */
  studyMode: StudyMode | null
  eyeBreak: EyeBreakSettings
  spotify: SpotifySettings
  sync: SyncSettings
  /** Only has an effect in the installed app */
  startWithWindows: boolean
}

/** Palette for subjects. Each name maps to light and dark styles in the renderer. */
export const SUBJECT_COLORS = [
  'red',
  'orange',
  'amber',
  'lime',
  'emerald',
  'teal',
  'cyan',
  'sky',
  'blue',
  'indigo',
  'violet',
  'pink'
] as const

export type SubjectColor = (typeof SUBJECT_COLORS)[number]

export interface Subject {
  id: string
  name: string
  color: SubjectColor
}

/** A fixed weekly slot: a class (with subjectId) or a break such as recess (with a label instead). */
export interface ScheduleSlot {
  id: string
  subjectId?: string
  label?: string
  /** 1 = Monday ... 7 = Sunday */
  weekday: number
  /** "HH:mm" */
  start: string
  end: string
  room?: string
}

export const AGENDA_ITEM_TYPES = ['homework', 'exam', 'project', 'event'] as const
export type AgendaItemType = (typeof AGENDA_ITEM_TYPES)[number]

export const PRIORITIES = ['high', 'medium', 'low'] as const
export type Priority = (typeof PRIORITIES)[number]

export interface AgendaItem {
  id: string
  type: AgendaItemType
  title: string
  subjectId?: string
  /** "YYYY-MM-DD" */
  date: string
  /** "HH:mm" */
  time?: string
  endTime?: string
  priority: Priority
  done: boolean
  completedAt?: string
  /** Exams only: topics that will be tested */
  topics?: string
  /** Free text: the instructions, links... */
  notes?: string
}

/** Days without classes, both included: a single day off or a whole vacation. */
export interface Holiday {
  id: string
  name: string
  /** "YYYY-MM-DD" */
  start: string
  end: string
}

/** A habit to keep, e.g. "Read 20 minutes", on some days of the week. */
export interface Habit {
  id: string
  name: string
  color: SubjectColor
  /** Days it is due: 1 = Monday ... 7 = Sunday, at least one */
  weekdays: number[]
  /** "YYYY-MM-DD": the streak does not count the days before it (unless they are marked) */
  createdOn: string
}

export const HABIT_MARK_STATUSES = ['done', 'missed'] as const
/** Green tick or red cross */
export type HabitMarkStatus = (typeof HABIT_MARK_STATUSES)[number]

/** How a day of a habit went. Days without a mark have no entry. */
export interface HabitMark {
  /** "<habitId>/<date>": the same day always has the same id, so two devices never make two */
  id: string
  habitId: string
  /** "YYYY-MM-DD" */
  date: string
  status: HabitMarkStatus
}

/** What is being created or edited: new records have no id yet, the main process assigns it. */
export type Draft<T extends { id: string }> = Omit<T, 'id'> & { id?: string }

/** The day a habit starts is set when it is saved, so the screens do not send it. */
export type HabitDraft = Omit<Draft<Habit>, 'createdOn'>

/**
 * 2 added the sync bookkeeping, 3 the habits and 4 the holidays and the notes of the tasks.
 * Files of older versions are converted when they are read.
 */
export const DATA_VERSION = 4

/** Automatic backups each device keeps, one per day of use; the oldest ones are deleted */
export const MAX_DAILY_BACKUPS = 14

/** When a synced record last changed; a deleted record keeps its entry so the deletion syncs too. */
export interface RecordChange {
  /** Milliseconds since 1970: the latest change wins */
  at: number
  deleted?: true
}

/** Sync bookkeeping, kept next to the data so both are saved together. See shared/sync.ts. */
export interface SyncMeta {
  /** By sync key ("items/<id>", "settings/shared"...) */
  changes: Record<string, RecordChange>
  /** Keys changed on this device that the cloud does not have yet */
  pending: string[]
  /** The account this data syncs with, and how far the downloads have got */
  account?: { uid: string; cursor: string }
}

export interface AppData {
  version: typeof DATA_VERSION
  settings: Settings
  subjects: Subject[]
  schedule: ScheduleSlot[]
  items: AgendaItem[]
  holidays: Holiday[]
  habits: Habit[]
  habitMarks: HabitMark[]
  sync: SyncMeta
}

/** The part of the data the Habits screen works with. */
export interface HabitsData {
  habits: Habit[]
  marks: HabitMark[]
}

/** The part of the data the agenda screens work with. */
export type AgendaData = Pick<AppData, 'subjects' | 'schedule' | 'items' | 'holidays'>

export const DEFAULT_NOTIFICATIONS: NotificationSettings = {
  enabled: true,
  summaryTime: '17:00',
  overdueRepeatHours: 2,
  examDaysBefore: [7, 3, 1],
  quietStart: '22:00',
  quietEnd: '08:00'
}

export const DEFAULT_STUDY: StudySettings = { focusMinutes: 45, breakMinutes: 5 }

export const DEFAULT_EYE_BREAK: EyeBreakSettings = {
  enabled: true,
  intervalMinutes: 20,
  durationSeconds: 20,
  idleResetMinutes: 5,
  studyRestScreen: true
}

export const DEFAULT_SPOTIFY: SpotifySettings = {
  clientId: '',
  studyPlaylistUri: '',
  studyPlaylistName: '',
  pauseOnBreak: true,
  playOnStudyStart: true
}

export const DEFAULT_SYNC: SyncSettings = { apiKey: '', projectId: '' }

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  language: 'es',
  notifications: DEFAULT_NOTIFICATIONS,
  study: DEFAULT_STUDY,
  studyMode: null,
  eyeBreak: DEFAULT_EYE_BREAK,
  spotify: DEFAULT_SPOTIFY,
  sync: DEFAULT_SYNC,
  startWithWindows: false
}

export const THEMES: ThemeSetting[] = ['light', 'dark', 'system']

/** Language names are shown in their own language, so they are not translated. */
export const LANGUAGES: { code: Language; name: string }[] = [
  { code: 'es', name: 'Español' },
  { code: 'en', name: 'English' },
  { code: 'zh-CN', name: '简体中文' }
]

export function createDefaultData(): AppData {
  return {
    version: DATA_VERSION,
    settings: { ...DEFAULT_SETTINGS, notifications: { ...DEFAULT_NOTIFICATIONS } },
    subjects: [],
    schedule: [],
    items: [],
    holidays: [],
    habits: [],
    habitMarks: [],
    sync: { changes: {}, pending: [] }
  }
}
