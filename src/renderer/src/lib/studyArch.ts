import type { StudyPhase } from '@shared/studyTimer'

/** Study blocks in each arch; after them, a new arch starts */
export const BLOCKS_PER_ARCH = 4
/** Widths of the stones: the 20 seconds of the 20-20-20 would not be seen at their real size */
const WIDTHS: Record<StudyPhase, number> = { focus: 25, break: 5 }

export interface StudyStone {
  id: string
  phase: StudyPhase
  block: number
  from: number
  to: number
  /** 1 when it is over, 0 when it is still to come */
  part: number
}

/** The arch with the current study block: what is studied fills it, from left to right. */
export function studyStones(
  block: number,
  phase: StudyPhase,
  progress: number
): { stones: StudyStone[]; currentId: string } {
  const first = Math.floor((block - 1) / BLOCKS_PER_ARCH) * BLOCKS_PER_ARCH + 1
  const current = (block - first) * 2 + (phase === 'break' ? 1 : 0)
  let position = 0
  const stones = Array.from({ length: BLOCKS_PER_ARCH * 2 }, (_, index): StudyStone => {
    const stonePhase = index % 2 === 0 ? 'focus' : 'break'
    const from = position
    position += WIDTHS[stonePhase]
    const stoneBlock = first + Math.floor(index / 2)
    return {
      id: `${stonePhase}-${stoneBlock}`,
      phase: stonePhase,
      block: stoneBlock,
      from,
      to: position,
      part: index < current ? 1 : index > current ? 0 : Math.min(1, Math.max(0, progress))
    }
  })
  return { stones, currentId: stones[current].id }
}
