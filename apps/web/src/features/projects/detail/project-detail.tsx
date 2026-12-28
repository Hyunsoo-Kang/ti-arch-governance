'use client'

import type { Schemas } from '@tig/api-client'
import { ActivitySection } from './activity-section'
import { AiSection } from './ai-section'
import { ComplianceSection } from './compliance-section'
import { DecisionsSection } from './decisions-section'
import { DocumentsSection } from './documents-section'
import { PrinciplesSection } from './principles-section'
import { ProposalSection } from './proposal-section'
import { GatesSection } from './gates-section'
import { HubHeader } from './hub-header'
import { SidePanel } from './side-panel'
import { StackSection } from './stack-section'
import { TechSection } from './tech-section'

/**
 * 프로젝트 허브(012 US2): 머리(단계 진행·건강 이유) → 게이트 진행 → 문서(052) → 제안서(072) → 결정 → 기술 기준 적합성 → 운영 구성(045) → 컴플라이언스 → AI 권고 → 활동.
 * 옆 칸(고정): 개요·팀·관련 시스템·바로 하기. 비어 있는 절은 상자 없이 한 줄로 알린다.
 */
export function ProjectDetail({
  overview,
  canCreateAdr,
  canCreateReview,
}: {
  overview: Schemas['ProjectOverviewDto']
  canCreateAdr: boolean
  canCreateReview: boolean
}) {
  return (
    <div className="grid gap-8 px-4 pt-3 pb-16 sm:px-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:px-8">
      <article className="flex min-w-0 flex-col gap-9">
        <HubHeader project={overview.project} health={overview.health} />
        <GatesSection gates={overview.gates} findings={overview.findings} />
        <DocumentsSection projectId={overview.project.id} />
        <ProposalSection projectId={overview.project.id} />
        <DecisionsSection decisions={overview.decisions} project={overview.project} />
        <PrinciplesSection project={overview.project} />
        <TechSection technologies={overview.technologies} divisionName={overview.project.divisionName} />
        <StackSection project={overview.project} />
        <ComplianceSection compliance={overview.compliance} />
        <AiSection ai={overview.ai} />
        <ActivitySection activity={overview.activity} />
      </article>
      <SidePanel
        project={overview.project}
        period={overview.period}
        canCreateAdr={canCreateAdr}
        canCreateReview={canCreateReview}
      />
    </div>
  )
}
