import type { CSSProperties, ReactNode } from 'react'
import {
  ArrowRight,
  CircleCheck,
  Flag,
  ListTodo,
  type LucideIcon,
  ShieldAlert,
  Target,
  TriangleAlert,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { hasResponse, type RequirementResponse } from './body-model'
import { Empty } from './body-parts'

function Block({
  title,
  icon: Icon,
  count,
  children,
}: {
  title: string
  icon: LucideIcon
  count: number
  children: ReactNode
}) {
  if (count === 0) return null
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <h3 className="flex items-center gap-2 text-sm font-bold text-foreground">
        <Icon aria-hidden strokeWidth={1.75} className="size-4 text-link" />
        {title}
        <span className="text-xs font-medium text-muted tabular-nums">{count}</span>
      </h3>
      {children}
    </div>
  )
}

function Badge({ n, className }: { n: number; className: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'grid size-7 shrink-0 place-items-center rounded-full font-mono text-xs font-black tabular-nums',
        className,
      )}
    >
      {n}
    </span>
  )
}

/** 전략: 번호 카드. 서로 나란한 방향이라 격자로 */
function Strategies({ items }: { items: RequirementResponse['strategies'] }) {
  return (
    <ol
      className={cn('grid gap-3', items.length > 1 && 'sm:grid-cols-2', items.length > 2 && 'xl:grid-cols-3')}
    >
      {items.map((s, i) => (
        <li key={i} className="flex flex-col gap-2 rounded-2xl border bg-surface p-4">
          <span className="flex items-center gap-2.5">
            <Badge n={i + 1} className="bg-link/12 text-link" />
            <span className="text-[15px] font-bold break-words">{s.title}</span>
          </span>
          {s.detail ? (
            <p className="text-sm leading-6 break-words whitespace-pre-line text-foreground/80">{s.detail}</p>
          ) : null}
        </li>
      ))}
    </ol>
  )
}

/** Task: 순서 있는 단계. 넓은 화면은 가로 흐름(연결선), 좁은 화면이나 5개 이상은 세로 타임라인 */
function Tasks({ items }: { items: RequirementResponse['tasks'] }) {
  const horizontal = items.length <= 4
  return (
    <ol
      className={cn('grid', horizontal && 'lg:grid-cols-[repeat(var(--steps),minmax(0,1fr))] lg:gap-4')}
      style={horizontal ? ({ '--steps': items.length } as CSSProperties) : undefined}
    >
      {items.map((task, i) => {
        const last = i === items.length - 1
        return (
          <li
            key={i}
            className={cn(
              'relative grid grid-cols-[1.75rem_minmax(0,1fr)] gap-x-3 pb-5 last:pb-0',
              horizontal && 'lg:flex lg:flex-col lg:gap-3 lg:pb-0',
            )}
          >
            {last ? null : (
              <span
                aria-hidden
                className={cn(
                  'absolute top-8 bottom-1 left-[0.8125rem] w-px bg-link/25',
                  horizontal && 'lg:hidden',
                )}
              />
            )}
            <span className="flex items-center gap-2">
              <Badge n={i + 1} className="bg-link text-white" />
              {!last && horizontal ? (
                <span aria-hidden className="hidden h-px flex-1 bg-link/25 lg:block" />
              ) : null}
            </span>
            <span className="flex min-w-0 flex-col gap-1 pt-0.5 lg:pt-0">
              <span className="text-[15px] font-bold break-words">{task.title}</span>
              {task.detail ? (
                <span className="text-sm leading-6 break-words whitespace-pre-line text-foreground/80">
                  {task.detail}
                </span>
              ) : null}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

/** 위험 → 대응 쌍 */
function Risks({ items }: { items: RequirementResponse['risks'] }) {
  const t = useTranslations('principles.body.response')
  return (
    <ul className="flex flex-col gap-2">
      {items.map((r, i) => (
        <li
          key={i}
          className="grid items-stretch gap-2 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:gap-3"
        >
          <span className="flex items-start gap-2.5 rounded-xl border-l-2 border-st-needs/70 bg-st-needs/10 p-3.5">
            <TriangleAlert aria-hidden strokeWidth={2} className="mt-1 size-4 shrink-0 text-st-needs" />
            <span className="min-w-0 text-sm leading-6 font-bold break-words">
              <span className="sr-only">{t('risk')}: </span>
              {r.risk || '-'}
            </span>
          </span>
          <ArrowRight
            aria-hidden
            strokeWidth={1.75}
            className="hidden size-4 self-center text-muted sm:block"
          />
          <span className="flex items-start gap-2.5 rounded-xl border-l-2 border-st-accepted/70 bg-st-accepted/10 p-3.5">
            <CircleCheck aria-hidden strokeWidth={2} className="mt-1 size-4 shrink-0 text-st-accepted" />
            <span className="min-w-0 text-sm leading-6 break-words whitespace-pre-line">
              <span className="sr-only">{t('mitigation')}: </span>
              {r.mitigation || '-'}
            </span>
          </span>
        </li>
      ))}
    </ul>
  )
}

/** 요구사항 원칙의 대응 전략(061). 065: 목표 배너, 전략 카드, Task 단계 흐름, 위험 → 대응 쌍 */
export function ResponseBody({ response }: { response: RequirementResponse }) {
  const t = useTranslations('principles.body.response')
  if (!hasResponse(response)) return <Empty label={t('empty')} />
  return (
    <div className="flex flex-col gap-7">
      {response.goal ? (
        <div className="relative overflow-hidden rounded-2xl border border-link/20 bg-gradient-to-r from-link/14 via-link/5 to-transparent p-5 sm:p-6">
          <span aria-hidden className="absolute inset-y-0 left-0 w-1 bg-link" />
          <p className="flex items-center gap-1.5 text-[11px] font-black tracking-[0.12em] text-link">
            <Target aria-hidden strokeWidth={2} className="size-3.5" />
            {t('goal')}
          </p>
          <p className="mt-2 text-[1.125rem] leading-[1.55] font-bold text-balance break-keep sm:text-[1.25rem]">
            {response.goal}
          </p>
        </div>
      ) : null}
      <Block title={t('strategies')} icon={Flag} count={response.strategies.length}>
        <Strategies items={response.strategies} />
      </Block>
      <Block title={t('tasks')} icon={ListTodo} count={response.tasks.length}>
        <Tasks items={response.tasks} />
      </Block>
      <Block title={t('risks')} icon={ShieldAlert} count={response.risks.length}>
        <Risks items={response.risks} />
      </Block>
    </div>
  )
}
