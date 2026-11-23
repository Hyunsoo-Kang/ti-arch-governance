import { DomainError } from '../../../shared/errors/domain-error.js'
import type { AdrOption } from './adr-body.js'

type Unnumbered = Omit<AdrOption, 'no'> & { no?: number | undefined }

/**
 * 새 대안에만 번호를 매긴다(data-model Option.no, Adr.nextOptionNo, research D3).
 * 기존 번호는 그대로 두고 지운 번호는 다시 쓰지 않는다. 모르는 번호·중복 번호는 거부한다.
 */
export function assignOptionNumbers(
  options: readonly Unnumbered[],
  known: ReadonlySet<number>,
  nextNo: number,
): { options: AdrOption[]; nextNo: number } {
  const seen = new Set<number>()
  let next = nextNo
  const numbered = options.map((option, index) => {
    if (option.no !== undefined) {
      if (!known.has(option.no) || seen.has(option.no))
        throw new DomainError('validation', '대안 번호 오류', {
          errors: [{ field: `options.${index}.no`, message: '알 수 없거나 겹치는 대안 번호입니다' }],
        })
      seen.add(option.no)
      return { ...option, no: option.no }
    }
    const no = next++
    seen.add(no)
    return { ...option, no }
  })
  return { options: numbered, nextNo: next }
}

/**
 * 결정 키를 대안 번호로 바꾼다. 기존 대안은 `no:{번호}`, 새 대안은 `index:{배열 위치}`(번호가 아직 없음).
 * 없는 대안을 가리키면 거부한다.
 */
export function resolveDecisionKey(
  key: string,
  numbered: readonly AdrOption[],
  inputs: readonly { no?: number | undefined }[],
): number {
  const match = /^(no|index):(\d+)$/.exec(key)
  const fail = () =>
    new DomainError('validation', '결정 오류', {
      errors: [{ field: 'decision.optionKey', message: '결정은 검토한 대안 중 하나여야 합니다' }],
    })
  if (!match) throw fail()
  const value = Number(match[2])
  if (match[1] === 'no') {
    if (!numbered.some((o) => o.no === value)) throw fail()
    return value
  }
  const option = value < inputs.length ? numbered[value] : undefined
  if (!option) throw fail()
  return option.no
}
