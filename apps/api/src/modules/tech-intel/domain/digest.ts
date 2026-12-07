import { type Severity, severityRank } from './intel.js'

export type Finding =
  | {
      kind: 'vuln'
      technologyId: string
      technology: string
      version: string
      osvId: string
      cve: string | null
      severity: Severity | null
      summary: string
      /** 이 버전을 실제로 쓰는 시스템(045). 기준선 최소 버전에서만 나왔으면 빈 배열 */
      systems: string[]
    }
  | {
      kind: 'eol'
      technologyId: string
      technology: string
      version: string
      cycle: string
      eolFrom: string | null
      state: 'eol' | 'soon'
      systems: string[]
    }
  | {
      /** 045: 시스템에 깔린 버전이 그 부문 기준선에서 금지·퇴출 예정 */
      kind: 'baseline'
      technologyId: string
      technology: string
      version: string
      level: 'prohibited' | 'sunset'
      /** 예: BSL-TA-0001@v1 #4 */
      citation: string
      /** 예: 12 이하 */
      versionLabel: string
      sunsetOn: string | null
      systemId: string
      system: string
    }
  | {
      kind: 'release'
      technologyId: string
      technology: string
      latest: string
      date: string | null
      previous: string
    }

/** 같은 소식을 두 번 보내지 않게 기록하는 열쇠 */
export function findingKey(f: Finding): string {
  switch (f.kind) {
    case 'vuln':
      return `${f.version}:${f.osvId}`
    case 'eol':
      return `${f.cycle}:${f.state}`
    case 'release':
      return f.latest
    case 'baseline':
      return `${f.systemId}:${f.version}:${f.level}`
  }
}

const SECTION_LIMIT = 8
const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const SYSTEMS_SHOWN = 3
/** 영향받는 시스템 한 줄(3개까지, 나머지는 수) */
function affected(systems: readonly string[]): string {
  if (systems.length === 0) return ''
  const shown = systems.slice(0, SYSTEMS_SHOWN).map(esc).join(', ')
  const rest = systems.length - SYSTEMS_SHOWN
  return `<br><font color="#1a73e8">사용 중: ${shown}${rest > 0 ? ` 외 ${rest}` : ''}</font>`
}
const SEVERITY_COLOR: Record<Severity, string> = {
  CRITICAL: '#b3261e',
  HIGH: '#d93025',
  MODERATE: '#e37400',
  LOW: '#5f6368',
}

interface Row {
  decoratedText: { topLabel: string; text: string; wrapText: true; startIcon: { knownIcon: string } }
}
const row = (icon: string, label: string, html: string): Row => ({
  decoratedText: { topLabel: label, text: html, wrapText: true, startIcon: { knownIcon: icon } },
})

function section(header: string, rows: Row[]) {
  const shown = rows.slice(0, SECTION_LIMIT)
  const rest = rows.length - shown.length
  return {
    header,
    collapsible: rows.length > 3,
    uncollapsibleWidgetsCount: 3,
    widgets: rest > 0 ? [...shown, { textParagraph: { text: `<i>외 ${rest}건</i>` } }] : shown,
  }
}

/** Google Chat 카드 한 장: 새 취약점(심각한 순) · 지원 종료 · 새 릴리스. 없는 묶음은 뺀다 */
export function digestCard(findings: readonly Finding[], input: { origin: string; today: string }) {
  const vulns = findings
    .filter((f): f is Extract<Finding, { kind: 'vuln' }> => f.kind === 'vuln')
    .sort((a, b) => severityRank(a.severity) - severityRank(b.severity))
  const eols = findings.filter((f): f is Extract<Finding, { kind: 'eol' }> => f.kind === 'eol')
  const releases = findings.filter((f): f is Extract<Finding, { kind: 'release' }> => f.kind === 'release')
  const violations = findings
    .filter((f): f is Extract<Finding, { kind: 'baseline' }> => f.kind === 'baseline')
    .sort((a, b) => (a.level === b.level ? 0 : a.level === 'prohibited' ? -1 : 1))

  const sections = []
  if (violations.length)
    sections.push(
      section(
        `🚫 기준선 위반 ${violations.length}건`,
        violations.map((v) =>
          row(
            'TICKET',
            `${v.system} · ${v.technology} ${v.version}`,
            (v.level === 'prohibited'
              ? `<font color="#d93025"><b>금지</b></font>`
              : `<font color="#e37400"><b>퇴출 예정</b></font>${v.sunsetOn ? ` · 기한 ${v.sunsetOn}` : ''}`) +
              ` · ${esc(v.versionLabel)} · ${esc(v.citation)}`,
          ),
        ),
      ),
    )
  if (vulns.length)
    sections.push(
      section(
        `🛡️ 새 취약점 ${vulns.length}건`,
        vulns.map((v) => {
          const sev = v.severity
            ? `<font color="${SEVERITY_COLOR[v.severity]}"><b>${v.severity}</b></font> · `
            : ''
          const id = v.cve ?? v.osvId
          return row(
            'BOOKMARK',
            `${v.technology} ${v.version}`,
            `${sev}<a href="https://osv.dev/vulnerability/${encodeURIComponent(v.osvId)}">${esc(id)}</a> ${esc(v.summary)}${affected(v.systems)}`,
          )
        }),
      ),
    )
  if (eols.length)
    sections.push(
      section(
        `⏳ 지원 종료 ${eols.length}건`,
        eols.map((e) =>
          row(
            'CLOCK',
            `${e.technology} ${e.version} (${e.cycle} 주기)`,
            (e.state === 'eol'
              ? `<font color="#d93025"><b>지원 종료됨</b></font>${e.eolFrom ? ` · ${e.eolFrom}` : ''}`
              : `<font color="#e37400"><b>곧 종료</b></font> · ${e.eolFrom ?? ''}`) + affected(e.systems),
          ),
        ),
      ),
    )
  if (releases.length)
    sections.push(
      section(
        `🚀 새 릴리스 ${releases.length}건`,
        releases.map((r) =>
          row(
            'STAR',
            r.technology,
            `<b>${esc(r.latest)}</b> ← ${esc(r.previous)}${r.date ? ` · ${r.date}` : ''}`,
          ),
        ),
      ),
    )
  sections.push({
    widgets: [
      {
        buttonList: {
          buttons: [
            { text: '기술 기준표 열기', onClick: { openLink: { url: `${input.origin}/baselines/radar` } } },
          ],
        },
      },
    ],
  })

  const summary = [
    violations.length ? `기준선 위반 ${violations.length}` : '',
    vulns.length ? `취약점 ${vulns.length}` : '',
    eols.length ? `지원 종료 ${eols.length}` : '',
    releases.length ? `릴리스 ${releases.length}` : '',
  ]
    .filter(Boolean)
    .join(' · ')
  return {
    fallbackText: `기술 동향 ${input.today}: ${summary}`,
    cardsV2: [
      {
        cardId: `tech-intel-${input.today}`,
        card: {
          header: {
            title: '기술 동향',
            subtitle: `${input.today} · ${summary}`,
            imageUrl: `${input.origin}/bot/tech-radar.png`,
            imageType: 'CIRCLE',
          },
          sections,
        },
      },
    ],
  }
}
