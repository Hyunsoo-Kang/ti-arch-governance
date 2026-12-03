import type { ReactNode } from 'react'
import { UserCard } from './user-card'

export function ProfileCard({
  rows,
  title,
}: {
  title: string
  rows: { icon: ReactNode; label: string; value: string }[]
}) {
  return (
    <UserCard title={title}>
      <ul className="mt-4 grid gap-1">
        {rows.map((row) => (
          <li key={row.label} className="flex items-center gap-3 rounded-xl px-1 py-2">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-link">
              {row.icon}
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-muted">{row.label}</p>
              <p className="truncate text-sm font-bold text-foreground" title={row.value}>
                {row.value}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </UserCard>
  )
}
