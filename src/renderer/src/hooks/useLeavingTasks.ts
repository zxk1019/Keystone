import { useCallback, useEffect, useRef, useState } from 'react'
import type { AgendaItem } from '@shared/types'

/** Time for the tick and for the row to close (see .leaving-row in main.css) */
const LEAVE_MS = 800

interface LeavingTasks {
  leaving: ReadonlySet<string>
  /** Call it when a task is marked: done ones stay a moment, the rest come back at once */
  onDoneChange: (id: string, done: boolean) => void
  /** The items with the leaving ones still pending, to keep them in their place of the list */
  withLeaving: (items: AgendaItem[]) => AgendaItem[]
}

/**
 * A task is saved as done right away, but its row stays in the lists of pending tasks for a
 * moment, so it is seen being ticked instead of just disappearing.
 */
export function useLeavingTasks(): LeavingTasks {
  const [leaving, setLeaving] = useState<ReadonlySet<string>>(new Set())
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>())

  useEffect(() => {
    const pending = timers.current
    return () => pending.forEach((timer) => clearTimeout(timer))
  }, [])

  const onDoneChange = useCallback((id: string, done: boolean) => {
    const remove = (): void =>
      setLeaving((current) => new Set([...current].filter((other) => other !== id)))
    clearTimeout(timers.current.get(id))
    if (!done) return remove()
    setLeaving((current) => new Set(current).add(id))
    timers.current.set(id, setTimeout(remove, LEAVE_MS))
  }, [])

  const withLeaving = useCallback(
    (items: AgendaItem[]) =>
      items.map((item) => (leaving.has(item.id) ? { ...item, done: false } : item)),
    [leaving]
  )

  return { leaving, onDoneChange, withLeaving }
}
