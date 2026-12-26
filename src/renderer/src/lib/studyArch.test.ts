import { describe, expect, it } from 'vitest'
import { studyStones } from './studyArch'

describe('studyStones', () => {
  it('fills what is over, part of the current block and nothing of the rest', () => {
    const { stones, currentId } = studyStones(2, 'focus', 0.4)
    expect(currentId).toBe('focus-2')
    expect(stones.map((stone) => stone.part)).toEqual([1, 1, 0.4, 0, 0, 0, 0, 0])
  })

  it('counts the break as the stone after its block', () => {
    expect(studyStones(4, 'break', 0).currentId).toBe('break-4')
  })

  it('starts a new arch every four blocks', () => {
    const { stones, currentId } = studyStones(5, 'focus', 0)
    expect(currentId).toBe('focus-5')
    expect(stones[0].block).toBe(5)
    expect(stones.every((stone) => stone.part === 0)).toBe(true)
  })
})
