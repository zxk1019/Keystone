import { describe, expect, it } from 'vitest'
import type { AgendaData, AgendaItem, ScheduleSlot } from '@shared/types'
import { planDay } from './dayPlan'

const slot = (
  id: string,
  weekday: number,
  start: string,
  end: string,
  subjectId?: string
): ScheduleSlot => ({ id, weekday, start, end, ...(subjectId ? { subjectId } : { label: id }) })

const item = (id: string, date: string, extra: Partial<AgendaItem> = {}): AgendaItem => ({
  id,
  type: 'homework',
  title: id,
  date,
  priority: 'medium',
  done: false,
  ...extra
})

// Monday 11 January 2027 has classes, and so does Tuesday
const agenda: AgendaData = {
  subjects: [],
  schedule: [
    slot('second', 1, '09:00', '10:00', 'b'),
    slot('first', 1, '08:00', '09:00', 'a'),
    slot('break', 1, '10:00', '10:30'),
    slot('last', 1, '11:00', '12:00', 'c'),
    slot('tuesday', 2, '08:00', '09:00', 'a')
  ],
  items: [],
  holidays: []
}
const monday = (time: string): Date => new Date(`2027-01-11T${time}:00`)

describe('planDay', () => {
  it('finds the current class and the next one, in order of time', () => {
    const plan = planDay(agenda, monday('08:20'))
    expect(plan).toMatchObject({ kind: 'today', current: { id: 'first' }, next: { id: 'second' } })
    expect(plan.kind === 'today' && plan.slots.map(({ id }) => id)).toEqual([
      'first',
      'second',
      'break',
      'last'
    ])
  })

  it('has no current class before the first one and between two', () => {
    expect(planDay(agenda, monday('07:30'))).toMatchObject({ next: { id: 'first' } })
    const between = planDay(agenda, monday('10:45'))
    expect(between).toMatchObject({ kind: 'today', next: { id: 'last' } })
    expect(between.kind === 'today' && between.current).toBeUndefined()
  })

  it('shows tomorrow once the last class is over', () => {
    expect(planDay(agenda, monday('12:00'))).toMatchObject({
      kind: 'tomorrow',
      finished: true,
      slots: [{ id: 'tuesday' }]
    })
  })

  it('shows tomorrow on the Sunday before and on a holiday', () => {
    expect(planDay(agenda, new Date('2027-01-10T10:00:00'))).toMatchObject({
      kind: 'tomorrow',
      finished: false
    })
    const holidays = [{ id: 'h', name: 'Puente', start: '2027-01-11', end: '2027-01-11' }]
    expect(planDay({ ...agenda, holidays }, monday('08:20'))).toMatchObject({
      kind: 'tomorrow',
      finished: false,
      holiday: { name: 'Puente' }
    })
  })

  it('shows the days around today during the holidays, exams first', () => {
    const holidays = [{ id: 'h', name: 'Navidad', start: '2027-01-04', end: '2027-01-20' }]
    const items = [
      item('late', '2027-01-10'),
      item('homework', '2027-01-13', { priority: 'high' }),
      item('exam', '2027-01-13', { type: 'exam', priority: 'low' }),
      item('done', '2027-01-12', { done: true })
    ]
    const plan = planDay({ ...agenda, holidays, items }, monday('08:20'))
    expect(plan).toMatchObject({ kind: 'week', holiday: { name: 'Navidad' } })
    expect(plan.kind === 'week' && plan.days.map((day) => day.item?.id)).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      'exam',
      undefined
    ])
  })

  it('shows the week when there is no timetable yet', () => {
    expect(planDay({ ...agenda, schedule: [] }, monday('08:20')).kind).toBe('week')
  })
})
