import { useLayoutEffect, useRef, type JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { remainingMs } from '@shared/studyTimer'
import { useNow } from '../hooks/useNow'
import { formatCountdown } from '../lib/time'
import { useStudyStore } from '../store/studyStore'
import { MAIN_SECTIONS, type SectionId } from '../sections'
import KeystoneLogo from './KeystoneLogo'

interface SidebarProps {
  current: SectionId
  onSelect: (section: SectionId) => void
}

export default function Sidebar({ current, onSelect }: SidebarProps): JSX.Element {
  const { t } = useTranslation()
  const nav = useRef<HTMLElement>(null)
  const marker = useRef<HTMLSpanElement>(null)

  // The marker slides to the chosen section; it also follows it when the window changes height
  useLayoutEffect(() => {
    const place = (): void => {
      const active = nav.current?.querySelector<HTMLElement>('[aria-current]')
      if (!active || !marker.current) return
      const middle = active.offsetTop + active.offsetHeight / 2
      marker.current.style.translate = `0 ${middle - marker.current.offsetHeight / 2}px`
    }
    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [current])

  return (
    <nav ref={nav} className="relative hidden w-52 shrink-0 flex-col px-3 py-6 select-none md:flex">
      <span
        ref={marker}
        aria-hidden="true"
        className="absolute top-0 left-0 h-5 w-2.5 bg-indigo-600 transition-[translate] duration-400 ease-spring [clip-path:polygon(0_0,100%_13%,100%_87%,0_100%)] dark:bg-indigo-300"
      />
      <div className="mb-6 flex items-center gap-2 px-3">
        <KeystoneLogo className="size-6 text-indigo-600 dark:text-indigo-300" />
        <span className="text-lg font-bold font-stretch-[112%]">{t('app.name')}</span>
      </div>

      <ul className="flex flex-col gap-1">
        {MAIN_SECTIONS.map((section) => (
          <li key={section}>
            <NavButton
              section={section}
              active={section === current}
              onClick={() => onSelect(section)}
            />
          </li>
        ))}
      </ul>

      <div className="mt-auto">
        <NavButton
          section="settings"
          active={current === 'settings'}
          onClick={() => onSelect('settings')}
        />
      </div>
    </nav>
  )
}

interface NavButtonProps {
  section: SectionId
  active: boolean
  onClick: () => void
}

function NavButton({ section, active, onClick }: NavButtonProps): JSX.Element {
  const { t } = useTranslation()

  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-[0.95rem] font-medium transition-colors ${
        active
          ? 'text-zinc-900 dark:text-zinc-100'
          : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
      }`}
    >
      {t(`nav.${section}`)}
      {section === 'study' && <StudyCountdown className="ml-auto" />}
    </button>
  )
}

/**
 * Time left next to "Study" while the timer is in use, to see it from any screen. Shows
 * `fallback` (or nothing) when the timer is not in use.
 */
export function StudyCountdown({
  className = '',
  fallback
}: {
  className?: string
  fallback?: string
}): JSX.Element | null {
  const timer = useStudyStore((state) => state.timer)
  if (!timer || timer.status === 'idle') return fallback ? <span>{fallback}</span> : null
  return <Countdown className={className} />
}

// Separate so the every-second refresh only runs while the timer is in use
function Countdown({ className }: { className: string }): JSX.Element | null {
  const timer = useStudyStore((state) => state.timer)
  const now = useNow(1000)
  if (!timer) return null
  return (
    <span
      className={`${className} rounded-full px-2 py-0.5 text-xs tabular-nums ${
        timer.phase === 'break'
          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300'
          : 'bg-indigo-100 text-indigo-800 dark:bg-indigo-500/15 dark:text-indigo-300'
      } ${timer.status === 'paused' ? 'opacity-60' : ''}`}
    >
      {formatCountdown(remainingMs(timer, now.getTime()))}
    </span>
  )
}
