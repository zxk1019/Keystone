import { habitMarkId, sortHabitMarks, sortHabits } from './habits'
import { sortHolidays } from './holidays'
import { isValidTime, sortSubjects, timeToMinutes } from './schedule'
import {
  AGENDA_ITEM_TYPES,
  DATA_VERSION,
  DEFAULT_NOTIFICATIONS,
  DEFAULT_EYE_BREAK,
  DEFAULT_SETTINGS,
  DEFAULT_SPOTIFY,
  DEFAULT_STUDY,
  DEFAULT_SYNC,
  EYE_BREAK_LIMITS,
  EXAM_REMINDER_DAYS,
  HABIT_MARK_STATUSES,
  LANGUAGES,
  OVERDUE_REPEAT_HOURS,
  PRIORITIES,
  STUDY_LIMITS,
  STUDY_MODES,
  SUBJECT_COLORS,
  THEMES,
  type AgendaItem,
  type AppData,
  type EyeBreakSettings,
  type Habit,
  type HabitMark,
  type Holiday,
  type NotificationSettings,
  type ScheduleSlot,
  type Settings,
  type SpotifySettings,
  type StudySettings,
  type RecordChange,
  type Subject,
  type SyncMeta,
  type SyncSettings
} from './types'

export const MAX_NAME_LENGTH = 40
export const MAX_ROOM_LENGTH = 20
export const MAX_TITLE_LENGTH = 120
export const MAX_TOPICS_LENGTH = 500
export const MAX_NOTES_LENGTH = 2000

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** A trimmed, non-empty string no longer than `max`, or undefined. */
function cleanText(value: unknown, max: number): string | undefined {
  if (typeof value !== 'string') return undefined
  const text = value.trim()
  return text.length > 0 && text.length <= max ? text : undefined
}

function isId(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0
}

/** Keeps only valid values; anything missing or wrong falls back to `fallback`. */
export function sanitizeSettings(value: unknown, fallback: Settings = DEFAULT_SETTINGS): Settings {
  const input = isRecord(value) ? value : {}
  const theme = THEMES.find((option) => option === input.theme) ?? fallback.theme
  const language = LANGUAGES.find(({ code }) => code === input.language)?.code ?? fallback.language
  return {
    theme,
    language,
    notifications: sanitizeNotifications(input.notifications, fallback.notifications),
    study: sanitizeStudy(input.study, fallback.study),
    studyMode: STUDY_MODES.find((mode) => mode === input.studyMode) ?? fallback.studyMode,
    eyeBreak: sanitizeEyeBreak(input.eyeBreak, fallback.eyeBreak),
    spotify: sanitizeSpotify(input.spotify, fallback.spotify),
    sync: sanitizeSync(input.sync, fallback.sync),
    startWithWindows:
      typeof input.startWithWindows === 'boolean'
        ? input.startWithWindows
        : fallback.startWithWindows
  }
}

/** A whole number within the limits, or undefined. */
function wholeNumber(value: unknown, limits: { min: number; max: number }): number | undefined {
  return typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= limits.min &&
    value <= limits.max
    ? value
    : undefined
}

/** Spotify client IDs are 32 hexadecimal characters */
export const SPOTIFY_CLIENT_ID_PATTERN = /^[0-9a-f]{32}$/i
const SPOTIFY_PLAYLIST_PATTERN = /^spotify:playlist:[A-Za-z0-9]+$/

function sanitizeSpotify(
  value: unknown,
  fallback: SpotifySettings = DEFAULT_SPOTIFY
): SpotifySettings {
  const input = isRecord(value) ? value : {}
  const clientId = typeof input.clientId === 'string' ? input.clientId.trim() : null
  const playlistUri = typeof input.studyPlaylistUri === 'string' ? input.studyPlaylistUri : null
  const validPlaylist =
    playlistUri !== null && (playlistUri === '' || SPOTIFY_PLAYLIST_PATTERN.test(playlistUri))
  return {
    clientId:
      clientId !== null && (clientId === '' || SPOTIFY_CLIENT_ID_PATTERN.test(clientId))
        ? clientId
        : fallback.clientId,
    studyPlaylistUri: validPlaylist ? playlistUri : fallback.studyPlaylistUri,
    studyPlaylistName: validPlaylist
      ? playlistUri === ''
        ? ''
        : (cleanText(input.studyPlaylistName, 200) ?? '')
      : fallback.studyPlaylistName,
    pauseOnBreak:
      typeof input.pauseOnBreak === 'boolean' ? input.pauseOnBreak : fallback.pauseOnBreak,
    playOnStudyStart:
      typeof input.playOnStudyStart === 'boolean'
        ? input.playOnStudyStart
        : fallback.playOnStudyStart
  }
}

/** Google API keys: "AIza" and 35 more characters */
export const FIREBASE_API_KEY_PATTERN = /^AIza[0-9A-Za-z_-]{35}$/
/** Firebase project IDs: 6 to 30 lowercase letters, digits and hyphens, starting with a letter */
export const FIREBASE_PROJECT_ID_PATTERN = /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/

function sanitizeSync(value: unknown, fallback: SyncSettings = DEFAULT_SYNC): SyncSettings {
  const input = isRecord(value) ? value : {}
  const text = (key: keyof SyncSettings, pattern: RegExp): string => {
    const raw = input[key]
    const candidate = typeof raw === 'string' ? raw.trim() : null
    return candidate !== null && (candidate === '' || pattern.test(candidate))
      ? candidate
      : fallback[key]
  }
  return {
    apiKey: text('apiKey', FIREBASE_API_KEY_PATTERN),
    projectId: text('projectId', FIREBASE_PROJECT_ID_PATTERN)
  }
}

function sanitizeEyeBreak(
  value: unknown,
  fallback: EyeBreakSettings = DEFAULT_EYE_BREAK
): EyeBreakSettings {
  const input = isRecord(value) ? value : {}
  const number = (key: keyof typeof EYE_BREAK_LIMITS): number =>
    wholeNumber(input[key], EYE_BREAK_LIMITS[key]) ?? fallback[key]
  const flag = (key: 'enabled' | 'studyRestScreen'): boolean =>
    typeof input[key] === 'boolean' ? input[key] : fallback[key]
  return {
    enabled: flag('enabled'),
    intervalMinutes: number('intervalMinutes'),
    durationSeconds: number('durationSeconds'),
    idleResetMinutes: number('idleResetMinutes'),
    // Data from before 1.6.0 does not have it: the default (on)
    studyRestScreen: flag('studyRestScreen')
  }
}

/** Whole minutes within the limits, or the current value. */
function sanitizeStudy(value: unknown, fallback: StudySettings = DEFAULT_STUDY): StudySettings {
  const input = isRecord(value) ? value : {}
  const minutes = (key: keyof StudySettings): number => {
    const candidate = input[key]
    const { min, max } = STUDY_LIMITS[key]
    return typeof candidate === 'number' &&
      Number.isInteger(candidate) &&
      candidate >= min &&
      candidate <= max
      ? candidate
      : fallback[key]
  }
  return { focusMinutes: minutes('focusMinutes'), breakMinutes: minutes('breakMinutes') }
}

/** Same idea as sanitizeSettings, for the notification options. */
function sanitizeNotifications(
  value: unknown,
  fallback: NotificationSettings = DEFAULT_NOTIFICATIONS
): NotificationSettings {
  const input = isRecord(value) ? value : {}
  const time = (key: 'summaryTime' | 'quietStart' | 'quietEnd'): string => {
    const candidate = input[key]
    return isValidTime(candidate) ? candidate : fallback[key]
  }
  const examDays = Array.isArray(input.examDaysBefore)
    ? EXAM_REMINDER_DAYS.filter((day) => (input.examDaysBefore as unknown[]).includes(day))
    : fallback.examDaysBefore
  return {
    enabled: typeof input.enabled === 'boolean' ? input.enabled : fallback.enabled,
    summaryTime: time('summaryTime'),
    overdueRepeatHours:
      OVERDUE_REPEAT_HOURS.find((hours) => hours === input.overdueRepeatHours) ??
      fallback.overdueRepeatHours,
    examDaysBefore: examDays,
    quietStart: time('quietStart'),
    quietEnd: time('quietEnd')
  }
}

export function parseSubject(value: unknown): Subject | null {
  if (!isRecord(value) || !isId(value.id)) return null
  const name = cleanText(value.name, MAX_NAME_LENGTH)
  const color = SUBJECT_COLORS.find((option) => option === value.color)
  if (!name || !color) return null
  return { id: value.id, name, color }
}

/**
 * A class needs an existing subject; a break needs a label. `subjectIds` are the subjects
 * that exist right now, so a class never points to a deleted subject.
 */
export function parseScheduleSlot(value: unknown, subjectIds: Set<string>): ScheduleSlot | null {
  if (!isRecord(value) || !isId(value.id)) return null
  const { weekday, start, end } = value
  if (typeof weekday !== 'number' || !Number.isInteger(weekday) || weekday < 1 || weekday > 7) {
    return null
  }
  if (!isValidTime(start) || !isValidTime(end) || timeToMinutes(start) >= timeToMinutes(end)) {
    return null
  }

  const slot: ScheduleSlot = { id: value.id, weekday, start, end }
  if (isId(value.subjectId)) {
    if (!subjectIds.has(value.subjectId)) return null
    slot.subjectId = value.subjectId
    const room = cleanText(value.room, MAX_ROOM_LENGTH)
    if (room) slot.room = room
  } else {
    const label = cleanText(value.label, MAX_NAME_LENGTH)
    if (!label) return null
    slot.label = label
  }
  return slot
}

export function parseAgendaItem(value: unknown, subjectIds: Set<string>): AgendaItem | null {
  if (!isRecord(value) || !isId(value.id)) return null
  const type = AGENDA_ITEM_TYPES.find((option) => option === value.type)
  const title = cleanText(value.title, MAX_TITLE_LENGTH)
  const priority = PRIORITIES.find((option) => option === value.priority) ?? 'medium'
  if (!type || !title || typeof value.date !== 'string' || !DATE_PATTERN.test(value.date)) {
    return null
  }

  const item: AgendaItem = {
    id: value.id,
    type,
    title,
    date: value.date,
    priority,
    done: value.done === true
  }
  if (isId(value.subjectId) && subjectIds.has(value.subjectId)) item.subjectId = value.subjectId
  if (isValidTime(value.time)) item.time = value.time
  // Only events have an end, and it must come after the start
  if (
    type === 'event' &&
    item.time &&
    isValidTime(value.endTime) &&
    timeToMinutes(value.endTime) > timeToMinutes(item.time)
  ) {
    item.endTime = value.endTime
  }
  if (item.done && typeof value.completedAt === 'string') item.completedAt = value.completedAt
  const topics = cleanText(value.topics, MAX_TOPICS_LENGTH)
  if (type === 'exam' && topics) item.topics = topics
  const notes = cleanText(value.notes, MAX_NOTES_LENGTH)
  if (notes) item.notes = notes
  return item
}

export function parseHoliday(value: unknown): Holiday | null {
  if (!isRecord(value) || !isId(value.id)) return null
  const name = cleanText(value.name, MAX_NAME_LENGTH)
  const { start, end } = value
  if (!name || typeof start !== 'string' || typeof end !== 'string') return null
  if (!DATE_PATTERN.test(start) || !DATE_PATTERN.test(end) || end < start) return null
  return { id: value.id, name, start, end }
}

export function parseHabit(value: unknown): Habit | null {
  if (!isRecord(value) || !isId(value.id)) return null
  const name = cleanText(value.name, MAX_NAME_LENGTH)
  const color = SUBJECT_COLORS.find((option) => option === value.color)
  const weekdays = Array.isArray(value.weekdays)
    ? [1, 2, 3, 4, 5, 6, 7].filter((day) => (value.weekdays as unknown[]).includes(day))
    : []
  const { createdOn } = value
  if (!name || !color || weekdays.length === 0) return null
  if (typeof createdOn !== 'string' || !DATE_PATTERN.test(createdOn)) return null
  return { id: value.id, name, color, weekdays, createdOn }
}

/** A mark needs an existing habit; `habitIds` are the habits that exist right now. */
export function parseHabitMark(value: unknown, habitIds: Set<string>): HabitMark | null {
  if (!isRecord(value) || !isId(value.habitId) || !habitIds.has(value.habitId)) return null
  const { date } = value
  const status = HABIT_MARK_STATUSES.find((option) => option === value.status)
  if (typeof date !== 'string' || !DATE_PATTERN.test(date) || !status) return null
  const id = habitMarkId(value.habitId, date)
  // The id says which day it is: a mark with another id is not one this app wrote
  if (value.id !== id) return null
  return { id, habitId: value.habitId, date, status }
}

/** Keeps the valid entries of a list and drops the rest. */
function parseList<T>(values: unknown[], parse: (value: unknown) => T | null): T[] {
  return values.map(parse).filter((value): value is T => value !== null)
}

/** "items/<id>", "settings/shared"... (see shared/sync.ts) */
const SYNC_KEY_PATTERN = /^(subjects|schedule|items|habits|habitMarks|settings)\/.+$/

/** Sync bookkeeping read from the data file; anything that does not fit is dropped. */
export function parseSyncMeta(value: unknown): SyncMeta {
  const input = isRecord(value) ? value : {}
  const changes: Record<string, RecordChange> = {}
  for (const [key, change] of Object.entries(isRecord(input.changes) ? input.changes : {})) {
    if (!SYNC_KEY_PATTERN.test(key) || !isRecord(change)) continue
    if (typeof change.at !== 'number' || !Number.isFinite(change.at)) continue
    changes[key] = change.deleted === true ? { at: change.at, deleted: true } : { at: change.at }
  }
  const pending = Array.isArray(input.pending)
    ? input.pending.filter(
        (key): key is string => typeof key === 'string' && Object.hasOwn(changes, key)
      )
    : []
  const meta: SyncMeta = { changes, pending: [...new Set(pending)] }
  const account = input.account
  if (isRecord(account) && isId(account.uid) && typeof account.cursor === 'string') {
    meta.account = { uid: account.uid, cursor: account.cursor }
  }
  return meta
}

/**
 * Returns the data if it looks like a data file of the app, or null if it does not.
 * Invalid entries inside the lists are dropped instead of rejecting the whole file.
 * Version 1 files (from before sync) come back with no sync bookkeeping, and files from before
 * habits (1 and 2) or holidays (1 to 3) with none: whoever loads them decides what else to do
 * (see DataStore).
 */
export function parseAppData(value: unknown): AppData | null {
  if (!isRecord(value) || ![1, 2, 3, DATA_VERSION].includes(value.version as number)) return null
  const { subjects, schedule, items } = value
  if (!Array.isArray(subjects) || !Array.isArray(schedule) || !Array.isArray(items)) return null

  const validSubjects = sortSubjects(parseList(subjects, parseSubject))
  const subjectIds = new Set(validSubjects.map((subject) => subject.id))
  const habits = sortHabits(Array.isArray(value.habits) ? parseList(value.habits, parseHabit) : [])
  const habitIds = new Set(habits.map((habit) => habit.id))
  const marks = Array.isArray(value.habitMarks) ? value.habitMarks : []
  return {
    version: DATA_VERSION,
    settings: sanitizeSettings(value.settings),
    subjects: validSubjects,
    schedule: parseList(schedule, (slot) => parseScheduleSlot(slot, subjectIds)),
    items: parseList(items, (item) => parseAgendaItem(item, subjectIds)),
    holidays: sortHolidays(
      Array.isArray(value.holidays) ? parseList(value.holidays, parseHoliday) : []
    ),
    habits,
    habitMarks: sortHabitMarks(parseList(marks, (mark) => parseHabitMark(mark, habitIds))),
    sync: parseSyncMeta(value.version === 1 ? undefined : value.sync)
  }
}
