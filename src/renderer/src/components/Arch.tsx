import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type JSX,
  type ReactNode
} from 'react'
import {
  NARROW_ARCH,
  WIDE_ARCH,
  drawStone,
  fitLabel,
  spreadStones,
  springAt,
  stepSpring,
  type ArchSize,
  type Spring
} from '../lib/arch'

export interface ArchStone {
  id: string
  label: string
  /** Read by screen readers: the name with its hours, its room... */
  detail: string
  /** The time it takes, in any unit: the arch is shared in proportion */
  from: number
  to: number
  /** How much of it has the full color, from 0 to 1 */
  part: number
  /** The `stone` and `ink` of subjectStyles */
  color: { stone: string; ink: string }
}

interface ArchProps {
  /** What the arch shows, for screen readers */
  label: string
  stones: ArchStone[]
  /** The stone of what happens now, raised like a keystone */
  raisedId?: string
  /** The stone under the mouse or with the focus; without it they do not react */
  onPick?: (id: string | null) => void
  /** The text under the arch */
  children: ReactNode
}

/** Where a stone is on its way to its place */
interface Motion {
  from: Spring
  to: Spring
  raise: Spring
  drop: Spring
  opacity: Spring
  /** Seconds until it starts to move */
  wait: number
}

/** Under this width the arch uses the drawing for phones */
const NARROW_WIDTH = 600
/** How far above their place the stones start when the app opens */
const DROP = 90
/** Changing between Today and Study turns one arch into the other */
const HANDOVER_MS = 400

let handover: { at: number; motions: Motion[] } | null = null
// The stones only fall into place the first time; later the arch is just there
let entered = false

const still = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches

const LABEL = 'pointer-events-none font-semibold [dominant-baseline:central] [text-anchor:middle]'

export default function Arch({
  label,
  stones,
  raisedId,
  onPick,
  children
}: ArchProps): JSX.Element {
  const id = useId()
  const root = useRef<HTMLDivElement>(null)
  const group = useRef<SVGGElement>(null)
  const motions = useRef<Motion[]>([])
  const frame = useRef(0)
  const [narrow, setNarrow] = useState(() => window.innerWidth < NARROW_WIDTH)
  const size = narrow ? NARROW_ARCH : WIDE_ARCH
  const places = spreadStones(stones)
  const labels = stones.map((stone, index) =>
    fitLabel(stone.label, size, places[index].to - places[index].from)
  )

  useEffect(() => {
    const element = root.current
    if (!element) return
    const observer = new ResizeObserver(() => setNarrow(element.clientWidth < NARROW_WIDTH))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  // On every render: the stones get their new place and move towards it if they are not there
  useLayoutEffect(() => {
    const raised = stones.findIndex((stone) => stone.id === raisedId)
    const previous = motions.current
    if (previous.length === 0 && handover && performance.now() - handover.at < HANDOVER_MS) {
      previous.push(...handover.motions)
    }
    const falls = previous.length === 0 && !entered && !still()
    entered = true

    motions.current = places.map((place, index) => {
      const isRaised = index === raised
      const motion = previous[index] ?? {
        from: springAt(place.from),
        to: springAt(place.to),
        raise: springAt(isRaised && !falls ? 1 : 0),
        drop: springAt(falls ? DROP : 0),
        opacity: springAt(falls || previous.length > 0 ? 0 : 1),
        // From both ends to the raised stone, which closes the arch
        wait: falls ? (isRaised ? 0.42 : Math.max(0, 4 - Math.abs(index - raised)) * 0.075) : 0
      }
      motion.from.target = place.from
      motion.to.target = place.to
      motion.raise.target = isRaised ? 1 : 0
      motion.drop.target = 0
      motion.opacity.target = 1
      if (still()) {
        for (const key of ['from', 'to', 'raise', 'drop', 'opacity'] as const) {
          motion[key] = springAt(motion[key].target)
        }
      }
      return motion
    })

    let last = performance.now()
    const paint = (): void =>
      motions.current.forEach((motion, index) =>
        paintStone(
          group.current?.children[index],
          size,
          motion,
          stones[index].part,
          labels[index].scale
        )
      )
    const tick = (time: number): void => {
      const seconds = Math.min(0.25, Math.max(0, time - last) / 1000)
      last = time
      const moving = motions.current.map((motion) => moveStone(motion, seconds))
      paint()
      frame.current = moving.includes(true) ? requestAnimationFrame(tick) : 0
    }
    paint()
    frame.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame.current)
  })

  useEffect(
    () => () => {
      handover = { at: performance.now(), motions: motions.current }
    },
    []
  )

  return (
    <div ref={root} className="border-b-2 border-zinc-200 dark:border-zinc-800">
      {/* As wide as the arch, so the text inside is sized with it (cqw) and never touches it */}
      <div className="@container relative mx-auto max-w-[min(50rem,92vh)]">
        <svg
          viewBox={`0 0 ${size.width} ${size.height}`}
          role="list"
          aria-label={label}
          className="block w-full overflow-visible select-none"
        >
          <g ref={group}>
            {stones.map((stone, index) => (
              <g
                key={index}
                role="listitem"
                aria-label={stone.detail}
                tabIndex={onPick ? 0 : undefined}
                onPointerEnter={(event) => event.pointerType === 'mouse' && onPick?.(stone.id)}
                onPointerLeave={(event) => event.pointerType === 'mouse' && onPick?.(null)}
                onFocus={() => onPick?.(stone.id)}
                onBlur={() => onPick?.(null)}
                className="outline-none [&:focus-visible>path]:brightness-110"
              >
                <path
                  strokeLinejoin="round"
                  strokeWidth={size.corner}
                  className={`opacity-35 ${stone.color.stone}`}
                />
                <path
                  strokeLinejoin="round"
                  strokeWidth={size.corner}
                  className={`${stone.color.stone} ${stone.part > 0 ? '' : 'invisible'}`}
                />
                {stone.part < 1 && (
                  <text className={`${LABEL} fill-zinc-900 dark:fill-zinc-100`}>
                    {labels[index].text}
                  </text>
                )}
                {/* The part of the name over the filled part, in the color that is read there */}
                {stone.part > 0 && (
                  <>
                    <clipPath id={`${id}${index}`}>
                      <path />
                    </clipPath>
                    <g clipPath={`url(#${id}${index})`}>
                      <text className={`${LABEL} ${stone.color.ink}`}>{labels[index].text}</text>
                    </g>
                  </>
                )}
              </g>
            ))}
          </g>
        </svg>
        <div className="absolute inset-x-0 bottom-[4%] mx-auto w-[54%] text-center">{children}</div>
      </div>
    </div>
  )
}

function moveStone(motion: Motion, seconds: number): boolean {
  if (motion.wait > 0) {
    motion.wait -= seconds
    return true
  }
  // Short steps keep the springs stable, and the movement lasts the same with few frames
  const steps = Math.max(1, Math.ceil(seconds / 0.008))
  let moving = false
  for (let step = 0; step < steps; step++) {
    const time = seconds / steps
    moving = [
      stepSpring(motion.from, time, 150, 21),
      stepSpring(motion.to, time, 150, 21),
      stepSpring(motion.raise, time, 260, 18),
      stepSpring(motion.drop, time, 210, 19),
      stepSpring(motion.opacity, time, 120, 22)
    ].includes(true)
  }
  return moving
}

// Straight to the page instead of through React, which would render again on every frame
function paintStone(
  element: Element | undefined,
  size: ArchSize,
  motion: Motion,
  part: number,
  labelScale: number
): void {
  if (!(element instanceof SVGGElement)) return
  const [outline, filled] = element.children
  const pose = {
    from: motion.from.value,
    to: motion.to.value,
    raise: motion.raise.value,
    drop: motion.drop.value
  }
  const drawing = drawStone(size, pose, part)
  element.style.opacity = String(Math.min(1, Math.max(0, motion.opacity.value)))
  outline.setAttribute('d', drawing.outline)
  filled.setAttribute('d', drawing.filled)
  element.querySelector('clipPath > path')?.setAttribute('d', drawing.filled)
  const { x, y, angle, size: fontSize } = drawing.text
  for (const text of element.querySelectorAll('text')) {
    text.setAttribute('font-size', (fontSize * labelScale).toFixed(2))
    text.setAttribute(
      'transform',
      `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${angle.toFixed(2)})`
    )
  }
}

/** The big text under the arch: smaller for long names, so they fit in two lines. */
export function ArchTitle({ children }: { children: string }): JSX.Element {
  const length = children.length
  const text = length <= 13 ? 'text-[6.4cqw]' : length <= 26 ? 'text-[5cqw]' : 'text-[3.6cqw]'
  return (
    <h1
      className={`mx-auto line-clamp-2 max-w-[42cqw] leading-[1.05] font-bold tracking-tight text-balance break-words font-stretch-[118%] ${text}`}
    >
      {children}
    </h1>
  )
}
