import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { PROJECT_PHASES, type ProjectPhase } from '../project-filters'
import { phaseIndex, phaseLinePct, stepState } from './detail-model'

/** 일곱 단계 진행: 지난 단계는 채우고, 지금 단계는 점이 커지며, 연결선이 지금 단계까지 자란다 */
export function PhaseStepper({ phase, closed }: { phase: ProjectPhase; closed: boolean }) {
  const t = useTranslations('projects')
  const at = phaseIndex(phase)
  return (
    <section aria-labelledby="phase-title" className="flex flex-col gap-2">
      <h2 id="phase-title" className="text-[11px] font-bold tracking-wide text-muted">
        {t('detail.phaseTrack')}
      </h2>
      <ol className="relative grid grid-cols-7">
        <span
          aria-hidden
          className="absolute top-[9px] right-[7%] left-[7%] h-0.5 rounded-full bg-surface-2"
        />
        <span
          aria-hidden
          className={cn(
            'm-grow-x absolute top-[9px] left-[7%] h-0.5 rounded-full',
            closed ? 'bg-muted' : 'bg-primary',
          )}
          style={{ width: `${phaseLinePct(at)}%` }}
        />
        {PROJECT_PHASES.map((p, i) => {
          const state = stepState(i, at)
          return (
            <li
              key={p}
              aria-current={state === 'current' ? 'step' : undefined}
              className="relative flex flex-col items-center gap-1.5 text-center"
            >
              <span
                aria-hidden
                className={cn(
                  'grid size-5 place-items-center rounded-full ring-4 ring-background transition-transform',
                  state === 'done' && (closed ? 'bg-muted/60' : 'bg-primary/60'),
                  state === 'current' && (closed ? 'bg-muted' : 'scale-110 bg-primary'),
                  state === 'next' && 'bg-surface-2',
                )}
              >
                {state === 'current' ? <span className="size-2 rounded-full bg-background" /> : null}
              </span>
              <span
                className={cn(
                  'text-[11px] break-keep sm:text-xs',
                  state === 'current' ? 'font-black text-foreground' : 'text-muted',
                )}
              >
                {t(`phase.${p}`)}
                {state === 'current' ? <span className="sr-only">{t('detail.currentPhase')}</span> : null}
              </span>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
