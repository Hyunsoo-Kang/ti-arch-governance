import { diffWords } from 'diff'
import { cn } from '@/shared/lib/cn'

export interface DiffField {
  key: string
  label: string
  before: string
  after: string
}

export function WordDiff({ before, after }: { before: string; after: string }) {
  const parts = diffWords(before, after)
  return (
    <p className="text-sm leading-7 break-words whitespace-pre-wrap">
      {parts.map((part, i) => (
        <span
          key={i}
          className={cn(
            part.added && 'rounded bg-st-accepted/15 text-st-accepted decoration-2',
            part.removed && 'rounded bg-st-rejected/12 text-st-rejected line-through',
          )}
        >
          {part.value}
        </span>
      ))}
    </p>
  )
}

export function VersionDiff({ fields, emptyLabel }: { fields: DiffField[]; emptyLabel: string }) {
  const changed = fields.filter((f) => f.before !== f.after)
  if (changed.length === 0) return <p className="text-sm text-muted">{emptyLabel}</p>
  return (
    <dl className="flex flex-col gap-5">
      {changed.map((field) => (
        <div key={field.key}>
          <dt className="text-xs font-bold tracking-wide text-muted">{field.label}</dt>
          <dd className="mt-1.5 rounded-xl border bg-surface p-3.5">
            <WordDiff before={field.before} after={field.after} />
          </dd>
        </div>
      ))}
    </dl>
  )
}
