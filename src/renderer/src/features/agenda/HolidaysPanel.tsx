import type { JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { parseISO } from 'date-fns'
import { Plus } from 'lucide-react'
import type { Holiday } from '@shared/types'
import Button from '../../components/Button'
import { formatDateRange } from '../../lib/dates'

interface HolidaysPanelProps {
  holidays: Holiday[]
  onAdd: () => void
  onEdit: (holiday: Holiday) => void
}

export default function HolidaysPanel({
  holidays,
  onAdd,
  onEdit
}: HolidaysPanelProps): JSX.Element {
  const { t, i18n } = useTranslation()

  return (
    <aside className="flex w-full shrink-0 flex-col gap-3 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
      <h2 className="font-semibold">{t('holidays.title')}</h2>

      {holidays.length === 0 ? (
        <p className="text-sm text-zinc-500 dark:text-zinc-400">{t('holidays.empty')}</p>
      ) : (
        <ul className="-mx-2 flex flex-col gap-0.5">
          {holidays.map((holiday) => (
            <li key={holiday.id}>
              <button
                type="button"
                onClick={() => onEdit(holiday)}
                className="flex w-full flex-col rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <span className="w-full truncate text-sm font-medium">{holiday.name}</span>
                <span className="text-xs text-zinc-500 dark:text-zinc-400">
                  {formatDateRange(parseISO(holiday.start), parseISO(holiday.end), i18n.language)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <Button icon={Plus} onClick={onAdd}>
        {t('holidays.add')}
      </Button>
    </aside>
  )
}
