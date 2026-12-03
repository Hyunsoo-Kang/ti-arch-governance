import type { Schemas } from '@tig/api-client'
import { routes, withQuery } from '@/shared/lib/routes'

type Project = Pick<Schemas['ProjectDto'], 'division' | 'code'>
type Signal = Schemas['HealthSignalDto']

export const projectKeyOf = (project: Project) => `${project.division}/${project.code}`

const leadingCode = (ref: string) => ref.split(' ')[0] ?? ref

export const projectRoutes = {
  decisions: (project: Project) => routes.adrs.list({ project: projectKeyOf(project), includeRetired: true }),
  newAdr: (project: Project) => withQuery('/adrs/new', { project: projectKeyOf(project) }),
  newReview: (project: Project, system?: { id: string; name: string }) =>
    withQuery('/reviews/new', {
      project: projectKeyOf(project),
      systemId: system?.id,
      systemName: system?.name,
    }),
  newAdvice: (project: Project) => withQuery('/advisor/new', { project: projectKeyOf(project) }),
  advice: (id: string) => `/advisor/${id}`,
  baselineOfCitation: (citation: string) => routes.baselines.detail(citation.split('@')[0] ?? citation),
}

export function signalRefHref(signal: Signal, ref: string): string | null {
  switch (signal.key) {
    case 'gate_overdue':
    case 'gate_due_soon':
      return '#gates-title'
    case 'prohibited_tech':
    case 'sunset_passed':
    case 'sunset_soon':
      return '#tech-title'
    case 'adr_needs_review':
      return routes.adrs.detail(ref)
    case 'noncompliant_assessment':
    case 'noncompliant_items':
    case 'action_overdue':
    case 'exception_expiring':
      return routes.compliance.detail(leadingCode(ref))
    case 'finding_overdue':
      return routes.reviews.detail(leadingCode(ref))
    case 'period_overrun':
      return null
    default: {
      const unknown: never = signal.key
      return unknown
    }
  }
}
