'use client'

import { useQuery } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { useTranslations } from 'next-intl'
import type { ReactNode } from 'react'
import { QueryError } from '@/shared/ui/query-error'
import { advisorQueries } from '../queries'
import { RequestHeader } from '../request-header'
import { isRunning } from '../request-status'
import { ResearchLive } from '../research-live'
import { ScopeConfirm } from '../scope-confirm'
import type { DivisionOption } from '../types'
import { ProposalView } from '../proposal/proposal-view'
import { AdviceView } from './advice-view'
import { Canceled, Failed } from './request-outcome'
import { DocPreview } from './doc-preview'
import { Requirement } from './requirement-panel'

type AiRequest = Schemas['AiRequestDto']

/** 요청 화면(FR-027): 진행 중이면 폴링, 진행 단계, 범위 확인, 결과·실패 */
export function RequestView({ initial, divisions }: { initial: AiRequest; divisions: DivisionOption[] }) {
  const t = useTranslations('advisor.request')
  const request = useQuery({ ...advisorQueries.request(initial.id), initialData: initial })
  const r = request.data
  const side = <Requirement request={r} defaultOpen />
  // 조사 중·범위 확인 중에는 만들어질 문서 뼈대를 먼저 보인다 — 사전영업 브리프와 RFP 권고서가 여기서부터 갈린다(047)
  const pendingSide = (
    <div className="flex flex-col gap-6">
      <DocPreview stage={r.stage} active={isRunning(r.status)} />
      <Requirement request={r} defaultOpen={false} />
    </div>
  )
  return (
    <div className="flex flex-col gap-6 px-4 pb-16 sm:px-6 lg:px-8">
      <RequestHeader request={r} divisions={divisions} />
      {/* 폴링이 실패하면 처음 받은 상태가 그대로 멈춰 보이므로 알린다 */}
      <QueryError query={request} compact />
      <p className="sr-only" aria-live="polite">
        {t(`status.${r.status}`)}
      </p>
      {isRunning(r.status) ? <TwoColumn main={<ResearchLive request={r} />} side={pendingSide} /> : null}
      {r.status === 'awaiting_scope' ? (
        <TwoColumn main={<ScopeConfirm request={r} divisions={divisions} />} side={pendingSide} />
      ) : null}
      {r.status === 'failed' ? <TwoColumn main={<Failed request={r} />} side={side} /> : null}
      {r.status === 'canceled' ? <TwoColumn main={<Canceled />} side={side} /> : null}
      {r.status === 'completed' && r.kind === 'proposal' ? <ProposalView requestId={r.id} /> : null}
      {r.status === 'completed' && r.advice ? <AdviceView request={r} advice={r.advice} /> : null}
      {r.status === 'completed' && r.kind !== 'proposal' ? (
        <Requirement request={r} defaultOpen={!r.advice} />
      ) : null}
    </div>
  )
}

function TwoColumn({ main, side }: { main: ReactNode; side: ReactNode }) {
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,24rem)]">
      <div className="min-w-0">{main}</div>
      <div className="min-w-0 lg:sticky lg:top-20">{side}</div>
    </div>
  )
}
