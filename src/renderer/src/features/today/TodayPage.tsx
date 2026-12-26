import { useMemo, type JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { Plus } from 'lucide-react'
import { daysUntil } from '@shared/dates'
import { upcomingExams, urgentItems } from '@shared/items'
import type { AgendaItem, Subject } from '@shared/types'
import Button from '../../components/Button'
import { useLeavingTasks } from '../../hooks/useLeavingTasks'
import { useNow } from '../../hooks/useNow'
import { formatLongDate } from '../../lib/dates'
import { useAgendaStore } from '../../store/agendaStore'
import { useItemDialogStore } from '../../store/itemDialogStore'
import { styleFor } from '../agenda/subjectStyles'
import TaskRow from '../tasks/TaskRow'
import DayArch from './DayArch'

export default function TodayPage(): JSX.Element | null {
  const { t, i18n } = useTranslation()
  const agenda = useAgendaStore((state) => state.agenda)
  const openNew = useItemDialogStore((state) => state.openNew)
  const now = useNow()
  const subjectById = useMemo(
    () => new Map((agenda?.subjects ?? []).map((s) => [s.id, s])),
    [agenda]
  )

  if (!agenda) return null

  return (
    <div className="mx-auto flex max-w-5xl flex-col px-4 py-4 md:px-8 md:py-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-zinc-500 dark:text-zinc-400">{formatLongDate(now, i18n.language)}</p>
        <Button variant="primary" icon={Plus} onClick={() => openNew()}>
          {t('tasks.new')}
        </Button>
      </div>

      {/* On a phone the arch uses the whole width */}
      <div className="-mx-4 mt-3 md:mx-0">
        <DayArch agenda={agenda} subjects={subjectById} now={now} />
      </div>

      <div className="mt-7 grid grid-cols-1 items-start gap-x-12 gap-y-8 lg:grid-cols-[1.25fr_1fr]">
        <Pending items={agenda.items} subjects={subjectById} now={now} />
        <Exams items={agenda.items} subjects={subjectById} now={now} />
      </div>
    </div>
  )
}

interface ListProps {
  items: AgendaItem[]
  subjects: Map<string, Subject>
  now: Date
}

const HEADING = 'mb-1 text-xl font-bold font-stretch-[110%]'

/** What is late or due today or tomorrow; each task says its date, so there are no groups. */
function Pending({ items, subjects, now }: ListProps): JSX.Element {
  const { t } = useTranslation()
  const { leaving, onDoneChange, withLeaving } = useLeavingTasks()
  const urgent = urgentItems(withLeaving(items), now)

  return (
    <section>
      <h2 className={HEADING}>{t('today.pending')}</h2>
      {urgent.length === 0 ? (
        <p className="py-2 text-zinc-500 dark:text-zinc-400">{t('today.nothingPending')}</p>
      ) : (
        <div className="-ml-2">
          {urgent.map((item) => (
            <TaskRow
              key={item.id}
              item={item}
              subject={item.subjectId ? subjects.get(item.subjectId) : undefined}
              today={now}
              leaving={leaving.has(item.id)}
              onDoneChange={onDoneChange}
            />
          ))}
        </div>
      )}
    </section>
  )
}

function Exams({ items, subjects, now }: ListProps): JSX.Element {
  const { t, i18n } = useTranslation()
  const openEdit = useItemDialogStore((state) => state.openEdit)
  const exams = upcomingExams(items, now)

  return (
    <section>
      <h2 className={HEADING}>{t('today.exams')}</h2>
      {exams.length === 0 ? (
        <p className="py-2 text-zinc-500 dark:text-zinc-400">{t('today.noExams')}</p>
      ) : (
        <ul>
          {exams.map((exam) => {
            const subject = exam.subjectId ? subjects.get(exam.subjectId) : undefined
            const days = daysUntil(exam.date, now)
            return (
              <li key={exam.id}>
                <button
                  type="button"
                  onClick={() => openEdit(exam)}
                  className="group flex w-full items-center gap-4 rounded-lg py-2 text-left"
                >
                  <span
                    className={`flex w-14 shrink-0 flex-col items-end leading-none ${styleFor(subject).number}`}
                  >
                    {days === 0 ? (
                      <span className="text-lg font-bold">
                        {new Intl.RelativeTimeFormat(i18n.language, { numeric: 'auto' })
                          .format(0, 'day')
                          .replace(/^./, (letter) => letter.toLocaleUpperCase(i18n.language))}
                      </span>
                    ) : (
                      <>
                        <span className="text-3xl font-bold tabular-nums font-stretch-[112%]">
                          {days}
                        </span>
                        <span className="mt-0.5 text-xs">{t('today.days', { count: days })}</span>
                      </>
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[0.95rem] font-medium group-hover:underline">
                      {exam.title}
                    </span>
                    <span className="block truncate text-[0.8rem] text-zinc-500 dark:text-zinc-400">
                      {[subject?.name, exam.topics].filter(Boolean).join('. ')}
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
