import { describe, expect, it } from 'vitest'
import {
  NARROW_ARCH,
  WIDE_ARCH,
  drawStone,
  fitLabel,
  spreadStones,
  springAt,
  stepSpring
} from './arch'

describe('spreadStones', () => {
  it('shares the whole arch by duration', () => {
    const [first, second, third] = spreadStones([
      { from: 480, to: 540 },
      { from: 540, to: 600 },
      { from: 600, to: 720 }
    ])
    expect(first.from).toBeCloseTo(-88)
    expect(third.to).toBeCloseTo(88)
    expect(second.to - second.from).toBeCloseTo(44)
    expect(third.to - third.from).toBeCloseTo(88)
  })

  it('shortens long gaps, so a free afternoon hour does not break the arch', () => {
    const [first, second] = spreadStones([
      { from: 540, to: 600 },
      { from: 900, to: 960 }
    ])
    const hour = first.to - first.from
    expect((second.from - first.to) / hour).toBeCloseTo(20 / 60)
    expect(second.to).toBeCloseTo(88)
  })

  it('has nothing to share without classes', () => {
    expect(spreadStones([])).toEqual([])
  })
})

describe('drawStone', () => {
  const pose = { from: -10, to: 10, raise: 0, drop: 0 }

  it('puts the name in the middle of the stone', () => {
    const { text } = drawStone(WIDE_ARCH, pose, 1)
    expect(text.x).toBeCloseTo(500)
    expect(text.y).toBeCloseTo(452 - 342)
    expect(text.angle).toBe(0)
  })

  it('fills the stone completely with part 1', () => {
    const { outline, filled } = drawStone(WIDE_ARCH, pose, 1)
    expect(filled).toBe(outline)
    expect(drawStone(WIDE_ARCH, pose, 0.5).filled).not.toBe(outline)
  })

  it('never draws a stone inside out, however thin it is', () => {
    const { outline } = drawStone(NARROW_ARCH, { ...pose, from: 0, to: 0.2 }, 1)
    expect(outline).not.toContain('NaN')
  })
})

describe('sizes', () => {
  it('leaves room for the raised stone at the sides', () => {
    for (const size of [WIDE_ARCH, NARROW_ARCH]) {
      const reach = size.outer + size.raiseOuter + size.corner / 2
      expect(reach).toBeLessThanOrEqual(size.width / 2)
    }
  })
})

describe('fitLabel', () => {
  it('keeps the name when there is room', () => {
    expect(fitLabel('Historia', WIDE_ARCH, 27)).toEqual({ text: 'Historia', scale: 1 })
  })

  it('uses the first word or the initials of long names', () => {
    expect(fitLabel('Lengua y Literatura', WIDE_ARCH, 22).text).toBe('Lengua')
    expect(fitLabel('Física y Química', NARROW_ARCH, 14).text).toBe('FQ')
  })

  it('writes a word that almost fits smaller instead of cutting it', () => {
    const { text, scale } = fitLabel('Matemáticas', NARROW_ARCH, 27)
    expect(text).toBe('Matemáticas')
    expect(scale).toBeGreaterThanOrEqual(0.8)
    expect(scale).toBeLessThan(1)
    expect(fitLabel('Patio', NARROW_ARCH, 13.5).text).toBe('Patio')
  })

  it('cuts a single long word', () => {
    const label = fitLabel('Matemáticas', NARROW_ARCH, 14).text
    expect('Matemáticas'.startsWith(label)).toBe(true)
    expect(label.length).toBeLessThan(11)
  })

  it('counts Chinese characters as wider than letters', () => {
    expect(fitLabel('数学', NARROW_ARCH, 25).text).toBe('数学')
    expect(fitLabel('数学数学数学数学', NARROW_ARCH, 25).text.length).toBeLessThan(8)
  })
})

describe('stepSpring', () => {
  it('stops exactly at the target', () => {
    const spring = springAt(0)
    spring.target = 1
    let steps = 0
    while (stepSpring(spring, 1 / 120, 260, 18) && steps < 2000) steps++
    expect(steps).toBeLessThan(400)
    expect(spring.value).toBe(1)
  })
})
