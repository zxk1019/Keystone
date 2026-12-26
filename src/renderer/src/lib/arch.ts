/*
 * The shape of the arch of the Today and Study screens: every stone (a class, a day, a study
 * block) takes its share of a half circle, and the current one is raised like a keystone.
 */

/** Degrees the whole arch covers: a little less than half a circle, so it stands on the line */
const ARCH_SPAN = 176
/** A long break without classes must not leave a hole in the arch */
const MAX_GAP = 20

export interface Span {
  from: number
  to: number
}

/** Shares the arch among consecutive spans, in degrees: 0 is the top, negative is to the left. */
export function spreadStones(spans: Span[]): Span[] {
  const placed: Span[] = []
  let position = 0
  spans.forEach((span, index) => {
    if (index > 0) position += Math.min(MAX_GAP, Math.max(0, span.from - spans[index - 1].to))
    placed.push({ from: position, to: position + Math.max(1, span.to - span.from) })
    position = placed[index].to
  })
  const scale = position > 0 ? ARCH_SPAN / position : 0
  return placed.map(({ from, to }) => ({
    from: from * scale - ARCH_SPAN / 2,
    to: to * scale - ARCH_SPAN / 2
  }))
}

export interface ArchSize {
  width: number
  height: number
  /** Height of the center of the circle: the line the arch stands on */
  centerY: number
  inner: number
  outer: number
  /** How much the raised stone grows inwards and outwards */
  raiseInner: number
  raiseOuter: number
  /** Thickness of the round line that softens the corners */
  corner: number
  gap: number
  font: number
}

// Two drawings, because the text of a scaled-down one could not be read on a phone
export const WIDE_ARCH: ArchSize = {
  width: 1000,
  height: 458,
  centerY: 452,
  inner: 292,
  outer: 392,
  raiseInner: 13,
  raiseOuter: 28,
  corner: 9,
  gap: 2,
  font: 17
}
export const NARROW_ARCH: ArchSize = {
  width: 390,
  height: 216,
  centerY: 212,
  inner: 127,
  outer: 181,
  raiseInner: 7,
  raiseOuter: 10,
  corner: 5,
  gap: 1.2,
  font: 11.5
}

/** How a stone is being drawn right now; `raise` goes from 0 to 1 and `drop` is in units. */
export interface StonePose extends Span {
  raise: number
  drop: number
}

export interface StoneDrawing {
  /** The outline of the whole stone */
  outline: string
  /** The outline of its first part (0 to 1), for the study blocks that fill up */
  filled: string
  text: { x: number; y: number; angle: number; size: number }
}

const RADIANS = Math.PI / 180

export function drawStone(size: ArchSize, pose: StonePose, part: number): StoneDrawing {
  const half = size.corner / 2
  const inner = size.inner - pose.raise * size.raiseInner + pose.drop + half
  const outer = size.outer + pose.raise * size.raiseOuter + pose.drop - half
  const margin = (half + size.gap) / inner / RADIANS
  const from = pose.from + margin
  const to = Math.max(from + 0.1, pose.to - margin)

  const point = (radius: number, angle: number): [number, number] => [
    size.width / 2 + radius * Math.sin(angle * RADIANS),
    size.centerY - radius * Math.cos(angle * RADIANS)
  ]
  const at = (radius: number, angle: number): string =>
    point(radius, angle)
      .map((value) => value.toFixed(1))
      .join(' ')
  const wedge = (end: number): string =>
    `M${at(inner, from)}A${inner.toFixed(1)} ${inner.toFixed(1)} 0 0 1 ${at(inner, end)}` +
    `L${at(outer, end)}A${outer.toFixed(1)} ${outer.toFixed(1)} 0 0 0 ${at(outer, from)}Z`

  const angle = (pose.from + pose.to) / 2
  const [x, y] = point((inner + outer) / 2, angle)
  return {
    outline: wedge(to),
    filled: wedge(from + (to - from) * part),
    text: { x, y, angle, size: size.font * (1 + pose.raise * 0.15) }
  }
}

/** Width of a text in units of its font size: an estimate, enough to choose what to write. */
function textWidth(text: string): number {
  return [...text].reduce((width, char) => {
    if (/[⺀-鿿가-힯＀-￯]/.test(char)) return width + 1
    if (/[mwMW]/.test(char)) return width + 0.88
    return width + (/[fijlrtíI ]/.test(char) ? 0.36 : 0.58)
  }, 0)
}

/** How much smaller a name can be written before cutting it */
const MIN_SCALE = 0.8

export interface FittedLabel {
  text: string
  scale: number
}

/**
 * The longest version of a name that fits in a stone: the name, its first word, its initials
 * ("Física y Química" is "FQ"), a slightly smaller name or the beginning of it.
 */
export function fitLabel(name: string, size: ArchSize, degrees: number): FittedLabel {
  const arc = ((size.inner + size.outer) / 2) * degrees * RADIANS
  const room = (arc - size.corner * 2) / size.font
  const words = name.split(/\s+/).filter(Boolean)
  const initials = words
    .filter((word) => /^\p{Lu}/u.test(word) || word.length > 3)
    .map((word) => word.charAt(0).toLocaleUpperCase())
    .join('')
  const options = [name]
  // The first word alone only when it says enough: "Lengua", but not "El" or "2.º"
  if (words.length > 1 && words[0].length > 3) options.push(words[0])
  if (initials.length > 1) options.push(initials)
  const fitting = options.find((option) => textWidth(option) <= room)
  if (fitting !== undefined) return { text: fitting, scale: 1 }

  const scale = room / textWidth(name)
  if (scale >= MIN_SCALE) return { text: name, scale }

  let text = ''
  for (const char of name) {
    if (textWidth(text + char) * MIN_SCALE > room) break
    text += char
  }
  return { text: text.trim(), scale: MIN_SCALE }
}

/** A value that moves towards its target like a spring. */
export interface Spring {
  value: number
  target: number
  speed: number
}

export function springAt(value: number): Spring {
  return { value, target: value, speed: 0 }
}

/** Moves the spring on by `seconds` and tells whether it is still moving. */
export function stepSpring(
  spring: Spring,
  seconds: number,
  stiffness: number,
  damping: number
): boolean {
  spring.speed += (-(spring.value - spring.target) * stiffness - spring.speed * damping) * seconds
  spring.value += spring.speed * seconds
  if (Math.abs(spring.value - spring.target) < 0.005 && Math.abs(spring.speed) < 0.05) {
    spring.value = spring.target
    spring.speed = 0
    return false
  }
  return true
}
