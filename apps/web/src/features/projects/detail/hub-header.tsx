import type { Schemas } from '@tig/api-client'
import { stagger } from '@/shared/ui/record'
import { HealthBadge, ProjectStatusBadge } from '../project-parts'
import { projectRefOf } from '@/shared/lib/project-ref'
import { HEAD_PILL } from './detail-styles'
import { HealthReasons } from './health-reasons'
import { PhaseStepper } from './phase-stepper'

export function HubHeader({
  project,
  health,
}: {
  project: Schemas['ProjectDto']
  health: Schemas['ProjectHealthDto']
}) {
  const closed = project.status === 'closed'
  return (
    <header className="m-fade-up flex flex-col gap-4" style={stagger(0)}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex h-6 items-center rounded-md bg-surface-2 px-2.5 font-mono text-xs font-bold">
          {projectRefOf(project)}
        </span>
        <ProjectStatusBadge status={project.status} className={HEAD_PILL} />
        {closed ? null : <HealthBadge level={health.level} className={HEAD_PILL} />}
      </div>
      <PhaseStepper phase={project.phase} closed={closed} />
      {closed ? null : <HealthReasons health={health} />}
    </header>
  )
}
