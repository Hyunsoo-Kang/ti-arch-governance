'use client'

import { type ReactNode, useMemo } from 'react'
import type { ComponentName, SurfaceNode, SurfaceState } from './a2ui'
import { ClaimListView, DecisionListView, RemainingClaimsView, SimilarListView } from './components/claims'
import { DialView, HighlightView, ScopeNoteView, SummaryView } from './components/content'
import {
  ActionBarView,
  ButtonView,
  ColumnView,
  DividerView,
  RowView,
  SectionView,
  TabsView,
} from './components/layout'
import { RiskTableView } from './components/risk'
import { AlternativesCompareView, TechVerdictTableView } from './components/tech'
import type { AdviceStage } from '../advice-sections'
import { type SurfaceActionHandler, type SurfaceEnv, SurfaceEnvContext } from './context'

const VIEWS: Record<ComponentName, (props: { node: SurfaceNode }) => ReactNode> = {
  Column: ColumnView,
  Row: RowView,
  Tabs: TabsView,
  Section: SectionView,
  Summary: SummaryView,
  ScopeNote: ScopeNoteView,
  VerifiedDial: DialView,
  ClaimList: ClaimListView,
  TechVerdictTable: TechVerdictTableView,
  AlternativesCompare: AlternativesCompareView,
  DecisionList: DecisionListView,
  SimilarList: SimilarListView,
  RiskTable: RiskTableView,
  Highlight: HighlightView,
  ActionBar: ActionBarView,
  Button: ButtonView,
  Divider: DividerView,
  RemainingClaims: RemainingClaimsView,
}

function NodeView({ node }: { node: SurfaceNode }) {
  // buildTree가 모르는 컴포넌트를 이미 걸렀다
  const View = VIEWS[node.component.component]
  return <View node={node} />
}

/** 다른 Section 안에 있지 않은 Section에 순번을 매긴다(읽기 순서 = 배치 순서) */
function outerSections(tree: SurfaceNode | null): Map<string, number> {
  const index = new Map<string, number>()
  const walk = (node: SurfaceNode, inSection: boolean) => {
    const isSection = node.component.component === 'Section'
    if (isSection && !inSection) index.set(node.id, index.size)
    node.children.forEach((child) => walk(child, inSection || isSection))
  }
  if (tree) walk(tree, false)
  return index
}

/**
 * A2UI v1.0 거버넌스 카탈로그 렌더러(009 research R2, 자체 구현). 내용은 검증된 데이터 모델에서만 읽고,
 * 버튼은 `onAction`으로 호스트의 사람 확인 흐름에 넘긴다(서버로 action을 보내지 않음, R7).
 */
export function SurfaceRenderer({
  surface,
  stage = 'rfp',
  requestId = '',
  onAction,
  attachmentName,
}: {
  surface: SurfaceState
  stage?: AdviceStage
  requestId?: string
  onAction: SurfaceActionHandler
  attachmentName?: (id: string) => string
}) {
  const env = useMemo<SurfaceEnv>(
    () => ({
      data: surface.data,
      stage,
      requestId,
      onAction,
      attachmentName,
      render: (node) => <NodeView key={node.id} node={node} />,
      sectionIndex: outerSections(surface.tree),
    }),
    [surface, stage, requestId, onAction, attachmentName],
  )
  if (!surface.tree) return null
  return (
    <SurfaceEnvContext.Provider value={env}>
      <div className="flex min-w-0 flex-col gap-10" data-surface={surface.surfaceId}>
        <NodeView node={surface.tree} />
      </div>
    </SurfaceEnvContext.Provider>
  )
}
