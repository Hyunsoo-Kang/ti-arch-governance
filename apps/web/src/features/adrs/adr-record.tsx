import type { Schemas } from '@tig/api-client'
import {
  AlertTriangle,
  ArrowRight,
  BookOpenCheck,
  Check,
  CheckCircle2,
  CircleDashed,
  Gauge,
  GitBranch,
  Landmark,
  type LucideIcon,
  Scale,
  ThumbsDown,
  ThumbsUp,
  X,
} from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import type { CSSProperties, ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'
import { Markdown } from '@/shared/ui/markdown/markdown'

type Version = Schemas['AdrVersionDto']
type Ground = Schemas['AdrGroundDto']

/** 차례로 드러나는 입장(가림막 방식이라 대비 검사에 걸리지 않는다. 동작 줄이기면 멈춘다) */
export const stagger = (i: number): CSSProperties => ({ ['--d' as string]: `${40 + i * 60}ms` })

export const LEVEL_TONE: Record<string, string> = {
  standard: 'text-st-accepted',
  allowed: 'text-link',
  sunset: 'text-st-needs',
  prohibited: 'text-st-rejected',
}

const AREA_TONE: Record<string, string> = {
  AA: 'bg-area-aa/12 text-area-aa',
  TA: 'bg-area-ta/12 text-area-ta',
  DA: 'bg-area-da/12 text-area-da',
}

/** 본문 절 머리: 아이콘 + 제목 + 보조 수치. 색 띠 없이 글자·아이콘으로 구분한다 */
export function SectionHead({
  id,
  icon: Icon,
  title,
  meta,
}: {
  id: string
  icon: LucideIcon
  title: string
  meta?: ReactNode
}) {
  return (
    <div className="flex items-baseline gap-2">
      <h2 id={id} className="flex items-center gap-2 text-base font-black text-brand">
        <Icon aria-hidden strokeWidth={2} className="size-4 shrink-0 self-center text-primary" />
        {title}
      </h2>
      {meta ? <span className="text-xs text-muted tabular-nums">{meta}</span> : null}
    </div>
  )
}

/** 결정 한눈에 보기 줄: 영역·범위·프로젝트·결정일·담당·버전 */
export function FactStrip({
  area,
  scope,
  project,
  decidedAt,
  owner,
  versions,
}: {
  area: string
  scope: string
  project: { id: string; code: string; name: string } | null
  decidedAt: string | null
  owner: ReactNode
  versions: ReactNode
}) {
  const t = useTranslations('adrs.detail')
  const rows: { key: string; label: string; value: ReactNode }[] = [
    {
      key: 'area',
      label: t('area'),
      value: (
        <span
          className={cn(
            'rounded-md px-1.5 py-0.5 font-mono text-xs font-black',
            AREA_TONE[area] ?? 'bg-surface-2',
          )}
        >
          {area}
        </span>
      ),
    },
    { key: 'scope', label: t('scope'), value: scope },
    ...(project
      ? [
          {
            key: 'project',
            label: t('project'),
            value: (
              <Link
                href={`/projects/${project.id}`}
                className="inline-flex items-center gap-1.5 hover:text-primary"
              >
                <span className="font-mono text-xs font-bold text-muted">{project.code}</span>
                {project.name}
              </Link>
            ),
          },
        ]
      : []),
    {
      key: 'decidedAt',
      label: t('decidedAt'),
      value: decidedAt ?? <span className="text-muted">{t('undecided')}</span>,
    },
    { key: 'owner', label: t('owner'), value: owner },
    { key: 'version', label: t('version'), value: versions },
  ]
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-3 rounded-2xl bg-surface px-4 py-3 text-sm sm:flex sm:flex-wrap sm:items-start sm:gap-y-2 sm:px-5">
      {rows.map((row) => (
        <div key={row.key} className="flex min-w-0 flex-col gap-1">
          <dt className="text-[11px] font-bold tracking-wide text-muted">{row.label}</dt>
          <dd className="min-w-0 font-medium break-keep">{row.value}</dd>
        </div>
      ))}
    </dl>
  )
}

/** 결정이 첫 문장: "대안 n · 이름", 이유, 판단 기준(동인) */
export function DecisionLead({ version }: { version: Version }) {
  const t = useTranslations('adrs.detail')
  const d = version.decision
  return (
    <section
      aria-labelledby="decision-title"
      className={cn(
        'm-fade-up relative overflow-hidden rounded-2xl p-5 sm:p-6',
        d ? 'bg-gradient-to-br from-st-accepted/16 via-st-accepted/8 to-surface' : 'bg-surface',
      )}
      style={stagger(0)}
    >
      <h2
        id="decision-title"
        className={cn(
          'flex items-center gap-2 text-xs font-black tracking-wide',
          d ? 'text-st-accepted' : 'text-muted',
        )}
      >
        {d ? (
          <CheckCircle2 aria-hidden className="size-4" />
        ) : (
          <CircleDashed aria-hidden className="size-4" />
        )}
        {t('decision')}
        {d ? (
          <span className="font-mono font-bold text-st-accepted/90">
            · {t('optionNo', { no: d.optionNo })}
          </span>
        ) : null}
      </h2>
      {d ? (
        <>
          <p className="mt-2 text-2xl leading-snug font-black text-foreground break-keep sm:text-[1.7rem]">
            {d.optionName}
          </p>
          {version.options.length > 1 ? (
            <p className="mt-1 text-xs text-muted">{t('optionsCount', { count: version.options.length })}</p>
          ) : null}
          {d.rationale.trim() ? (
            <div className="mt-4">
              <p className="text-[11px] font-bold tracking-wide text-muted">{t('rationale')}</p>
              <Markdown source={d.rationale} className="mt-1" />
            </div>
          ) : null}
        </>
      ) : (
        <p className="mt-2 text-sm text-muted">{t('noDecision')}</p>
      )}
      {version.drivers.length > 0 ? (
        <div className="mt-4 border-t border-foreground/8 pt-3">
          <p id="drivers-title" className="flex items-center gap-1.5 text-[11px] font-bold text-muted">
            <Gauge aria-hidden className="size-3.5" />
            {t('drivers')}
            <span className="tabular-nums">{version.drivers.length}</span>
          </p>
          <ol aria-labelledby="drivers-title" className="mt-2 flex flex-wrap gap-1.5">
            {version.drivers.map((driver, i) => (
              <li
                key={i}
                className="m-fade-up inline-flex items-center gap-1.5 rounded-full bg-background/80 py-1 pr-3 pl-1 text-sm font-medium shadow-[0_0_0_1px_var(--border)]"
                style={stagger(i + 2)}
              >
                <span className="grid size-5 place-items-center rounded-full bg-primary/12 font-mono text-[10px] font-black text-primary">
                  {i + 1}
                </span>
                {driver}
              </li>
            ))}
          </ol>
        </div>
      ) : null}
    </section>
  )
}

/** 대안 비교표: 줄 = 대안, 칸 = 장점/단점. 고른 대안은 옅은 초록 바탕과 "결정" 표지 */
export function OptionsMatrix({ version }: { version: Version }) {
  const t = useTranslations('adrs.detail')
  const chosen = version.decision?.optionNo
  const most = Math.max(0, ...version.options.map((o) => o.pros.length + o.cons.length))
  // 장단점을 하나도 적지 않았으면 빈 칸 대신 대안 이름만 줄로 보인다
  const matrix = most > 0
  return (
    <section aria-labelledby="options-title" className="m-fade-up flex flex-col gap-3" style={stagger(3)}>
      <SectionHead
        id="options-title"
        icon={Scale}
        title={t('options')}
        meta={version.options.length > 0 ? version.options.length : null}
      />
      {version.options.length === 0 ? (
        <p className="text-sm text-muted">{t('none')}</p>
      ) : (
        <div className="overflow-hidden rounded-2xl bg-surface">
          <div
            aria-hidden
            className={cn(
              'hidden grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_minmax(0,1fr)] gap-4 px-4 pt-3 pb-2 text-[11px] font-bold tracking-wide text-muted',
              matrix && 'md:grid',
            )}
          >
            <span>{t('option')}</span>
            <span className="flex items-center gap-1">
              <Check className="size-3.5 text-st-accepted" />
              {t('pros')}
            </span>
            <span className="flex items-center gap-1">
              <X className="size-3.5 text-st-rejected" />
              {t('cons')}
            </span>
          </div>
          <ol className="flex flex-col divide-y divide-border/70">
            {version.options.map((o, i) => {
              const on = o.no === chosen
              return (
                <li
                  key={o.no}
                  id={`option-${o.no}`}
                  className={cn(
                    'm-fade-up grid scroll-mt-24 gap-3 px-4',
                    matrix
                      ? 'grid-cols-2 py-4 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_minmax(0,1fr)] md:gap-4'
                      : 'py-3',
                    on && 'bg-st-accepted/10',
                  )}
                  style={stagger(i + 4)}
                >
                  <div className="col-span-2 flex min-w-0 flex-col gap-2 md:col-span-1">
                    <div className="flex items-start gap-2">
                      <span
                        className={cn(
                          'grid size-6 shrink-0 place-items-center rounded-full font-mono text-[11px] font-black tabular-nums',
                          on ? 'bg-st-accepted text-background' : 'bg-surface-2 text-muted',
                        )}
                      >
                        {o.no}
                      </span>
                      <p className="min-w-0 flex-1 pt-0.5 leading-snug font-bold break-keep">{o.name}</p>
                      {on ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-st-accepted/15 px-2 py-0.5 text-xs font-bold text-st-accepted">
                          <CheckCircle2 aria-hidden className="size-3.5" />
                          {t('chosen')}
                        </span>
                      ) : null}
                    </div>
                    {o.description.trim() ? (
                      <Markdown source={o.description} className="pl-8 text-sm text-muted" />
                    ) : null}
                    {matrix ? <Balance pros={o.pros.length} cons={o.cons.length} most={most} /> : null}
                  </div>
                  {matrix ? (
                    <>
                      <Lines label={t('pros')} lines={o.pros} icon={Check} tone="text-st-accepted" />
                      <Lines label={t('cons')} lines={o.cons} icon={X} tone="text-st-rejected" />
                    </>
                  ) : null}
                </li>
              )
            })}
          </ol>
        </div>
      )}
    </section>
  )
}

/** 장단점 수 막대: 길이 = 다룬 항목 수, 초록/빨강 비율 = 장점/단점 */
function Balance({ pros, cons, most }: { pros: number; cons: number; most: number }) {
  const t = useTranslations('adrs.detail')
  return (
    <div className="flex items-center gap-2 pl-8 text-[11px] text-muted tabular-nums">
      <span className="flex h-1.5 w-24 overflow-hidden rounded-full bg-surface-2" aria-hidden>
        <span className="m-grow-x h-full bg-st-accepted" style={{ width: `${(pros / most) * 100}%` }} />
        <span className="m-grow-x h-full bg-st-rejected" style={{ width: `${(cons / most) * 100}%` }} />
      </span>
      <span className="inline-flex items-center gap-2">
        <span className="sr-only">
          {t('prosCount', { count: pros })}, {t('consCount', { count: cons })}
        </span>
        <span aria-hidden className="inline-flex items-center gap-0.5 font-bold text-st-accepted">
          <Check strokeWidth={3} className="size-3" />
          {pros}
        </span>
        <span aria-hidden className="inline-flex items-center gap-0.5 font-bold text-st-rejected">
          <X strokeWidth={3} className="size-3" />
          {cons}
        </span>
      </span>
    </div>
  )
}

function Lines({
  label,
  lines,
  icon: Icon,
  tone,
}: {
  label: string
  lines: string[]
  icon: LucideIcon
  tone: string
}) {
  return (
    <div className="min-w-0">
      <p className="mb-1 text-[11px] font-bold text-muted md:sr-only">{label}</p>
      {lines.length === 0 ? (
        <p className="text-sm text-muted">—</p>
      ) : (
        <ul className="flex flex-col gap-1 text-sm">
          {lines.map((line, i) => (
            <li key={i} className="flex gap-2">
              <Icon aria-hidden strokeWidth={2.5} className={cn('mt-[3px] size-3.5 shrink-0', tone)} />
              <span className="min-w-0 break-keep">{line}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** 결과: 좋은 점·나쁜 점·위험 세 무리를 한 판에 나란히(카드 격자 대신 구분선) */
export function Consequences({ version }: { version: Version }) {
  const t = useTranslations('adrs')
  const groups = [
    {
      key: 'positive',
      icon: ThumbsUp,
      tone: 'text-st-accepted',
      dot: 'bg-st-accepted',
      lines: version.consequences.positive,
    },
    {
      key: 'negative',
      icon: ThumbsDown,
      tone: 'text-st-rejected',
      dot: 'bg-st-rejected',
      lines: version.consequences.negative,
    },
    {
      key: 'risks',
      icon: AlertTriangle,
      tone: 'text-st-needs',
      dot: 'bg-st-needs',
      lines: version.consequences.risks,
    },
  ] as const
  const total = groups.reduce((n, g) => n + g.lines.length, 0)
  if (total === 0) return null
  return (
    <section
      aria-labelledby="consequences-title"
      className="m-fade-up flex flex-col gap-3"
      style={stagger(5)}
    >
      <SectionHead id="consequences-title" icon={BookOpenCheck} title={t('detail.consequences')} />
      <div className="grid rounded-2xl bg-surface md:grid-cols-3 md:divide-x md:divide-border/70">
        {groups.map((g, gi) => {
          const Icon = g.icon
          return (
            <div
              key={g.key}
              className={cn(
                'flex min-w-0 flex-col gap-2 p-4',
                gi > 0 && 'border-t border-border/70 md:border-t-0',
              )}
            >
              <h3 className={cn('flex items-center gap-2 text-sm font-black', g.tone)}>
                <Icon aria-hidden className="size-4" />
                {t(`editor.consequences.${g.key}`)}
                <span className="ml-auto font-mono text-xs font-bold text-muted tabular-nums">
                  {g.lines.length}
                </span>
              </h3>
              {g.lines.length === 0 ? (
                <p aria-hidden className="hidden text-sm text-muted md:block">
                  —
                </p>
              ) : (
                <ul className="flex flex-col gap-1.5 text-sm">
                  {g.lines.map((line, i) => (
                    <li key={i} className="flex gap-2">
                      <span aria-hidden className={cn('mt-[7px] size-1.5 shrink-0 rounded-full', g.dot)} />
                      <span className="min-w-0 break-keep">{line}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}

/** 근거: 원칙·기준선 인용 칩(코드 + 제목 + 수준 + 상태) */
export function GroundChips({ grounds }: { grounds: Ground[] }) {
  const t = useTranslations('adrs.detail')
  const tl = useTranslations('baselines.levels')
  return (
    <section aria-labelledby="grounds-title" className="m-fade-up flex flex-col gap-3" style={stagger(6)}>
      <SectionHead
        id="grounds-title"
        icon={Landmark}
        title={t('grounds')}
        meta={grounds.length > 0 ? grounds.length : t('none')}
      />
      {grounds.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {grounds.map((g) => (
            <li key={g.citation} className="min-w-0">
              <Link
                href={
                  g.kind === 'principle'
                    ? `/principles/${g.code}?v=${g.versionNo}`
                    : `/baselines/${g.code}?v=${g.versionNo}`
                }
                className="group inline-flex max-w-full flex-wrap items-center gap-x-2 gap-y-0.5 rounded-xl bg-surface px-3 py-2 text-sm transition-colors hover:bg-surface-2"
              >
                <span
                  className={cn(
                    'rounded-md px-1.5 py-0.5 text-[10px] font-black',
                    g.kind === 'principle' ? 'bg-primary/12 text-primary' : 'bg-link/12 text-link',
                  )}
                >
                  {t(`groundKind.${g.kind}`)}
                </span>
                <span className="font-mono text-xs font-bold text-muted group-hover:text-primary">
                  {g.citation}
                </span>
                <span className="min-w-0 truncate font-medium">{g.technology ?? g.name}</span>
                {g.level ? (
                  <span className={cn('text-xs font-bold', LEVEL_TONE[g.level])}>
                    {g.level in LEVEL_TONE ? tl(g.level as 'standard') : g.level}
                  </span>
                ) : null}
                {g.state !== 'current' ? (
                  <span className="text-xs font-medium text-st-needs">{t(`refState.${g.state}`)}</span>
                ) : null}
                {g.latestVersionNo && g.latestVersionNo > g.versionNo ? (
                  <span className="text-xs text-muted">{t('latestRef', { version: g.latestVersionNo })}</span>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}

/** 대체 사슬: 앞선 결정들 → 이 결정 → 이 결정을 대체한 결정 */
export function SupersedeChain({
  code,
  title,
  before,
  after,
}: {
  code: string
  title: string
  before: { code: string; title: string }[]
  after: { code: string; title: string } | null
}) {
  const t = useTranslations('adrs')
  if (before.length === 0 && !after) return null
  const node = (item: { code: string; title: string }, kind: 'before' | 'after') => (
    <Link
      href={`/adrs/${item.code}`}
      className="group flex min-w-0 flex-col rounded-xl px-3 py-2 transition-colors hover:bg-surface-2"
    >
      <span className="font-mono text-xs font-bold text-muted group-hover:text-primary">{item.code}</span>
      {item.title ? (
        <span
          className={cn(
            'truncate text-sm font-medium',
            kind === 'before' && 'text-muted line-through decoration-muted/50',
          )}
        >
          {item.title}
        </span>
      ) : null}
    </Link>
  )
  return (
    <section aria-labelledby="chain-title" className="m-fade-up flex flex-col gap-3" style={stagger(7)}>
      <SectionHead id="chain-title" icon={GitBranch} title={t('graph.chain')} />
      <ol className="flex flex-col gap-1 rounded-2xl bg-surface p-2 md:flex-row md:items-stretch">
        {before.length > 0 ? (
          <li className="flex min-w-0 flex-col md:flex-1">
            <p className="px-3 pt-1 text-[11px] font-bold text-muted">{t('detail.supersedes')}</p>
            <ul className="flex flex-col">
              {before.map((item) => (
                <li key={item.code}>{node(item, 'before')}</li>
              ))}
            </ul>
          </li>
        ) : null}
        {before.length > 0 ? (
          <li aria-hidden className="grid place-items-center text-muted md:px-1">
            <ArrowRight className="size-4 rotate-90 md:rotate-0" />
          </li>
        ) : null}
        <li className="flex min-w-0 flex-col justify-center rounded-xl bg-background px-3 py-2 md:flex-1">
          <p className="text-[11px] font-bold text-primary">{t('detail.chainThis')}</p>
          <span className="font-mono text-xs font-bold">{code}</span>
          <span className="truncate text-sm font-bold">{title}</span>
        </li>
        {after ? (
          <li aria-hidden className="grid place-items-center text-muted md:px-1">
            <ArrowRight className="size-4 rotate-90 md:rotate-0" />
          </li>
        ) : null}
        {after ? (
          <li className="flex min-w-0 flex-col md:flex-1">
            <p className="px-3 pt-1 text-[11px] font-bold text-st-superseded">{t('detail.supersededBy')}</p>
            {node(after, 'after')}
          </li>
        ) : null}
      </ol>
    </section>
  )
}
