import type { JSX } from 'react'

export default function PageHeader({ title }: { title: string }): JSX.Element {
  return <h1 className="text-3xl font-bold tracking-tight font-stretch-[115%]">{title}</h1>
}
