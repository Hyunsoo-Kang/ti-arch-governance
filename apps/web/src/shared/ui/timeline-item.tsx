import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { formatKstDate, formatRelative } from '@/shared/lib/datetime'

/** 처리 이력 한 줄(지적·시정 조치 타임라인): 점·이름·누가·언제, 그리고 메모와 증빙 링크 */
export function TimelineItem({
  dot,
  label,
  actor,
  at,
  note,
  links = [],
}: {
  /** 점 색(bg-… 클래스) */
  dot: string
  label: string
  actor: string
  at: string
  note: string | null
  links?: { name: string; url: string }[]
}) {
  const tTime = useTranslations('common.time')
  return (
    <li className="relative text-xs">
      <span aria-hidden className={cn('absolute top-1 -left-4 size-[7px] rounded-full', dot)} />
      <span className="font-bold">{label}</span>
      <span className="text-muted">
        {' · '}
        {actor} ·{' '}
        <time dateTime={at} title={formatKstDate(at)}>
          {formatRelative(at, tTime)}
        </time>
      </span>
      {note ? <p className="mt-0.5 whitespace-pre-wrap text-foreground/80">{note}</p> : null}
      {links.length > 0 ? (
        <span className="mt-0.5 flex flex-wrap gap-2">
          {links.map((l) => (
            <a
              key={l.url}
              href={l.url}
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-link underline-offset-2 hover:underline"
            >
              {l.name || l.url}
            </a>
          ))}
        </span>
      ) : null}
    </li>
  )
}
