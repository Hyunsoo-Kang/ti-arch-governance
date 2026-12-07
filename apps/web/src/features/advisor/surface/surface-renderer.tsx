'use client'

import { useTranslations } from 'next-intl'
import { type ReactNode, useMemo } from 'react'
import { SectionPager } from '../section-pager'
import { STAGE_META } from '../stage-badge'
import { claimKeysIn, type ComponentName, type SurfaceNode, type SurfaceState } from './a2ui'
import { ClaimListView, DecisionListView, RemainingClaimsView, SimilarListView } from './components/claims'
import { DialView, HighlightView, ScopeNoteView, SummaryView } from './components/content'
import {
  ActionBarView,
  ButtonView,
  ColumnView,
  DividerView,
  RowView,
  SectionView,
  sectionTitleOf,
  TabsView,
} from './components/layout'
import { RiskTableView } from './components/risk'
import { AlternativesCompareView, TechVerdictTableView } from './components/tech'
import type { AdviceStage } from '../advice-sections'
import { type SurfaceActionHandler, type SurfaceEnv, SurfaceEnvContext, useSurface } from './context'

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

/** 바깥 구획마다 한 쪽. 구획이 아닌 것(버튼 줄 등)은 쪽 아래에 늘 보인다 */
function PagedRoot({ root }: { root: SurfaceNode }) {
  const t = useTranslations('advisor.surface')
  const { data, sectionIndex, stage, render } = useSurface()
  const pages = root.children
    .filter((c) => sectionIndex.has(c.id))
    .map((c) => ({
      id: c.id,
      title: sectionTitleOf(c, data, t),
      count: claimKeysIn(c).length || undefined,
      content: render(c),
    }))
  const rest = root.children.filter((c) => !sectionIndex.has(c.id))
  return (
    <>
      <SectionPager pages={pages} tone={STAGE_META[stage].text} />
      {rest.map((c) => render(c))}
    </>
  )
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
  paged = false,
}: {
  surface: SurfaceState
  /** 바깥 구획을 한 쪽씩 넘겨 본다(047) */
  paged?: boolean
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
  const root = surface.tree
  const pageable =
    paged && root.component.component === 'Column' && root.children.some((c) => env.sectionIndex.has(c.id))
  return (
    <SurfaceEnvContext.Provider value={env}>
      <div className="flex min-w-0 flex-col gap-10" data-surface={surface.surfaceId}>
        {pageable ? <PagedRoot root={root} /> : <NodeView node={root} />}
      </div>
    </SurfaceEnvContext.Provider>
  )
}
