import { useState, type JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { BellOff } from 'lucide-react'
import Button from '../../components/Button'
import Dialog from '../../components/Dialog'
import { platform } from '../../platform'
import { useStudyStore } from '../../store/studyStore'
import EyeBreakNotice from '../eyeBreak/EyeBreakNotice'
import SpotifyPanel from './SpotifyPanel'
import StudyModePicker from './StudyModePicker'
import TimerArch from './TimerArch'

const TECHNIQUES = [
  'activeRecall',
  'spacedRepetition',
  'feynman',
  'interleaving',
  'selfExplanation',
  'mindMaps',
  'pomodoro'
] as const

type Technique = (typeof TECHNIQUES)[number]

export default function StudyPage(): JSX.Element | null {
  const { t } = useTranslation()
  const timer = useStudyStore((state) => state.timer)
  const [open, setOpen] = useState<Technique | null>(null)

  if (!timer) return null

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-7 px-4 py-4 md:px-8 md:py-5">
      <div>
        <h1 className="sr-only">{t('nav.study')}</h1>
        {/* On a phone the arch uses the whole width */}
        <div className="-mx-4 md:mx-0">
          <TimerArch timer={timer} />
        </div>
        <div className="mt-3 flex flex-col items-center gap-1 empty:hidden">
          {timer.status === 'running' && timer.phase === 'focus' && (
            <p className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
              <BellOff className="size-3.5" />
              {t('study.silenced')}
            </p>
          )}
          {/* With the 20-20-20 timer running, the timer itself is the eye break */}
          {platform.capabilities.eyeBreak && !(timer.eyeRest && timer.status === 'running') && (
            <EyeBreakNotice />
          )}
        </div>
      </div>

      <div className="grid items-start gap-x-12 gap-y-8 lg:grid-cols-2">
        <StudyModePicker locked={timer.status !== 'idle'} />
        <SpotifyPanel />
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-bold font-stretch-[110%]">{t('study.techniques.title')}</h2>
        <div className="grid gap-x-12 sm:grid-cols-2">
          {TECHNIQUES.map((technique) => (
            <button
              key={technique}
              type="button"
              onClick={() => setOpen(technique)}
              className="group flex flex-col gap-0.5 border-t border-zinc-200 py-3 text-left dark:border-zinc-800"
            >
              <span className="font-semibold group-hover:text-indigo-600 dark:group-hover:text-indigo-300">
                {t(`study.techniques.items.${technique}.name`)}
              </span>
              <span className="text-sm text-zinc-500 dark:text-zinc-400">
                {t(`study.techniques.items.${technique}.summary`)}
              </span>
            </button>
          ))}
        </div>
      </section>

      {open && <TechniqueDialog key={open} technique={open} onClose={() => setOpen(null)} />}
    </div>
  )
}

function TechniqueDialog({
  technique,
  onClose
}: {
  technique: Technique
  onClose: () => void
}): JSX.Element {
  const { t } = useTranslation()
  const key = `study.techniques.items.${technique}`

  return (
    <Dialog
      title={t(`${key}.name`)}
      onClose={onClose}
      onSubmit={onClose}
      footer={
        <Button variant="primary" type="submit" data-autofocus>
          {t('study.close')}
        </Button>
      }
    >
      {(['what', 'how', 'when'] as const).map((part) => (
        <div key={part} className="flex flex-col gap-1">
          <h3 className="text-sm font-semibold text-indigo-700 dark:text-indigo-300">
            {t(`study.techniques.${part}`)}
          </h3>
          <p className="text-sm leading-relaxed">{t(`${key}.${part}`)}</p>
        </div>
      ))}
    </Dialog>
  )
}
