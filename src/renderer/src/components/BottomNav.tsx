import type { JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { MAIN_SECTIONS, SECTION_ICONS, type SectionId } from '../sections'
import { StudyCountdown } from './Sidebar'

interface BottomNavProps {
  current: SectionId
  onSelect: (section: SectionId) => void
}

const SECTIONS: SectionId[] = [...MAIN_SECTIONS, 'settings']

/** The navigation on phones, at the bottom of the screen; wider screens have the sidebar. */
export default function BottomNav({ current, onSelect }: BottomNavProps): JSX.Element {
  const { t } = useTranslation()

  return (
    <nav className="safe-bottom flex shrink-0 relative border-t border-zinc-200 bg-page select-none md:hidden dark:border-zinc-800 dark:bg-zinc-950">
      {/* Slides to the chosen section: its cell is as wide as the others */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 flex justify-center transition-[translate] duration-400 ease-spring"
        style={{
          width: `${100 / SECTIONS.length}%`,
          translate: `${SECTIONS.indexOf(current) * 100}%`
        }}
      >
        <span className="keystone h-1.5 w-6 bg-indigo-600 dark:bg-indigo-300" />
      </span>
      {SECTIONS.map((section) => {
        const Icon = SECTION_ICONS[section]
        const active = section === current
        return (
          <button
            key={section}
            type="button"
            onClick={() => onSelect(section)}
            aria-current={active ? 'page' : undefined}
            className={`flex min-w-0 flex-1 flex-col items-center gap-1 pt-3 pb-1.5 text-[11px] font-medium transition-colors ${
              active ? 'text-zinc-900 dark:text-zinc-100' : 'text-zinc-500 dark:text-zinc-400'
            }`}
          >
            <Icon className="size-5" />
            {/* While the timer runs, the time left takes the place of the name */}
            {section === 'study' ? (
              <StudyCountdown fallback={t(`nav.${section}`)} />
            ) : (
              <span className="max-w-full truncate">{t(`nav.${section}`)}</span>
            )}
          </button>
        )
      })}
    </nav>
  )
}
