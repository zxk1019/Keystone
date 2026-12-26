import { toDateKey } from '@shared/dates'
import { MAX_DAILY_BACKUPS, type AppData } from '@shared/types'
import { parseAppData } from '@shared/validation'
import type { DataStore } from './dataStore'
import type { TextFile } from './textFile'

const NAME_PATTERN = /^keystone-(\d{4}-\d{2}-\d{2})\.json$/
const backupName = (date: string): string => `keystone-${date}.json`

/** Where the daily backups are kept: a folder next to the data, on the PC and on the phone. */
export interface BackupFolder {
  /** The files in it, creating the folder if it does not exist yet */
  names(): Promise<string[]>
  file(name: string): TextFile
  remove(name: string): Promise<void>
}

/** Without any of this there is nothing to lose, so there is nothing to copy. */
function isEmpty({ subjects, schedule, items, habits, holidays }: AppData): boolean {
  return [subjects, schedule, items, habits, holidays].every((list) => list.length === 0)
}

/** Keeps a copy of the data for each day the app is used, without the user doing anything. */
export class AutoBackup {
  /** One check at a time: on the phone, opening the app can ask for two in a row */
  private running: Promise<void> = Promise.resolve()

  constructor(
    private readonly store: DataStore,
    private readonly folder: BackupFolder
  ) {}

  /** Saves today's backup, unless it already exists. Called often; it never fails. */
  run(now = new Date()): Promise<void> {
    this.running = this.running
      .then(() => this.backUp(toDateKey(now)))
      .catch((error: unknown) => console.error('[backup] The daily backup failed', error))
    return this.running
  }

  /** The days that have a backup ("YYYY-MM-DD"), the latest first. */
  async dates(): Promise<string[]> {
    const names = await this.folder.names()
    return names
      .flatMap((name) => NAME_PATTERN.exec(name)?.[1] ?? [])
      .sort()
      .reverse()
  }

  /** The data of a backup, or null if it does not exist or cannot be read. */
  async read(date: unknown): Promise<AppData | null> {
    // Only a day from the list: the date comes from the screen and ends up in a file path
    const known = (await this.dates()).find((option) => option === date)
    const text = known ? await this.folder.file(backupName(known)).read() : null
    try {
      return text === null ? null : parseAppData(JSON.parse(text))
    } catch {
      return null
    }
  }

  private async backUp(today: string): Promise<void> {
    const data = this.store.get()
    if (isEmpty(data) || (await this.dates()).includes(today)) return
    // The sync bookkeeping belongs to this device, not to the copy
    const text = JSON.stringify({ ...data, sync: undefined }, null, 2)
    await this.folder.file(backupName(today)).write(text)
    for (const date of (await this.dates()).slice(MAX_DAILY_BACKUPS)) {
      await this.folder.remove(backupName(date))
    }
  }
}
