import { routes } from '@/shared/lib/routes'

export type QuickActionLabel =
  'advisorNew' | 'newPrinciple' | 'newBaseline' | 'newAdr' | 'newReview' | 'newCampaign'

export interface QuickAction {
  href: string
  label: QuickActionLabel
}

/** 머리 이미지의 바로 만들기: 권한이 있는 것만 */
export function quickActions(permissions: readonly string[], ai: boolean): QuickAction[] {
  const can = (p: string) => permissions.includes(p)
  const all: (QuickAction | false)[] = [
    ai && { href: routes.advisor.create(), label: 'advisorNew' },
    can('principle.create') && { href: routes.principles.create(), label: 'newPrinciple' },
    can('baseline.create') && { href: routes.baselines.create(), label: 'newBaseline' },
    (can('adr.create') || can('adr.propose')) && { href: routes.adrs.create(), label: 'newAdr' },
    can('review.create') && { href: routes.reviews.create(), label: 'newReview' },
    can('compliance.campaign.manage') && { href: routes.compliance.newCampaign(), label: 'newCampaign' },
  ]
  return all.filter((a): a is QuickAction => a !== false)
}
