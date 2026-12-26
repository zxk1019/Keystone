import type { JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { isOverdue } from '@shared/items'
import type { AgendaItem, Subject } from '@shared/types'
import { formatDueDate } from '../../lib/dates'
import { PRIORITY_DOTS, TYPE_ICONS } from '../../lib/itemStyles'
import { useAgendaStore } from '../../store/agendaStore'
import { useItemDialogStore } from '../../store/itemDialogStore'
import { SUBJECT_STYLES, styleFor } from '../agenda/subjectStyles'

interface TaskRowProps {
  item: AgendaItem
  subject?: Subject
  today: Date
  /** Hide the date when the heading above already says it ("Today", "Tomorrow") */
  showDate?: boolean
  /** It has just been done: it shows the tick and closes its space (see useLeavingTasks) */
  leaving?: boolean
  onDoneChange?: (id: string, done: boolean) => void
}

/** One homework, exam, project or event: a checkbox to mark it done, the rest opens it. */
export default function TaskRow({
  item,
  subject,
  today,
  showDate = true,
  leaving = false,
  onDoneChange
}: TaskRowProps): JSX.Element {
  const { t, i18n } = useTranslation()
  const setItemDone = useAgendaStore((state) => state.setItemDone)
  const openEdit = useItemDialogStore((state) => state.openEdit)
  const Icon = TYPE_ICONS[item.type]
  const done = item.done || leaving
  const late = !leaving && isOverdue(item, today)

  const toggle = (): void => {
    onDoneChange?.(item.id, !done)
    void setItemDone(item.id, !done)
  }

  return (
    <div className="leaving-row" data-leaving={leaving}>
      <div className="flex items-start gap-2.5">
        <button
          type="button"
          role="checkbox"
          aria-checked={done}
          aria-label={t(done ? 'tasks.markPending' : 'tasks.markDone')}
          onClick={toggle}
          className="group shrink-0 rounded-lg p-2"
        >
          <KeystoneCheck done={done} color={styleFor(subject).stone} />
        </button>

        <button
          type="button"
          onClick={() => openEdit(item)}
          className="flex min-w-0 flex-1 flex-col gap-0.5 rounded-lg py-2 text-left"
        >
          <span className="flex items-center gap-2">
            <Icon
              className="size-4 shrink-0 text-zinc-500 dark:text-zinc-400"
              aria-label={t(`agenda.itemType.${item.type}`)}
            />
            <span
              className={`truncate text-[0.95rem] font-medium ${done ? 'text-zinc-400 line-through dark:text-zinc-500' : ''}`}
            >
              {item.title}
            </span>
          </span>

          <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5 pl-6 text-[0.8rem] text-zinc-500 dark:text-zinc-400">
            {subject && (
              <span className={`font-medium ${SUBJECT_STYLES[subject.color].number}`}>
                {subject.name}
              </span>
            )}
            {(showDate || item.time) && (
              <span
                className={`tabular-nums ${late ? 'font-medium text-red-600 dark:text-red-400' : ''}`}
              >
                {[showDate && formatDueDate(item.date, today, i18n.language), item.time]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            )}
            {item.type !== 'event' && (
              <span className="flex items-center gap-1.5">
                <span className={`size-2 rounded-full ${PRIORITY_DOTS[item.priority]}`} />
                {t(`priority.${item.priority}`)}
              </span>
            )}
            {item.topics && <span className="truncate">{item.topics}</span>}
            {item.notes && <span className="truncate">{item.notes}</span>}
          </span>
        </button>
      </div>
    </div>
  )
}

/** The checkbox: a keystone in the color of the subject that falls into its place when done. */
function KeystoneCheck({ done, color }: { done: boolean; color: string }): JSX.Element {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6 overflow-visible">
      <path
        d="M2.5 2.5H21.5L18.5 21.5H5.5Z"
        strokeWidth="2.2"
        strokeLinejoin="round"
        className={`${color} ${done ? 'fit-in' : '[fill-opacity:0] group-hover:[fill-opacity:0.2]'}`}
      />
      {done && (
        <path
          d="M8 11.5l3 3.2L16.3 8.5"
          fill="none"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="stroke-white"
        />
      )}
    </svg>
  )
}
