import { useEffect, useState, type JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { History } from 'lucide-react'
import { MAX_DAILY_BACKUPS } from '@shared/types'
import Button from '../../components/Button'
import { inputClass } from '../../components/styles'
import { formatDueDate } from '../../lib/dates'
import { platform } from '../../platform'
import { SettingsRow } from './SettingsLayout'

/** The backups the app makes by itself, one per day, to go back to one of them. */
export default function DailyBackups({
  onRestore
}: {
  onRestore: (date: string) => void
}): JSX.Element {
  const { t, i18n } = useTranslation()
  const [dates, setDates] = useState<string[]>([])
  const [chosen, setChosen] = useState('')

  useEffect(() => {
    platform.getBackups().then((found) => {
      setDates(found)
      setChosen(found[0] ?? '')
    }, console.error)
  }, [])

  return (
    <SettingsRow
      label={t('settings.data.daily')}
      hint={t('settings.data.dailyHint', { max: MAX_DAILY_BACKUPS })}
    >
      {dates.length === 0 ? (
        <span className="text-sm text-zinc-500 dark:text-zinc-400">
          {t('settings.data.dailyNone')}
        </span>
      ) : (
        <div className="flex items-center gap-2">
          <select
            value={chosen}
            aria-label={t('settings.data.daily')}
            onChange={(event) => setChosen(event.target.value)}
            className={inputClass}
          >
            {dates.map((date) => (
              <option key={date} value={date}>
                {formatDueDate(date, new Date(), i18n.language)}
              </option>
            ))}
          </select>
          <Button icon={History} onClick={() => onRestore(chosen)}>
            {t('settings.data.restore')}
          </Button>
        </div>
      )}
    </SettingsRow>
  )
}
