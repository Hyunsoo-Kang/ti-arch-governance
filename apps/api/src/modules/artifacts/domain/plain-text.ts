import type { ArtifactType } from '../../../shared/authz/index.js'

export interface TextSource {
  title: string
  summary: string
  body: unknown
  /** 판이 여럿인 본문(원칙 @1·@2)을 가려 읽게 넘긴다 */
  bodySchema?: string
}

export type PlainTextExtractor = (body: unknown, bodySchema?: string) => string

export const PLAIN_TEXT = Symbol('PLAIN_TEXT')

/** 본문 구조를 모를 때 검색 글자로 쓰는 모든 문자열 */
export function stringsIn(value: unknown): string[] {
  if (typeof value === 'string') return [value]
  if (Array.isArray(value)) return value.flatMap(stringsIn)
  if (value && typeof value === 'object') return Object.values(value).flatMap(stringsIn)
  return []
}

export class PlainTextExtractors {
  private readonly extractors = new Map<ArtifactType, PlainTextExtractor>()

  register(type: ArtifactType, extractor: PlainTextExtractor): void {
    this.extractors.set(type, extractor)
  }

  textOf(type: ArtifactType, source: TextSource): string {
    const body = (this.extractors.get(type) ?? ((b) => stringsIn(b).join(' ')))(
      source.body,
      source.bodySchema,
    )
    return [source.title, source.summary, body].filter(Boolean).join('\n').replace(/\s+/g, ' ').trim()
  }
}
