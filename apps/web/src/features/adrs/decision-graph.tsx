'use client'

import type { Schemas } from '@tig/api-client'
import { EyeOff, Landmark, Layers, Network, Table2 } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { cn } from '@/shared/lib/cn'
const VIEWS = ['diagram', 'table'] as const
const EDGE_KINDS = ['supersedes', 'grounds', 'shares-technology'] as const

type Graph = Schemas['AdrGraphDto']
type Node = Schemas['AdrGraphNodeDto']
type EdgeKind = Schemas['AdrGraphEdgeDto']['kind']

const CARD_W = 248
const CARD_H = 68
const GAP_Y = 20
const GAP_X = 96
const PAD = 16

const EDGE_TONE: Record<EdgeKind, string> = {
  supersedes: 'var(--st-superseded)',
  grounds: 'var(--primary)',
  'shares-technology': 'var(--muted)',
}

/** 노드가 가리키는 화면 주소. 기준선 항목 인용은 그 기준선 버전의 항목으로 간다 */
function hrefOf(node: Node): string | null {
  if (!node.accessible) return null
  if (node.kind === 'adr') return `/adrs/${node.id}`
  const match = /^([A-Z]+-[A-Z]+-\d+)@v(\d+)(?: #(\d+))?$/.exec(node.id)
  if (!match) return null
  const [, code, version, item] = match
  return node.kind === 'principle'
    ? `/principles/${code}?v=${version}`
    : `/baselines/${code}?v=${version}${item ? `#item-${item}` : ''}`
}

/**
 * 관계 보기(004 FR-026·FR-028, D12): 세로 3열(근거 | 대체 사슬 | 같은 기술)로 그리고, 같은 내용을 표로도 볼 수 있다.
 * 새 의존성 없이 카드(HTML)와 선(SVG)을 겹쳐 그린다.
 */
export function DecisionGraph({ graph }: { graph: Graph }) {
  const t = useTranslations('adrs.graph')
  const ts = useTranslations('adrs.status')
  const [view, setView] = useState<'diagram' | 'table'>('diagram')
  const focus = graph.nodes.find((n) => n.focus)
  const linked = (kind: EdgeKind) =>
    new Set(graph.edges.filter((e) => e.kind === kind).flatMap((e) => [e.from, e.to]))
  const supersedeNodes = linked('supersedes')
  const related = new Set(graph.edges.filter((e) => e.kind === 'shares-technology').map((e) => e.to))
  const columns: Node[][] = [
    graph.nodes.filter((n) => n.kind !== 'adr'),
    // 대체 사슬: 새 결정이 위로(코드가 클수록 나중에 만든 ADR)
    graph.nodes
      .filter((n) => n.kind === 'adr' && (n.focus || supersedeNodes.has(n.id)))
      .sort((a, b) => b.id.localeCompare(a.id)),
    graph.nodes.filter((n) => n.kind === 'adr' && related.has(n.id) && !n.focus),
  ]
  const position = new Map<string, { x: number; y: number }>()
  columns.forEach((nodes, column) =>
    nodes.forEach((node, row) =>
      position.set(node.id, { x: PAD + column * (CARD_W + GAP_X), y: PAD + 28 + row * (CARD_H + GAP_Y) }),
    ),
  )
  const width = PAD * 2 + CARD_W * 3 + GAP_X * 2
  const height = PAD * 2 + 28 + Math.max(1, ...columns.map((c) => c.length)) * (CARD_H + GAP_Y)
  const titleOf = (id: string) => {
    const node = graph.nodes.find((n) => n.id === id)
    return node?.accessible ? `${id} ${node.title ?? ''}`.trim() : t('hidden')
  }
  const statusLabel = (node: Node) =>
    node.kind === 'adr' && node.status && ts.has(node.status as 'draft')
      ? ts(node.status as 'draft')
      : node.status

  const path = (from: string, to: string, kind: EdgeKind) => {
    const a = position.get(from)
    const b = position.get(to)
    if (!a || !b) return null
    if (kind === 'supersedes' && a.x === b.x) {
      // 같은 열(대체 사슬): 카드 오른쪽으로 둥글게 돌아 잇는다
      const x = a.x + CARD_W
      const y1 = a.y + CARD_H / 2
      const y2 = b.y + CARD_H / 2
      const bend = 28 + Math.abs(y2 - y1) / 8
      return `M ${x} ${y1} C ${x + bend} ${y1}, ${x + bend} ${y2}, ${x + 4} ${y2}`
    }
    const leftToRight = a.x < b.x
    const x1 = leftToRight ? a.x + CARD_W : a.x
    const x2 = leftToRight ? b.x - 4 : b.x + CARD_W + 4
    const y1 = a.y + CARD_H / 2
    const y2 = b.y + CARD_H / 2
    const mid = (x1 + x2) / 2
    return `M ${x1} ${y1} C ${mid} ${y1}, ${mid} ${y2}, ${x2} ${y2}`
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted" aria-label={t('legend')}>
          {EDGE_KINDS.map((kind) => (
            <li key={kind} className="inline-flex items-center gap-1.5">
              <svg aria-hidden width="22" height="8">
                <line
                  x1="1"
                  y1="4"
                  x2="21"
                  y2="4"
                  stroke={EDGE_TONE[kind]}
                  strokeWidth="2"
                  strokeDasharray={kind === 'shares-technology' ? '4 3' : undefined}
                />
              </svg>
              {t(`kind.${kind}`)}
            </li>
          ))}
        </ul>
        <div role="radiogroup" aria-label={t('view')} className="flex rounded-full border bg-surface p-0.5">
          {VIEWS.map((v) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={view === v}
              onClick={() => setView(v)}
              className={cn(
                'inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-bold transition-colors',
                view === v ? 'bg-action text-white' : 'text-muted hover:text-foreground',
              )}
            >
              {v === 'diagram' ? (
                <Network aria-hidden className="size-3.5" />
              ) : (
                <Table2 aria-hidden className="size-3.5" />
              )}
              {t(v)}
            </button>
          ))}
        </div>
      </div>

      {view === 'diagram' ? (
        <div className="overflow-x-auto rounded-2xl border bg-background">
          <div className="relative" style={{ width, height }}>
            {[t('grounds'), t('chain'), t('related')].map((label, column) => (
              <p
                key={label}
                className="absolute text-xs font-bold tracking-wide text-muted"
                style={{ left: PAD + column * (CARD_W + GAP_X), top: PAD }}
              >
                {label}
              </p>
            ))}
            {columns.map((nodes, column) =>
              nodes.length === 0 ? (
                <p
                  key={`empty-${column}`}
                  className="absolute flex items-center justify-center rounded-xl border border-dashed text-xs text-muted"
                  style={{
                    left: PAD + column * (CARD_W + GAP_X),
                    top: PAD + 28,
                    width: CARD_W,
                    height: CARD_H,
                  }}
                >
                  {t('none')}
                </p>
              ) : null,
            )}
            <svg aria-hidden className="pointer-events-none absolute inset-0" width={width} height={height}>
              <defs>
                {(Object.keys(EDGE_TONE) as EdgeKind[]).map((kind) => (
                  <marker
                    key={kind}
                    id={`arrow-${kind}`}
                    viewBox="0 0 8 8"
                    refX="7"
                    refY="4"
                    markerWidth="7"
                    markerHeight="7"
                    orient="auto-start-reverse"
                  >
                    <path d="M0,0 L8,4 L0,8 z" fill={EDGE_TONE[kind]} />
                  </marker>
                ))}
              </defs>
              {graph.edges.map((edge) => {
                const d = path(edge.from, edge.to, edge.kind)
                return d ? (
                  <path
                    key={`${edge.from}-${edge.to}-${edge.kind}`}
                    d={d}
                    fill="none"
                    stroke={EDGE_TONE[edge.kind]}
                    strokeWidth="2"
                    strokeDasharray={edge.kind === 'shares-technology' ? '5 4' : undefined}
                    markerEnd={`url(#arrow-${edge.kind})`}
                    opacity={0.85}
                  />
                ) : null
              })}
            </svg>
            {graph.nodes.map((node) => {
              const at = position.get(node.id)
              if (!at) return null
              const href = hrefOf(node)
              const Icon =
                node.kind === 'principle' ? Landmark : node.kind === 'baseline-item' ? Layers : null
              const body = (
                <>
                  <span className="flex items-center gap-1.5 font-mono text-[11px] font-bold text-muted">
                    {Icon ? <Icon aria-hidden className="size-3.5" /> : null}
                    <span className="truncate">{node.id}</span>
                  </span>
                  {node.accessible ? (
                    <span className="mt-1 flex items-center gap-2">
                      <span className="min-w-0 flex-1 truncate text-[13px] font-bold">{node.title}</span>
                      {node.status ? (
                        <span className="shrink-0 text-[11px] font-medium text-muted">
                          {statusLabel(node)}
                        </span>
                      ) : null}
                    </span>
                  ) : (
                    <span className="mt-1 inline-flex items-center gap-1 text-xs text-muted italic">
                      <EyeOff aria-hidden className="size-3.5" />
                      {t('hidden')}
                    </span>
                  )}
                </>
              )
              const className = cn(
                'absolute flex flex-col justify-center rounded-xl border bg-surface px-3 shadow-sm transition-colors',
                node.focus && 'border-primary bg-primary/8 ring-2 ring-primary/30',
                href &&
                  'hover:border-primary focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
              )
              const style = { left: at.x, top: at.y, width: CARD_W, height: CARD_H }
              return href && !node.focus ? (
                <Link key={node.id} href={href} className={className} style={style}>
                  {body}
                </Link>
              ) : (
                <div
                  key={node.id}
                  className={className}
                  style={style}
                  aria-current={node.focus ? 'page' : undefined}
                >
                  {body}
                </div>
              )
            })}
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border bg-background">
          <table className="w-full table-fixed text-[13px]">
            <caption className="sr-only">{t('title')}</caption>
            <thead className="border-b bg-surface text-left text-xs text-muted">
              <tr className="h-11">
                <th scope="col" className="px-4 font-medium">
                  {t('col.from')}
                </th>
                <th scope="col" className="w-32 px-4 font-medium">
                  {t('col.relation')}
                </th>
                <th scope="col" className="px-4 font-medium">
                  {t('col.to')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {graph.edges.map((edge) => (
                <tr key={`${edge.from}-${edge.to}-${edge.kind}`} className="h-12">
                  <td className="truncate px-4">{titleOf(edge.from)}</td>
                  <td className="px-4 text-xs font-bold text-muted">{t(`kind.${edge.kind}`)}</td>
                  <td className="truncate px-4">{titleOf(edge.to)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {graph.edges.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted">{t('empty')}</p>
          ) : null}
        </div>
      )}
      {focus && graph.edges.length === 0 && view === 'diagram' ? (
        <p className="text-sm text-muted">{t('empty')}</p>
      ) : null}
    </div>
  )
}
