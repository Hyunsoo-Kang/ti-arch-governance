import { OUTLINE_CONTENT_LIMITS as LIMITS, splitOutlinePages } from '@tig/rules'
import { z } from 'zod'

/** 제안서 장표 한 장 */
export interface OutlinePage {
  topic: string
  lines: string[]
}

export const OUTLINE_CONTENT_SCHEMA = 'outline-content@1'
export interface OutlineContentBody {
  schema: typeof OUTLINE_CONTENT_SCHEMA
  catchphrase: string
  /** 둘 이상이면 제목 뒤에 (1/2)·(2/2)가 붙는다 */
  pages: OutlinePage[]
}

export interface OutlineContentRecord {
  rowId: string
  status: 'running' | 'ready' | 'failed'
  body: OutlineContentBody | null
  hasPrevious: boolean
  version: number
}

export interface OutlineContentView {
  rowId: string
  etag: string
  status: OutlineContentRecord['status']
  catchphrase: string
  pages: OutlinePage[]
  canUndo: boolean
}

export const outlineContentView = (c: OutlineContentRecord): OutlineContentView => ({
  rowId: c.rowId,
  etag: `"${c.version}"`,
  status: c.status,
  catchphrase: c.body?.catchphrase ?? '',
  pages: c.body?.pages ?? [],
  canUndo: c.hasPrevious && c.status !== 'running',
})

/** 사람마다 하루에 내용 쓰기를 시작할 수 있는 수 */
export const OUTLINE_CONTENT_DAILY_LIMIT = 40

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max * 3)

export const contentSubmission = z.object({
  items: z
    .array(
      z.object({
        id: z.string().max(40),
        catchphrase: text(LIMITS.catchphrase).default(''),
        pages: z
          .array(
            z.object({
              topic: text(LIMITS.topic).default(''),
              lines: z.array(text(LIMITS.line)).max(40).default([]),
            }),
          )
          .max(LIMITS.pages * 2)
          .default([]),
      }),
    )
    .max(20)
    .default([]),
})
export type ContentSubmission = z.infer<typeof contentSubmission>

/** 사람이 저장할 내용: 앞뒤 공백과 빈 줄만 정리한다. 장표는 사람이 나눈 그대로 둔다 */
export const contentBody = (input: { catchphrase: string; pages: OutlinePage[] }): OutlineContentBody => ({
  schema: OUTLINE_CONTENT_SCHEMA,
  catchphrase: input.catchphrase.trim(),
  pages: input.pages.map((p) => ({
    topic: p.topic.trim(),
    lines: p.lines.map((l) => l.trim()).filter(Boolean),
  })),
})

/** AI가 낸 내용: 부탁한 줄만 받고, 빈 것은 버리고, 줄이 많은 장표는 나눈다 */
export function cleanContents(
  raw: ContentSubmission,
  asked: ReadonlySet<string>,
): Map<string, OutlineContentBody> {
  const out = new Map<string, OutlineContentBody>()
  for (const item of raw.items) {
    if (!asked.has(item.id) || out.has(item.id)) continue
    const body = contentBody({
      catchphrase: item.catchphrase.slice(0, LIMITS.catchphrase),
      pages: item.pages.map((p) => ({
        topic: p.topic.slice(0, LIMITS.topic),
        lines: p.lines.map((l) => l.replace(/^[•\-·*]\s*/, '').slice(0, LIMITS.line)),
      })),
    })
    const pages = splitOutlinePages(body.pages.filter((p) => p.lines.length > 0)).slice(0, LIMITS.pages)
    if (pages.length > 0) out.set(item.id, { ...body, pages })
  }
  return out
}

/** 이어진 줄끼리 묶는다(같은 장의 내용이 서로 맞게) */
export function batches<T>(items: readonly T[], size: number): T[][] {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, i) =>
    items.slice(i * size, (i + 1) * size),
  )
}
