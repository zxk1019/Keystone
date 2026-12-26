import type { Holiday } from './types'

/** From the first to the last; the ones that start the same day, the shortest first. */
export function sortHolidays(holidays: Holiday[]): Holiday[] {
  return [...holidays].sort(
    (a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end) || (a.id < b.id ? -1 : 1)
  )
}

/** The holiday that covers a date ("YYYY-MM-DD"), if there is one: no classes on that day. */
export function holidayOn(holidays: Holiday[], dateKey: string): Holiday | undefined {
  return holidays.find((holiday) => holiday.start <= dateKey && dateKey <= holiday.end)
}
