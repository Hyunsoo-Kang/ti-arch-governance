import { CheckCircle2, FilePlus2, Lightbulb, PenLine, Send } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'

const STEPS = [
  { key: 'create', icon: FilePlus2 },
  { key: 'write', icon: PenLine },
  { key: 'review', icon: Send },
  { key: 'approve', icon: CheckCircle2 },
] as const

/**
 * 새 문서(원칙·기준선·ADR) 화면 공통 틀: 왼쪽 입력, 오른쪽 작성 흐름과 알아 둘 점.
 * 화면 전체 폭을 쓰고, 좁은 화면에서는 안내가 입력 아래로 내려간다.
 */
export function NewDocumentShell({ tips, children }: { tips: string[]; children: ReactNode }) {
  const t = useTranslations('newDocument')
  return (
    <div className="grid w-full items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="min-w-0">{children}</div>
      <aside className="flex flex-col gap-4">
        <section aria-labelledby="new-doc-flow" className="rounded-2xl border bg-surface p-5">
          <h2 id="new-doc-flow" className="text-sm font-black text-brand">
            {t('flow')}
          </h2>
          <ol className="mt-4 flex flex-col">
            {STEPS.map(({ key, icon: Icon }, index) => (
              <li key={key} className="relative flex gap-3 pb-5 last:pb-0">
                {index < STEPS.length - 1 ? (
                  <span aria-hidden className="absolute top-9 bottom-0 left-[17px] w-0.5 bg-border" />
                ) : null}
                <span
                  aria-hidden
                  className={cn(
                    'relative grid size-9 shrink-0 place-items-center rounded-full',
                    index === 0 ? 'bg-action text-white' : 'border bg-background text-muted',
                  )}
                >
                  <Icon className="size-4" />
                </span>
                <div className="min-w-0 pt-1">
                  <p className={cn('text-sm font-bold', index === 0 ? 'text-foreground' : 'text-muted')}>
                    {index + 1}. {t(`steps.${key}.title`)}
                    {index === 0 ? (
                      <span className="ml-1.5 text-xs font-bold text-link">{t('now')}</span>
                    ) : null}
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted">{t(`steps.${key}.body`)}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
        {tips.length > 0 ? (
          <section aria-labelledby="new-doc-tips" className="rounded-2xl border bg-surface p-5">
            <h2 id="new-doc-tips" className="flex items-center gap-1.5 text-sm font-black text-brand">
              <Lightbulb aria-hidden className="size-4 text-st-waiver" />
              {t('tips')}
            </h2>
            <ul className="mt-3 flex flex-col gap-2 text-xs leading-relaxed text-muted">
              {tips.map((tip) => (
                <li key={tip} className="flex gap-2">
                  <span aria-hidden className="mt-[7px] size-1 shrink-0 rounded-full bg-muted" />
                  {tip}
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </aside>
    </div>
  )
}
