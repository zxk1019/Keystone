import { describe, expect, it } from 'vitest'
import { holidayOn } from './holidays'

describe('holidayOn', () => {
  const christmas = { id: 'x', name: 'Navidad', start: '2026-12-22', end: '2027-01-07' }
  const dayOff = { id: 'y', name: 'Fiesta local', start: '2026-05-11', end: '2026-05-11' }

  it('covers from the first day to the last, also across years', () => {
    const on = (date: string): string | undefined => holidayOn([dayOff, christmas], date)?.id
    expect(on('2026-12-21')).toBeUndefined()
    expect(on('2026-12-22')).toBe('x')
    expect(on('2027-01-01')).toBe('x')
    expect(on('2027-01-07')).toBe('x')
    expect(on('2027-01-08')).toBeUndefined()
    expect(on('2026-05-11')).toBe('y')
  })
})
