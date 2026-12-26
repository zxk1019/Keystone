import type { JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { Pause, Play, RotateCcw, SkipForward } from 'lucide-react'
import { remainingMs, type TimerState } from '@shared/studyTimer'
import Arch, { type ArchStone } from '../../components/Arch'
import Button from '../../components/Button'
import { useNow } from '../../hooks/useNow'
import { studyStones } from '../../lib/studyArch'
import { formatClock, formatCountdown } from '../../lib/time'
import { useStudyStore } from '../../store/studyStore'

const FOCUS = {
  stone: 'fill-indigo-600 stroke-indigo-600 dark:fill-indigo-400 dark:stroke-indigo-400',
  ink: 'fill-white dark:fill-zinc-950'
}
const BREAK = { stone: 'fill-emerald-600 stroke-emerald-600', ink: 'fill-white' }

/** The study timer: the blocks and breaks are the stones of an arch that is built by studying. */
export default function TimerArch({ timer }: { timer: TimerState }): JSX.Element {
  const { t, i18n } = useTranslation()
  const command = useStudyStore((state) => state.command)
  const now = useNow(1000)

  const left = remainingMs(timer, now.getTime())
  const onBreak = timer.phase === 'break'
  const phase = t(`study.phase.${onBreak && timer.eyeRest ? 'eyeRest' : timer.phase}`)

  let status: string
  if (timer.status === 'idle') status = t('study.ready')
  else if (timer.status === 'paused') status = t('study.paused')
  else if (onBreak && timer.eyeRest) status = t('study.lookAway')
  else
    status = t(onBreak ? 'study.backAt' : 'study.breakAt', {
      time: formatClock(timer.endsAt ?? now.getTime(), i18n.language)
    })

  const { stones, currentId } = studyStones(
    timer.block,
    timer.phase,
    timer.durationMs > 0 ? 1 - left / timer.durationMs : 0
  )

  return (
    <Arch
      label={`${t('study.block', { count: timer.block })}, ${phase}`}
      raisedId={currentId}
      stones={stones.map((stone): ArchStone => {
        const isBreak = stone.phase === 'break'
        const name = isBreak ? t('study.phase.break') : t('study.block', { count: stone.block })
        return {
          id: stone.id,
          // The breaks are too thin for a name: their color tells them apart
          label: isBreak ? '' : name,
          detail: name,
          from: stone.from,
          to: stone.to,
          part: stone.part,
          color: isBreak ? BREAK : FOCUS
        }
      })}
    >
      <p
        className="text-[8.6cqw] leading-none font-bold tracking-tight tabular-nums font-stretch-[118%]"
        role="timer"
        aria-live="off"
      >
        {formatCountdown(left)}
      </p>
      <p className="mt-1 text-[0.82rem] text-zinc-500 md:mt-2 md:text-base dark:text-zinc-400">
        {status}
      </p>
      <div className="mt-2 flex justify-center gap-1.5 md:mt-4 md:gap-2">
        {timer.status === 'running' ? (
          <Button variant="primary" icon={Pause} onClick={() => command('pause')}>
            {t('study.pause')}
          </Button>
        ) : (
          <Button variant="primary" icon={Play} onClick={() => command('start')}>
            {timer.status === 'paused' ? t('study.resume') : t('study.start')}
          </Button>
        )}
        <Button
          variant="ghost"
          icon={SkipForward}
          aria-label={t('study.skip')}
          title={t('study.skip')}
          onClick={() => command('skip')}
        />
        <Button
          variant="ghost"
          icon={RotateCcw}
          aria-label={t('study.reset')}
          title={t('study.reset')}
          onClick={() => command('reset')}
          disabled={timer.status === 'idle' && timer.block === 1}
        />
      </div>
    </Arch>
  )
}
