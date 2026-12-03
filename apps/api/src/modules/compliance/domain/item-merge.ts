import { invalidField } from '../../../shared/errors/domain-error.js'
import {
  type CitationRef,
  type CmpBody,
  citationRefText,
  type ItemRow,
  type JudgmentPart,
  type SelfPart,
} from './cmp-body.js'

export interface SelfInput {
  key: string
  self: {
    answer: SelfPart['answer']
    note?: string | undefined
    links?: SelfPart['links']
    citations?: CitationRef[]
  }
}

export type ExceptionInput =
  null | { kind: 'adr'; adr: CitationRef } | { kind: 'own'; reason: string; expiresOn: string }

export interface JudgmentInput {
  key: string
  judgment?:
    | { value: JudgmentPart['value']; note?: string | undefined; citations?: CitationRef[] | undefined }
    | undefined
  exception?: ExceptionInput | undefined
}

function indexInputs<T extends { key: string }>(body: CmpBody, inputs: readonly T[]): Map<string, T> {
  const byKey = new Map(inputs.map((i) => [i.key, i]))
  for (const key of byKey.keys())
    if (!body.items.some((i) => i.key === key)) throw invalidField('items', `알 수 없는 항목입니다: ${key}`)
  return byKey
}

function exceptionOf(input: NonNullable<ExceptionInput>): NonNullable<ItemRow['exception']> {
  switch (input.kind) {
    case 'adr':
      return { kind: 'adr', adr: citationRefText({ ...input.adr, target: 'version' }) }
    case 'own':
      return { kind: 'own', reason: input.reason.trim(), expiresOn: input.expiresOn }
    default: {
      const unreachable: never = input
      return unreachable
    }
  }
}

/** 자가 점검 저장(C5): 들어온 항목의 self만 덮어쓴다 */
export function mergeSelf(body: CmpBody, inputs: readonly SelfInput[]): CmpBody {
  const byKey = indexInputs(body, inputs)
  return {
    ...body,
    items: body.items.map((item): ItemRow => {
      const input = byKey.get(item.key)
      if (!input) return item
      return {
        ...item,
        self: {
          answer: input.self.answer,
          note: input.self.note ?? '',
          links: input.self.links ?? [],
          citations: input.self.citations ?? [],
        },
      }
    }),
  }
}

/** 판정 저장(C5): 들어온 항목의 judgment·exception만 덮어쓰고, 손댄 항목의 미리 채움 안내는 지운다 */
export function mergeJudgment(body: CmpBody, inputs: readonly JudgmentInput[]): CmpBody {
  const byKey = indexInputs(body, inputs)
  return {
    ...body,
    items: body.items.map((item): ItemRow => {
      const input = byKey.get(item.key)
      if (!input) return item
      const judgment = input.judgment
        ? {
            value: input.judgment.value,
            note: input.judgment.note ?? '',
            citations: input.judgment.citations ?? [],
          }
        : item.judgment
      const exception =
        input.exception === undefined
          ? item.exception
          : input.exception === null
            ? null
            : exceptionOf(input.exception)
      const rest: ItemRow = { ...item }
      delete rest.prefill
      return { ...rest, judgment, exception }
    }),
  }
}
