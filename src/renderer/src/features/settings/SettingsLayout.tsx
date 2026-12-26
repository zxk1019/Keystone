import type { JSX, ReactNode } from 'react'

/** Related settings: their heading on the left, or above on narrow screens. */
export function SettingsSection(props: {
  title: string
  description?: string
  children: ReactNode
}): JSX.Element {
  return (
    <section className="grid gap-x-10 gap-y-4 border-t border-zinc-200 pt-6 md:grid-cols-[15rem_1fr] dark:border-zinc-800">
      <div>
        <h2 className="text-lg leading-tight font-bold font-stretch-[110%]">{props.title}</h2>
        {props.description && (
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">{props.description}</p>
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-4">{props.children}</div>
    </section>
  )
}

/** One setting: its name on the left, the control on the right, an optional hint below. */
export function SettingsRow({
  label,
  hint,
  children
}: {
  label: string
  hint?: string
  children: ReactNode
}): JSX.Element {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 flex-1 basis-48 flex-col">
        <span className="text-sm text-zinc-700 dark:text-zinc-300">{label}</span>
        {hint && <span className="text-xs text-zinc-500 dark:text-zinc-400">{hint}</span>}
      </div>
      {children}
    </div>
  )
}
