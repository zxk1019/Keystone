import { useState, type JSX, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { Pencil } from 'lucide-react'
import { upcomingExams } from '@shared/items'
import { timeToMinutes } from '@shared/schedule'
import type { AgendaData, ScheduleSlot, Subject } from '@shared/types'
import Arch, { ArchTitle, type ArchStone } from '../../components/Arch'
import Button from '../../components/Button'
import { formatCountdown, formatLongDate, isoWeekday, weekdayName } from '../../lib/dates'
import { planDay, type DayPlan } from '../../lib/dayPlan'
import { slotTitle } from '../../lib/scheduleLayout'
import { useNavigationStore } from '../../store/navigationStore'
import { NEUTRAL_STYLE, styleFor } from '../agenda/subjectStyles'

/** "45 min" / "2 h 10 min" */
function duration(t: TFunction, total: number): string {
  const hours = Math.floor(total / 60)
  const minutes = total % 60
  if (hours === 0) return t('today.minutes', { minutes })
  return minutes === 0 ? t('today.hours', { hours }) : t('today.hoursMinutes', { hours, minutes })
}

interface DayArchProps {
  agenda: AgendaData
  subjects: Map<string, Subject>
  now: Date
}

/**
 * The classes of the day as the stones of an arch, with the current one raised. Without
 * classes left it shows tomorrow's, and in the holidays the days around today.
 */
export default function DayArch({ agenda, subjects, now }: DayArchProps): JSX.Element {
  const { t, i18n } = useTranslation()
  const openScheduleEditor = useNavigationStore((state) => state.openScheduleEditor)
  const [pickedId, setPickedId] = useState<string | null>(null)
  const plan = planDay(agenda, now)
  const minutes = now.getHours() * 60 + now.getMinutes()

  const hours = (slot: ScheduleSlot): string => `${slot.start}–${slot.end}`
  const slotStone = (slot: ScheduleSlot): ArchStone => {
    const name = slotTitle(slot, subjects)
    const over = plan.kind === 'today' && timeToMinutes(slot.end) <= minutes
    return {
      id: slot.id,
      label: name,
      detail: [name, hours(slot), slot.room].filter(Boolean).join(', '),
      from: timeToMinutes(slot.start),
      to: timeToMinutes(slot.end),
      part: over ? 0 : 1,
      color: styleFor(slot.subjectId ? subjects.get(slot.subjectId) : undefined)
    }
  }

  let stones: ArchStone[]
  let raisedId: string | undefined
  let text: ReactNode

  if (plan.kind === 'week') {
    const today = (plan.days.length - 1) / 2
    stones = plan.days.map(({ date, item }, index) => ({
      id: String(index),
      label: weekdayName(isoWeekday(date), i18n.language, 'short'),
      detail: [formatLongDate(date, i18n.language), item?.title].filter(Boolean).join(', '),
      from: index,
      to: index + 1,
      part: index < today ? 0 : 1,
      color: item?.subjectId ? styleFor(subjects.get(item.subjectId)) : NEUTRAL_STYLE
    }))
    raisedId = String(today)
    const picked = plan.days[Number(pickedId ?? NaN)]
    text = picked ? (
      <ArchText
        id={`day-${pickedId}`}
        title={formatLongDate(picked.date, i18n.language)}
        lines={[picked.item?.title]}
      />
    ) : (
      <FreeDay plan={plan} agenda={agenda} now={now} onEditSchedule={openScheduleEditor} />
    )
  } else {
    stones = plan.slots.map(slotStone)
    raisedId = plan.kind === 'today' ? plan.current?.id : undefined
    const picked = plan.slots.find((slot) => slot.id === pickedId)
    if (picked && picked.id !== raisedId) {
      text = (
        <ArchText
          id={picked.id}
          title={slotTitle(picked, subjects)}
          lines={[hours(picked), picked.room]}
        />
      )
    } else if (plan.kind === 'today') {
      const { current, next } = plan
      const main = current ?? next
      const left = duration(t, main ? timeToMinutes(current ? main.end : main.start) - minutes : 0)
      text = main && (
        <ArchText
          id={main.id}
          title={slotTitle(main, subjects)}
          lines={
            current
              ? [
                  current.room
                    ? t('today.leftIn', { room: current.room, time: left })
                    : t('today.left', { time: left }),
                  next ? t('today.then', { name: slotTitle(next, subjects) }) : t('today.last')
                ]
              : [t('today.startsAt', { start: main.start, time: left }), main.room]
          }
        />
      )
    } else {
      const first = plan.slots[0]
      text = (
        <ArchText
          id="tomorrow"
          title={t('today.tomorrow')}
          lines={[
            t('today.tomorrowStart', { start: first.start, name: slotTitle(first, subjects) }),
            plan.finished ? t('today.finished') : whyFree(t, plan, now)
          ]}
        />
      )
    }
  }

  return (
    <Arch
      label={t(plan.kind === 'week' ? 'today.week' : 'today.arch')}
      stones={stones}
      raisedId={raisedId}
      onPick={setPickedId}
    >
      {text}
    </Arch>
  )
}

/** Why there are no classes today. */
function whyFree(t: TFunction, plan: Exclude<DayPlan, { kind: 'today' }>, now: Date): string {
  if (plan.holiday) return t('today.holiday', { name: plan.holiday.name })
  return t(isoWeekday(now) >= 6 ? 'today.weekend' : 'today.noClasses')
}

function FreeDay({
  plan,
  agenda,
  now,
  onEditSchedule
}: {
  plan: Extract<DayPlan, { kind: 'week' }>
  agenda: AgendaData
  now: Date
  onEditSchedule: () => void
}): JSX.Element {
  const { t, i18n } = useTranslation()
  if (agenda.schedule.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3">
        <p className="text-balance">{t('today.noSchedule')}</p>
        <Button icon={Pencil} onClick={onEditSchedule}>
          {t('agenda.editSchedule')}
        </Button>
      </div>
    )
  }
  const exam = upcomingExams(agenda.items, now)[0]
  return (
    <ArchText
      id="free"
      title={t(plan.finished ? 'today.finishedTitle' : 'today.freeTitle')}
      lines={[
        plan.holiday?.name,
        exam &&
          t('today.nextExam', {
            title: exam.title,
            when: formatCountdown(exam.date, now, i18n.language)
          })
      ]}
    />
  )
}

function ArchText({
  id,
  title,
  lines
}: {
  id: string
  title: string
  lines: (string | undefined)[]
}): JSX.Element {
  return (
    <div key={id} className="change-in">
      <ArchTitle>{title}</ArchTitle>
      {lines.filter(Boolean).map((line) => (
        <p
          key={line}
          className="mt-1 line-clamp-2 text-[0.82rem] text-balance text-zinc-500 md:mt-1.5 md:text-base dark:text-zinc-400"
        >
          {line}
        </p>
      ))}
    </div>
  )
}
