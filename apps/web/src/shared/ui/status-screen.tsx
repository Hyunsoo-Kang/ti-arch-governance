import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'
import { DotSphere } from './motion/dot-sphere'

/**
 * 오류·접근 거부·없는 화면 공통 틀: 왼쪽 점 구(글자를 쓰는 애니메이션), 오른쪽 코드·제목·설명·다음 행동.
 * 좁은 화면에서는 위아래로 쌓인다.
 */
export function StatusScreen({
  sphereText,
  sphereLabel,
  eyebrow,
  title,
  lead,
  actions,
  detail,
  tone = 'info',
  fullHeight = false,
  alert = false,
}: {
  sphereText: string
  sphereLabel: string
  eyebrow: string
  title: string
  lead: string
  actions?: ReactNode
  detail?: ReactNode
  tone?: 'info' | 'danger'
  fullHeight?: boolean
  /** 접근 거부·오류처럼 바로 알려야 하면 화면 읽기 프로그램이 읽도록 알림으로 표시한다 */
  alert?: boolean
}) {
  return (
    <main
      className={cn(
        'relative isolate grid w-full place-items-center overflow-hidden px-4 py-12 sm:px-6 lg:px-8',
        fullHeight ? 'min-h-dvh' : 'min-h-[calc(100dvh-4rem)]',
      )}
    >
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-[radial-gradient(60%_55%_at_30%_45%,color-mix(in_oklab,var(--primary)_14%,transparent),transparent_70%)]"
      />
      <div className="grid w-full max-w-5xl items-center gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div
          className={cn(
            'mx-auto aspect-square w-full max-w-[420px]',
            tone === 'danger' ? 'text-st-rejected' : 'text-link',
          )}
        >
          <DotSphere text={sphereText} label={sphereLabel} />
        </div>
        <div role={alert ? 'alert' : undefined} className="flex flex-col gap-4">
          <p
            className={cn(
              'font-mono text-xs font-bold tracking-[0.3em]',
              tone === 'danger' ? 'text-st-rejected' : 'text-link',
            )}
          >
            {eyebrow}
          </p>
          <h1 className="text-3xl leading-tight font-black text-brand lg:text-4xl">{title}</h1>
          <p className="max-w-md text-sm leading-relaxed text-muted lg:text-base">{lead}</p>
          {actions ? <div className="mt-2 flex flex-wrap gap-2">{actions}</div> : null}
          {detail ? <div className="mt-4 text-xs text-muted">{detail}</div> : null}
        </div>
      </div>
    </main>
  )
}
