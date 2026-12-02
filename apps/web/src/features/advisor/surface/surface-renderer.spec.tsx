import { NextIntlClientProvider } from 'next-intl'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import messages from '@/messages/ko.json'
import {
  type AdviceSurface,
  buildSurface,
  CATALOG_ID,
  type SurfaceClaim,
  type SurfaceComponent,
} from './a2ui'
import { SurfaceRenderer } from './surface-renderer'

const claim = (
  key: string,
  section: SurfaceClaim['section'],
  extra: Partial<SurfaceClaim> = {},
): SurfaceClaim => ({
  key,
  section,
  statement: `${key} 주장`,
  rationale: `${key} 이유`,
  confidence: 'medium',
  conflict: false,
  citations: [
    { ref: 'BSL-TA-0003@v2 #7', verdict: 'verified', currentVersionNo: null, title: '기준선', support: null },
  ],
  removedCount: 0,
  changedSince: false,
  sourceRefs: [],
  grounded: true,
  support: null,
  ...extra,
})

const claims = {
  'P-1': claim('P-1', 'principles'),
  'T-1': claim('T-1', 'technologies', {
    stance: 'avoid',
    technology: { id: null, name: 'CentOS' },
    baselineVerdict: { status: 'forbidden', item: 'BSL-TA-0003@v2 #7' },
    conflict: true,
  }),
  'T-2': claim('T-2', 'technologies', {
    stance: 'recommend',
    technology: { id: null, name: 'RHEL' },
    baselineVerdict: { status: 'standard', item: null },
  }),
  'D-1': claim('D-1', 'decisions'),
  'S-1': claim('S-1', 'similar', { grounded: false, citations: [] }),
  'R-1': claim('R-1', 'risks'),
  'R-2': claim('R-2', 'risks', { statement: '야간 배치 창이 충분한가?' }),
}

const components: SurfaceComponent[] = [
  { id: 'root', component: 'Column', children: ['top', 'tech', 'tabs', 'rest', 'bar'] },
  { id: 'top', component: 'Section', title: '요약', child: 'topRow' },
  { id: 'topRow', component: 'Row', children: ['sum', 'dial'] },
  { id: 'sum', component: 'Summary', text: { '@path': '/summary' } },
  { id: 'dial', component: 'VerifiedDial', stats: { '@path': '/stats' } },
  { id: 'tech', component: 'Section', title: '', emphasis: 'primary', tone: 'danger', child: 'techCol' },
  { id: 'techCol', component: 'Column', children: ['table', 'alt', 'hl'] },
  { id: 'table', component: 'TechVerdictTable', claims: ['T-2'] },
  { id: 'alt', component: 'AlternativesCompare', claims: ['T-1'] },
  { id: 'hl', component: 'Highlight', text: '먼저 볼 것', claim: 'P-1', tone: 'warning' },
  {
    id: 'tabs',
    component: 'Tabs',
    tabs: [
      { title: '결정', child: 'decS' },
      { title: '리스크', child: 'riskS' },
    ],
  },
  { id: 'decS', component: 'Section', title: '참고', emphasis: 'subtle', child: 'dec' },
  { id: 'dec', component: 'DecisionList', claims: ['D-1'] },
  { id: 'riskS', component: 'Section', title: '위험', child: 'risk' },
  { id: 'risk', component: 'RiskTable', claims: ['R-1', 'R-2'], showQuestions: true },
  { id: 'rest', component: 'Section', title: '나머지 항목', child: 'remain' },
  { id: 'remain', component: 'RemainingClaims', claims: ['S-1'] },
  { id: 'bar', component: 'ActionBar', children: ['btn', 'div'] },
  {
    id: 'btn',
    component: 'Button',
    label: '',
    variant: 'primary',
    action: { event: { name: 'open_adr_draft', context: { claims: ['T-1'] } } },
  },
  { id: 'div', component: 'Divider' },
]

const surface: AdviceSurface = {
  catalogId: CATALOG_ID,
  catalogVersion: '1.0.0',
  fallback: false,
  fallbackReason: null,
  create: { version: '1.0', createSurface: { surfaceId: 'advice-1', catalogId: CATALOG_ID } },
  components: { version: '1.0', updateComponents: { surfaceId: 'advice-1', components } },
  data: {
    version: '1.0',
    updateDataModel: {
      surfaceId: 'advice-1',
      path: '/',
      value: {
        summary: '정산 배치는 표준 OS로 옮겨야 합니다.',
        scopeNote: null,
        stats: { total: 7, verified: 6, removed: 1, rate: 6 / 7 },
        claims,
      },
    },
  },
}

function html() {
  const state = buildSurface(surface)
  if (!state) throw new Error('surface')
  return renderToStaticMarkup(
    <NextIntlClientProvider locale="ko" messages={messages} timeZone="Asia/Seoul">
      <SurfaceRenderer surface={state} onAction={() => undefined} />
    </NextIntlClientProvider>,
  )
}

describe('SurfaceRenderer', () => {
  const out = html()

  it('모든 주장이 정확히 한 번 앵커를 가진다', () => {
    for (const key of Object.keys(claims)) {
      expect(out.split(`id="surface-claim-${key}"`)).toHaveLength(2)
    }
  })

  it('구획마다 제목이 있고, 빈 제목은 구역 기본 제목으로', () => {
    expect(out).toMatch(/<h2[^>]*>.*?요약<\/h2>/)
    expect(out).toContain('기술 판정')
    expect(out).toMatch(/<h3[^>]*>/)
  })

  it('판정은 글자로도, 대체 후보는 권장 기술', () => {
    expect(out).toContain('금지')
    expect(out).toContain('표준')
    expect(out).toContain('RHEL')
    expect(out).toContain('확인할 질문')
    expect(out).toContain('근거 없음')
  })

  it('버튼 글이 비면 기본 문구', () => {
    expect(out).toContain('ADR 초안 만들기')
    expect(out).toContain('role="tablist"')
  })
})
