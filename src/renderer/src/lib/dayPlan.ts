import { addDays } from 'date-fns'
import { toDateKey } from '@shared/dates'
import { holidayOn } from '@shared/holidays'
import { compareItems } from '@shared/items'
import { currentAndNextSlot, sortSlots, timeToMinutes } from '@shared/schedule'
import type { AgendaData, AgendaItem, Holiday, ScheduleSlot } from '@shared/types'
import { isoWeekday } from './dates'

/** Days shown on each side of today when there are no classes to show */
const WEEK_SIDE = 3

export interface PlanDay {
  date: Date
  /** The most important thing due that day; none for the days that are over */
  item?: AgendaItem
}

/** What the arch of the Today screen shows. */
export type DayPlan =
  /** Classes left today; `current` is missing before the first one and between two */
  | {
      kind: 'today'
      slots: ScheduleSlot[]
      current?: ScheduleSlot
      next?: ScheduleSlot
    }
  /** No classes left today, but there are tomorrow */
  | { kind: 'tomorrow'; slots: ScheduleSlot[]; finished: boolean; holiday?: Holiday }
  /** No classes today or tomorrow: the days around today, with what is due on them */
  | { kind: 'week'; days: PlanDay[]; finished: boolean; holiday?: Holiday }

function classesOn(agenda: AgendaData, date: Date): ScheduleSlot[] {
  if (holidayOn(agenda.holidays, toDateKey(date))) return []
  const weekday = isoWeekday(date)
  // In order of time: an imported backup can have them in any order
  return sortSlots(agenda.schedule.filter((slot) => slot.weekday === weekday))
}

function mainItem(items: AgendaItem[], dateKey: string): AgendaItem | undefined {
  const pending = items.filter((item) => !item.done && item.date === dateKey).sort(compareItems)
  return pending.find((item) => item.type === 'exam') ?? pending[0]
}

export function planDay(agenda: AgendaData, now: Date): DayPlan {
  const minutes = now.getHours() * 60 + now.getMinutes()
  const slots = classesOn(agenda, now)
  if (slots.some((slot) => timeToMinutes(slot.end) > minutes)) {
    const { current, next } = currentAndNextSlot(slots, minutes)
    // Before a break there may be no class left, but the break itself is still to come
    const later = slots.find((slot) => timeToMinutes(slot.start) > minutes)
    return { kind: 'today', slots, current, next: next ?? (current ? undefined : later) }
  }

  const finished = slots.length > 0
  const holiday = holidayOn(agenda.holidays, toDateKey(now))
  const tomorrow = classesOn(agenda, addDays(now, 1))
  if (tomorrow.length > 0) return { kind: 'tomorrow', slots: tomorrow, finished, holiday }

  const days = Array.from({ length: WEEK_SIDE * 2 + 1 }, (_, index): PlanDay => {
    const date = addDays(now, index - WEEK_SIDE)
    return {
      date,
      item: index < WEEK_SIDE ? undefined : mainItem(agenda.items, toDateKey(date))
    }
  })
  return { kind: 'week', days, finished, holiday }
}
