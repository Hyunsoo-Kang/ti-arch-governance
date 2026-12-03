import type { ReactNode } from 'react'

export function UserCard({
  title,
  aside,
  children,
}: {
  title: string
  aside?: ReactNode
  children: ReactNode
}) {
  const id = title.replace(/\s/g, '-')
  return (
    <section aria-labelledby={id} className="rounded-3xl border bg-surface/70 p-6 shadow-card backdrop-blur">
      <div className="flex items-center justify-between gap-3">
        <h2 id={id} className="text-base font-black text-brand">
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  )
}
