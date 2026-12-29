import { App } from '@capacitor/app'
import { AppLauncher } from '@capacitor/app-launcher'
import { SystemBars, SystemBarsStyle } from '@capacitor/core'
import { Preferences } from '@capacitor/preferences'
import type { ImportResult, NavigationTarget } from '@shared/api'
import type { EyeBreakStatus } from '@shared/eyeBreak'
import { FIREBASE_URLS, emulatorUrls } from '@shared/firebase'
import type { SpotifyResult } from '@shared/spotify'
import { studyPlan, type PhaseEvent, type TimerState } from '@shared/studyTimer'
import type { SyncStatus } from '@shared/sync'
import { DEVICE_STUDY_MODE, type AppData, type Settings, type ThemeSetting } from '@shared/types'
import {
  LATEST_RELEASE_API,
  UPDATE_CHECK_INTERVAL_MS,
  isNewerVersion,
  parseLatestRelease,
  type UpdateStatus
} from '@shared/updates'
import {
  HolidaysRepo,
  ItemsRepo,
  ScheduleRepo,
  SubjectsRepo,
  agendaOf
} from '@core/data/agendaRepos'
import { AutoBackup } from '@core/data/autoBackup'
import { DataStore } from '@core/data/dataStore'
import { HabitsRepo, habitsOf } from '@core/data/habitsRepo'
import { SettingsRepo } from '@core/data/settingsRepo'
import { createTranslator, type Translate } from '@core/i18n'
import { StudyTimer } from '@core/studyTimer'
import { SyncService, parseSavedSession } from '@core/sync/service'
import type { Platform } from '..'
import { pickBackup, shareBackup } from './backup'
import { appBackupFolder, appFile } from './files'
import { MobileNotifier } from './notifications'

/*
 * The phone app (Capacitor). There is no main process: the core services (data, sync, timer)
 * run here, inside the app, and the reminders are handed to Android in advance.
 */

const SYNC_SESSION_KEY = 'sync-session'

/** A small event channel: what the PC sends from the main process with IPC. */
function channel<T>(): {
  emit: (value: T) => void
  listen: (listener: (value: T) => void) => () => void
} {
  const listeners = new Set<(value: T) => void>()
  return {
    emit: (value) => listeners.forEach((listener) => listener(value)),
    listen: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    }
  }
}

const settingsChanged = channel<Settings>()
const dataChanged = channel<void>()
const navigate = channel<void>()
const studyState = channel<TimerState>()
const studyPhase = channel<PhaseEvent>()
const syncStatus = channel<SyncStatus>()
const updateStatus = channel<UpdateStatus>()
const backButton = new Set<() => boolean>()

let pendingTarget: NavigationTarget | null = null
let appInFront = true

interface Services {
  store: DataStore
  settings: SettingsRepo
  subjects: SubjectsRepo
  schedule: ScheduleRepo
  items: ItemsRepo
  holidays: HolidaysRepo
  habits: HabitsRepo
  backups: AutoBackup
  studyTimer: StudyTimer
  sync: SyncService
  notifier: MobileNotifier
  translate: () => Translate
  /** The settings changed: here, from an imported backup or from another device */
  settingsUpdated: (settings: Settings) => void
}

const SYSTEM_BAR_STYLES: Record<ThemeSetting, SystemBarsStyle> = {
  light: SystemBarsStyle.Light,
  dark: SystemBarsStyle.Dark,
  system: SystemBarsStyle.Default
}

/** Light or dark icons in the status bar, to match the theme. */
function applySystemBars(theme: ThemeSetting): void {
  SystemBars.setStyle({ style: SYSTEM_BAR_STYLES[theme] }).catch(() => {
    // Not available outside Android (e.g. the phone version in a computer browser)
  })
}

function openTarget(target: NavigationTarget): void {
  pendingTarget = target
  navigate.emit()
}

/*
 * New versions: the phone cannot install them itself, so it asks GitHub for the latest release
 * and, if it is newer, the app offers to download its APK. Never in the browser (dev:mobile) or
 * in the test builds, unless they point VITE_UPDATES_API at a local server.
 */
const testBuild = import.meta.env.DEV || Boolean(import.meta.env.VITE_FIREBASE_EMULATOR)
const updatesApi = import.meta.env.VITE_UPDATES_API || (testBuild ? null : LATEST_RELEASE_API)
let update: UpdateStatus = updatesApi ? { state: 'idle' } : { state: 'disabled' }
let lastUpdateCheck = 0
const UPDATE_CHECK_TIMEOUT_MS = 20_000

function setUpdate(status: UpdateStatus): void {
  update = status
  updateStatus.emit(status)
}

async function checkForUpdates(): Promise<UpdateStatus> {
  if (!updatesApi || update.state === 'checking') return update
  lastUpdateCheck = Date.now()
  setUpdate({ state: 'checking' })
  try {
    const response = await fetch(updatesApi, {
      headers: { Accept: 'application/vnd.github+json' },
      // A network that never answers would leave the check (and its button) waiting forever
      signal: AbortSignal.timeout(UPDATE_CHECK_TIMEOUT_MS)
    })
    // 404: nothing has been published yet
    if (!response.ok && response.status !== 404) throw new Error(`HTTP ${response.status}`)
    const release = response.ok ? parseLatestRelease(await response.json()) : null
    setUpdate(
      release && isNewerVersion(release.version, __APP_VERSION__)
        ? { state: 'available', version: release.version, url: release.downloadUrl }
        : { state: 'upToDate', checkedAt: Date.now() }
    )
  } catch {
    setUpdate({ state: 'error', checkedAt: Date.now() })
  }
  return update
}

async function start(): Promise<Services> {
  const store = await DataStore.open(appFile('mi-estudio-data.json'))
  const backups = new AutoBackup(store, appBackupFolder('copias'))
  const settings = new SettingsRepo(store)
  const items = new ItemsRepo(store)
  const translate = (): Translate => createTranslator(settings.get().language)

  const studyTimer: StudyTimer = new StudyTimer({
    plan: () => studyPlan(settings.get(), DEVICE_STUDY_MODE.phone),
    onChange: (state) => {
      studyState.emit(state)
      // Reminders wait while studying, so they move with the timer
      notifier.planSoon()
    },
    onPhaseEvent: (event) => studyPhase.emit(event)
  })

  const notifier: MobileNotifier = new MobileNotifier({
    store,
    settings: () => settings.get(),
    studyTimer: () => studyTimer.get(),
    translate,
    onDone: (itemId) => {
      items.setDone(itemId, true)
      dataChanged.emit()
    },
    onOpen: openTarget
  })

  let language = settings.get().language
  const settingsUpdated = (current: Settings): void => {
    settingsChanged.emit(current)
    studyTimer.planChanged()
    sync.configChanged()
    applySystemBars(current.theme)
    if (current.language !== language) {
      language = current.language
      void notifier.languageChanged()
    }
  }

  // Development builds can use the Firebase emulator on the computer (10.0.2.2 from the
  // Android emulator); the builds for the user never set this
  const emulatorHost = import.meta.env.VITE_FIREBASE_EMULATOR
  const savedSession = await Preferences.get({ key: SYNC_SESSION_KEY })
  const sync: SyncService = new SyncService({
    store,
    config: () => settings.get().sync,
    savedSession: parseSavedSession(savedSession.value ? JSON.parse(savedSession.value) : null),
    // Stored in the app's private storage, like the Firebase SDK does on Android
    sessions: {
      save: (session) =>
        void Preferences.set({ key: SYNC_SESSION_KEY, value: JSON.stringify(session) }),
      clear: () => void Preferences.remove({ key: SYNC_SESSION_KEY })
    },
    urls: emulatorHost ? emulatorUrls(emulatorHost) : FIREBASE_URLS,
    onStatus: syncStatus.emit,
    onRemoteChange: (change) => {
      if (change.settings) settingsUpdated(settings.get())
      if (change.agenda) dataChanged.emit()
      notifier.planSoon()
    }
  })

  // Any change of the agenda or of the shared settings moves the reminders
  store.onLocalChange(() => notifier.planSoon())

  await App.addListener('appStateChange', ({ isActive }) => {
    appInFront = isActive
    // The end of the study block comes as a notification while the app is not in front
    void notifier.studyInBackground(isActive ? null : studyTimer.get())
    if (!isActive) return
    void backups.run()
    if (Date.now() - lastUpdateCheck > UPDATE_CHECK_INTERVAL_MS) void checkForUpdates()
    studyTimer.catchUp()
    sync.windowFocused()
    notifier.planSoon()
  })
  await App.addListener('backButton', () => {
    const handled = [...backButton].some((callback) => callback())
    if (!handled) void App.minimizeApp()
  })

  applySystemBars(settings.get().theme)
  // Capacitor keeps the icons of the old theme when the phone turns dark with the app open
  window
    .matchMedia('(prefers-color-scheme: dark)')
    .addEventListener('change', () => applySystemBars(settings.get().theme))
  // Not awaited: the screens can open while Android asks for the notification permission
  void notifier.start()
  sync.start()
  void checkForUpdates()
  void backups.run()

  return {
    store,
    settings,
    subjects: new SubjectsRepo(store),
    schedule: new ScheduleRepo(store),
    items,
    holidays: new HolidaysRepo(store),
    habits: new HabitsRepo(store),
    backups,
    studyTimer,
    sync,
    notifier,
    translate,
    settingsUpdated
  }
}

const services = start()

/** Runs `run` once the services are ready (the data file is read when the app starts). */
async function withServices<T>(run: (services: Services) => T | Promise<T>): Promise<T> {
  return run(await services)
}

/** Replaces all the data with a backup, if the user confirms it. */
function replaceData(
  { store, settings, translate, settingsUpdated }: Services,
  data: AppData
): ImportResult {
  if (!window.confirm(translate()('dialog.importConfirm'))) return { status: 'canceled' }
  store.update(() => data)
  settingsUpdated(settings.get())
  dataChanged.emit()
  return { status: 'imported' }
}

const NO_EYE_BREAK: EyeBreakStatus = { enabled: false, nextInMs: 0, pause: null, showing: false }
const NO_SPOTIFY: SpotifyResult<never> = { ok: false, error: 'notConfigured' }

/**
 * Opens the Spotify app, on a playlist if given ("spotify:playlist:..."). Without the app,
 * the same link on open.spotify.com opens in the browser.
 */
async function openSpotify(uri?: string): Promise<void> {
  const { completed } = await AppLauncher.openUrl({ url: uri ?? 'spotify:' })
  if (completed) return
  const path = uri ? uri.replace(/^spotify:/, '').replace(/:/g, '/') : ''
  await AppLauncher.openUrl({ url: `https://open.spotify.com/${path}` })
}

export const platform: Platform = {
  capabilities: {
    eyeBreak: false,
    startWithWindows: false,
    spotifyControl: false,
    installsUpdates: false
  },
  defaultStudyMode: DEVICE_STUDY_MODE.phone,
  onBackButton: (callback) => {
    backButton.add(callback)
    return () => backButton.delete(callback)
  },

  getSettings: () => withServices(({ settings }) => settings.get()),
  updateSettings: (patch) =>
    withServices(({ settings, settingsUpdated }) => {
      const updated = settings.update(patch)
      settingsUpdated(updated)
      return updated
    }),
  onSettingsChanged: settingsChanged.listen,
  exportData: () => withServices(({ store, translate }) => shareBackup(store.get(), translate())),
  importData: () =>
    withServices(async (services) => {
      const data = await pickBackup()
      if (data === null) return { status: 'canceled' }
      return data === 'invalid' ? { status: 'invalid' } : replaceData(services, data)
    }),
  getBackups: () => withServices(({ backups }) => backups.dates()),
  restoreBackup: (date) =>
    withServices(async (services) => {
      const data = await services.backups.read(date)
      return data ? replaceData(services, data) : { status: 'invalid' }
    }),
  onDataChanged: (callback) => dataChanged.listen(callback),

  getAgenda: () => withServices(({ store }) => agendaOf(store)),
  saveSubject: (subject) => withServices(({ subjects }) => subjects.save(subject)),
  deleteSubject: (id) => withServices(({ subjects }) => subjects.delete(id)),
  saveScheduleSlot: (slot) => withServices(({ schedule }) => schedule.save(slot)),
  deleteScheduleSlot: (id) => withServices(({ schedule }) => schedule.delete(id)),
  saveItem: (item) => withServices(({ items }) => items.save(item)),
  setItemDone: (id, done) => withServices(({ items }) => items.setDone(id, done)),
  deleteItem: (id) => withServices(({ items }) => items.delete(id)),
  saveHoliday: (holiday) => withServices(({ holidays }) => holidays.save(holiday)),
  deleteHoliday: (id) => withServices(({ holidays }) => holidays.delete(id)),

  getHabits: () => withServices(({ store }) => habitsOf(store)),
  saveHabit: (habit) => withServices(({ habits }) => habits.save(habit)),
  deleteHabit: (id) => withServices(({ habits }) => habits.delete(id)),
  setHabitMark: (habitId, date, status) =>
    withServices(({ habits }) => habits.setMark(habitId, date, status)),

  getAppInfo: async () => ({ packaged: true, version: __APP_VERSION__ }),
  sendTestNotification: () => withServices(({ notifier }) => notifier.sendTest()),
  onNavigate: (callback) => navigate.listen(callback),
  takeNavigation: async () => {
    const target = pendingTarget
    pendingTarget = null
    return target
  },

  getStudyState: () => withServices(({ studyTimer }) => studyTimer.get()),
  studyCommand: (command) => withServices(({ studyTimer }) => studyTimer.command(command)),
  onStudyState: studyState.listen,
  // The chime only sounds with the app in front; in the background a notification says it
  onStudyPhase: (callback) =>
    studyPhase.listen((event) => {
      if (appInFront) callback(event)
    }),

  // The 20-20-20 is for the computer
  getEyeBreakStatus: async () => NO_EYE_BREAK,
  eyeBreakCommand: async () => NO_EYE_BREAK,
  onEyeBreakStatus: () => () => {},

  // On the phone the app only opens Spotify
  getSpotifyStatus: async () => ({ state: 'notConfigured' }),
  spotifyConnect: async () => NO_SPOTIFY,
  spotifyDisconnect: async () => {},
  spotifyPlayback: async () => NO_SPOTIFY,
  spotifyDevices: async () => NO_SPOTIFY,
  spotifyPlaylists: async () => NO_SPOTIFY,
  spotifyCommand: async (command) => {
    if (command.type === 'openApp') await openSpotify()
    else if (command.type === 'playPlaylist') await openSpotify(command.uri)
    else return NO_SPOTIFY
    return { ok: true, value: null }
  },
  onSpotifyStatus: () => () => {},

  getSyncStatus: () => withServices(({ sync }) => sync.status()),
  syncSignIn: (email, password, create) =>
    withServices(({ sync }) => sync.signIn(create ? 'signUp' : 'signIn', email.trim(), password)),
  syncSignOut: () => withServices(({ sync }) => sync.signOut()),
  syncResetPassword: (email) => withServices(({ sync }) => sync.resetPassword(email.trim())),
  syncNow: () => withServices(({ sync }) => sync.syncNow()),
  onSyncStatus: syncStatus.listen,

  getUpdateStatus: async () => update,
  checkForUpdates,
  // The browser downloads the APK; Android then asks to install it over the app
  installUpdate: async () => {
    if (update.state === 'available') await AppLauncher.openUrl({ url: update.url })
  },
  onUpdateStatus: updateStatus.listen
}

// Test builds only (the ones for the Firebase emulator): the checks drive the app through
// window.miEstudio, as they use window.api on the PC. The builds for the user never have it.
if (import.meta.env.VITE_FIREBASE_EMULATOR) Object.assign(window, { miEstudio: platform })
