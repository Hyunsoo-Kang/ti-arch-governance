import { Flag, ListTodo, ShieldAlert, Target } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { LucideIcon } from 'lucide-react'
import { hasResponse, type RequirementResponse } from './body-model'
import { Empty } from './body-parts'

function Rows({
  title,
  icon: Icon,
  rows,
}: {
  title: string
  icon: LucideIcon
  rows: { head: string; text: string }[]
}) {
  if (rows.length === 0) return null
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <h3 className="flex items-center gap-2 text-sm font-bold text-foreground">
        <Icon aria-hidden strokeWidth={1.75} className="size-4 text-link" />
        {title}
        <span className="text-xs font-medium text-muted tabular-nums">{rows.length}</span>
      </h3>
      <ol className="flex flex-col divide-y rounded-2xl border">
        {rows.map((row, i) => (
          <li key={i} className="grid gap-1 p-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:gap-4">
            <span className="text-[15px] font-bold break-words">{row.head}</span>
            <span className="text-sm leading-6 break-words whitespace-pre-line text-foreground/85">
              {row.text}
            </span>
          </li>
        ))}
      </ol>
    </div>
  )
}

/** 요구사항 원칙의 대응 전략(061): 목표, 전략, Task, 위험과 대응 */
export function ResponseBody({ response }: { response: RequirementResponse }) {
  const t = useTranslations('principles.body.response')
  if (!hasResponse(response)) return <Empty label={t('empty')} />
  return (
    <div className="flex flex-col gap-6">
      {response.goal ? (
        <p className="flex items-start gap-3 rounded-2xl bg-surface p-5 text-[17px] leading-7 font-bold break-keep">
          <Target aria-hidden strokeWidth={1.75} className="mt-1 size-5 shrink-0 text-link" />
          <span>
            <span className="sr-only">{t('goal')}: </span>
            {response.goal}
          </span>
        </p>
      ) : null}
      <Rows
        title={t('strategies')}
        icon={Flag}
        rows={response.strategies.map((r) => ({ head: r.title, text: r.detail }))}
      />
      <Rows
        title={t('tasks')}
        icon={ListTodo}
        rows={response.tasks.map((r) => ({ head: r.title, text: r.detail }))}
      />
      <Rows
        title={t('risks')}
        icon={ShieldAlert}
        rows={response.risks.map((r) => ({ head: r.risk, text: r.mitigation }))}
      />
    </div>
  )
}
