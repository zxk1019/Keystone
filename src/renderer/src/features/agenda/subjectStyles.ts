import type { Subject, SubjectColor } from '@shared/types'

interface ColorStyle {
  /** Swatches and dots */
  solid: string
  /** Class blocks of the timetable: the solid color with readable text on it */
  block: string
  /** Item chips: soft background, readable text */
  chip: string
  /** Stones of the arch and checkboxes of the tasks (SVG) */
  stone: string
  /** Text on a stone (SVG) */
  ink: string
  /** Big numbers in the color of the subject, readable on the background of the page */
  number: string
}

// Written out in full so Tailwind can find every class name in the source
export const SUBJECT_STYLES: Record<SubjectColor, ColorStyle> = {
  red: {
    solid: 'bg-red-600',
    block: 'bg-red-600 text-white',
    chip: 'bg-red-100 text-red-950 dark:bg-red-500/25 dark:text-red-100',
    stone: 'fill-red-600 stroke-red-600',
    ink: 'fill-white',
    number: 'text-red-700 dark:text-red-300'
  },
  orange: {
    solid: 'bg-orange-500',
    block: 'bg-orange-500 text-zinc-950',
    chip: 'bg-orange-100 text-orange-950 dark:bg-orange-500/25 dark:text-orange-100',
    stone: 'fill-orange-500 stroke-orange-500',
    ink: 'fill-zinc-950',
    number: 'text-orange-800 dark:text-orange-300'
  },
  amber: {
    solid: 'bg-amber-400',
    block: 'bg-amber-400 text-zinc-950',
    chip: 'bg-amber-100 text-amber-950 dark:bg-amber-500/25 dark:text-amber-100',
    stone: 'fill-amber-400 stroke-amber-400',
    ink: 'fill-zinc-950',
    number: 'text-amber-800 dark:text-amber-300'
  },
  lime: {
    solid: 'bg-lime-500',
    block: 'bg-lime-500 text-zinc-950',
    chip: 'bg-lime-100 text-lime-950 dark:bg-lime-500/25 dark:text-lime-100',
    stone: 'fill-lime-500 stroke-lime-500',
    ink: 'fill-zinc-950',
    number: 'text-lime-800 dark:text-lime-300'
  },
  emerald: {
    solid: 'bg-emerald-700',
    block: 'bg-emerald-700 text-white',
    chip: 'bg-emerald-100 text-emerald-950 dark:bg-emerald-500/25 dark:text-emerald-100',
    stone: 'fill-emerald-700 stroke-emerald-700',
    ink: 'fill-white',
    number: 'text-emerald-700 dark:text-emerald-300'
  },
  teal: {
    solid: 'bg-teal-500',
    block: 'bg-teal-500 text-zinc-950',
    chip: 'bg-teal-100 text-teal-950 dark:bg-teal-500/25 dark:text-teal-100',
    stone: 'fill-teal-500 stroke-teal-500',
    ink: 'fill-zinc-950',
    number: 'text-teal-800 dark:text-teal-300'
  },
  cyan: {
    solid: 'bg-cyan-400',
    block: 'bg-cyan-400 text-zinc-950',
    chip: 'bg-cyan-100 text-cyan-950 dark:bg-cyan-500/25 dark:text-cyan-100',
    stone: 'fill-cyan-400 stroke-cyan-400',
    ink: 'fill-zinc-950',
    number: 'text-cyan-800 dark:text-cyan-300'
  },
  sky: {
    solid: 'bg-sky-500',
    block: 'bg-sky-500 text-zinc-950',
    chip: 'bg-sky-100 text-sky-950 dark:bg-sky-500/25 dark:text-sky-100',
    stone: 'fill-sky-500 stroke-sky-500',
    ink: 'fill-zinc-950',
    number: 'text-sky-800 dark:text-sky-300'
  },
  blue: {
    solid: 'bg-blue-600',
    block: 'bg-blue-600 text-white',
    chip: 'bg-blue-100 text-blue-950 dark:bg-blue-500/25 dark:text-blue-100',
    stone: 'fill-blue-600 stroke-blue-600',
    ink: 'fill-white',
    number: 'text-blue-700 dark:text-blue-300'
  },
  indigo: {
    solid: 'bg-indigo-600',
    block: 'bg-indigo-600 text-white',
    chip: 'bg-indigo-100 text-indigo-950 dark:bg-indigo-500/25 dark:text-indigo-100',
    stone: 'fill-indigo-600 stroke-indigo-600',
    ink: 'fill-white',
    number: 'text-indigo-700 dark:text-indigo-300'
  },
  violet: {
    solid: 'bg-violet-600',
    block: 'bg-violet-600 text-white',
    chip: 'bg-violet-100 text-violet-950 dark:bg-violet-500/25 dark:text-violet-100',
    stone: 'fill-violet-600 stroke-violet-600',
    ink: 'fill-white',
    number: 'text-violet-700 dark:text-violet-300'
  },
  pink: {
    solid: 'bg-pink-600',
    block: 'bg-pink-600 text-white',
    chip: 'bg-pink-100 text-pink-950 dark:bg-pink-500/25 dark:text-pink-100',
    stone: 'fill-pink-600 stroke-pink-600',
    ink: 'fill-white',
    number: 'text-pink-700 dark:text-pink-300'
  }
}

/** Breaks (recess, lunch) and items without a subject */
export const NEUTRAL_STYLE: ColorStyle = {
  solid: 'bg-zinc-400',
  block: 'bg-zinc-300 text-zinc-900 dark:bg-zinc-700 dark:text-zinc-100',
  chip: 'bg-zinc-200 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200',
  stone: 'fill-zinc-300 stroke-zinc-300 dark:fill-zinc-700 dark:stroke-zinc-700',
  ink: 'fill-zinc-900 dark:fill-zinc-100',
  number: 'text-zinc-700 dark:text-zinc-300'
}

export function styleFor(subject: Subject | undefined): ColorStyle {
  return subject ? SUBJECT_STYLES[subject.color] : NEUTRAL_STYLE
}
