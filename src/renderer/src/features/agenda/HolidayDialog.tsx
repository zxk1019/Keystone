import { useState, type JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { Trash2 } from 'lucide-react'
import { toDateKey } from '@shared/dates'
import type { Holiday } from '@shared/types'
import { MAX_NAME_LENGTH } from '@shared/validation'
import Button from '../../components/Button'
import Dialog from '../../components/Dialog'
import Field from '../../components/Field'
import { inputClass } from '../../components/styles'
import { useAgendaStore } from '../../store/agendaStore'

interface HolidayDialogProps {
  /** Missing when adding a new one */
  holiday?: Holiday
  onClose: () => void
}

export default function HolidayDialog({ holiday, onClose }: HolidayDialogProps): JSX.Element {
  const { t } = useTranslation()
  const saveHoliday = useAgendaStore((state) => state.saveHoliday)
  const deleteHoliday = useAgendaStore((state) => state.deleteHoliday)
  const [name, setName] = useState(holiday?.name ?? '')
  const [start, setStart] = useState(() => holiday?.start ?? toDateKey(new Date()))
  const [end, setEnd] = useState(() => holiday?.end ?? toDateKey(new Date()))
  const [error, setError] = useState<string | null>(null)
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  const handleSave = async (): Promise<void> => {
    if (!name.trim()) {
      setError(t('holidays.nameRequired'))
      return
    }
    if (!start || !end) {
      setError(t('holidays.datesRequired'))
      return
    }
    if (end < start) {
      setError(t('holidays.endBeforeStart'))
      return
    }
    await saveHoliday({ id: holiday?.id, name: name.trim(), start, end })
    onClose()
  }

  const handleDelete = async (): Promise<void> => {
    if (holiday) await deleteHoliday(holiday.id)
    onClose()
  }

  /** A day off starts and ends on the same day, so the end follows the start. */
  const changeStart = (value: string): void => {
    if (end === start || end < value) setEnd(value)
    setStart(value)
    setError(null)
  }

  const footer = confirmingDelete ? (
    <>
      <Button onClick={() => setConfirmingDelete(false)}>{t('common.cancel')}</Button>
      <Button variant="danger" icon={Trash2} onClick={handleDelete}>
        {t('common.confirmDelete')}
      </Button>
    </>
  ) : (
    <>
      {holiday && (
        <Button
          variant="dangerGhost"
          icon={Trash2}
          onClick={() => setConfirmingDelete(true)}
          className="mr-auto"
        >
          {t('common.delete')}
        </Button>
      )}
      <Button onClick={onClose}>{t('common.cancel')}</Button>
      <Button variant="primary" type="submit">
        {t('common.save')}
      </Button>
    </>
  )

  return (
    <Dialog
      title={t(holiday ? 'holidays.edit' : 'holidays.add')}
      onClose={onClose}
      onSubmit={handleSave}
      footer={footer}
    >
      {confirmingDelete ? (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-500/10 dark:text-red-300">
          {t('holidays.deleteConfirm', { name: holiday?.name })}
        </p>
      ) : (
        <>
          <Field label={t('holidays.name')}>
            <input
              data-autofocus
              value={name}
              maxLength={MAX_NAME_LENGTH}
              placeholder={t('holidays.namePlaceholder')}
              onChange={(event) => {
                setName(event.target.value)
                setError(null)
              }}
              className={inputClass}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('holidays.start')}>
              <input
                type="date"
                value={start}
                onChange={(event) => changeStart(event.target.value)}
                className={inputClass}
              />
            </Field>
            <Field label={t('holidays.end')}>
              <input
                type="date"
                value={end}
                onChange={(event) => {
                  setEnd(event.target.value)
                  setError(null)
                }}
                className={inputClass}
              />
            </Field>
          </div>
          {error && (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
              {error}
            </p>
          )}
        </>
      )}
    </Dialog>
  )
}
