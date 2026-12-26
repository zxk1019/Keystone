import { describe, expect, it } from 'vitest'
import { MAX_DAILY_BACKUPS } from '@shared/types'
import { AutoBackup, type BackupFolder } from './autoBackup'
import { DataStore } from './dataStore'
import type { TextFile } from './textFile'

/** A folder kept in memory. */
function memoryFolder(): BackupFolder & { files: Map<string, string> } {
  const files = new Map<string, string>()
  const file = (name: string): TextFile => ({
    read: async () => files.get(name) ?? null,
    write: async (text) => void files.set(name, text),
    copyAside: async () => {}
  })
  return {
    files,
    names: async () => [...files.keys()],
    file,
    remove: async (name) => void files.delete(name)
  }
}

async function storeWith(...names: string[]): Promise<DataStore> {
  const store = await DataStore.open(memoryFolder().file('data.json'))
  const subjects = names.map((name) => ({ id: name, name, color: 'blue' as const }))
  store.update((data) => ({ ...data, subjects }))
  return store
}

describe('AutoBackup', () => {
  it('saves one backup a day, with the data as it was the first time', async () => {
    const store = await storeWith('Mates')
    const folder = memoryFolder()
    const backups = new AutoBackup(store, folder)
    await Promise.all([backups.run(new Date(2026, 11, 25, 9)), backups.run(new Date(2026, 11, 25))])
    store.update((data) => ({ ...data, subjects: [] }))
    await backups.run(new Date(2026, 11, 25, 20))

    expect(await backups.dates()).toEqual(['2026-12-25'])
    expect((await backups.read('2026-12-25'))?.subjects).toHaveLength(1)
    // The sync bookkeeping stays out, as in the exported backups
    expect(JSON.parse(folder.files.get('keystone-2026-12-25.json') ?? '').sync).toBeUndefined()
  })

  it('keeps the latest ones and leaves other files alone', async () => {
    const folder = memoryFolder()
    folder.files.set('otro.json', '{}')
    const backups = new AutoBackup(await storeWith('Mates'), folder)
    for (let day = 1; day <= MAX_DAILY_BACKUPS + 3; day++)
      await backups.run(new Date(2026, 11, day))
    const dates = await backups.dates()
    expect(dates).toHaveLength(MAX_DAILY_BACKUPS)
    expect(dates[0]).toBe('2026-12-17')
    expect(dates.at(-1)).toBe('2026-12-04')
    expect(folder.files.has('otro.json')).toBe(true)
  })

  it('does not copy empty data, which would push the good backups out', async () => {
    const backups = new AutoBackup(await storeWith(), memoryFolder())
    await backups.run()
    expect(await backups.dates()).toEqual([])
  })

  it('only reads its own backups, and gives null for a broken one', async () => {
    const folder = memoryFolder()
    folder.files.set('keystone-2026-12-24.json', '{ roto')
    const backups = new AutoBackup(await storeWith('Mates'), folder)
    expect(await backups.read('2026-12-24')).toBeNull()
    expect(await backups.read('../mi-estudio-data')).toBeNull()
    expect(await backups.read(undefined)).toBeNull()
  })

  it('does not fail when the disk does', async () => {
    const folder = memoryFolder()
    folder.names = async () => {
      throw new Error('disk')
    }
    const error = console.error
    console.error = () => {}
    await expect(new AutoBackup(await storeWith('Mates'), folder).run()).resolves.toBeUndefined()
    console.error = error
  })
})
