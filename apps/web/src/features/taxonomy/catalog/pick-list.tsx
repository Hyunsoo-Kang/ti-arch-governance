'use client'

import { cn } from '@/shared/lib/cn'

export function PickList<T extends { id: string; name: string }>({
  items,
  excludeId,
  picked,
  detail,
  onPick,
}: {
  items: T[]
  excludeId: string
  picked: T | null
  detail: (item: T) => string
  onPick: (item: T) => void
}) {
  return (
    <ul className="flex flex-col">
      {items
        .filter((r) => r.id !== excludeId)
        .map((r) => (
          <li key={r.id}>
            <button
              type="button"
              aria-pressed={picked?.id === r.id}
              onClick={() => onPick(r)}
              className={cn(
                'flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-surface-2',
                picked?.id === r.id && 'bg-sky',
              )}
            >
              <span className="font-medium">{r.name}</span>
              <span className="ml-auto text-xs text-muted">{detail(r)}</span>
            </button>
          </li>
        ))}
    </ul>
  )
}
