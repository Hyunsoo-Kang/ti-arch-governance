/** 산출물 코드 문법(API artifacts/domain/artifact-code.ts와 같은 규칙). 원칙·기준선은 영역 표기가 붙는다(PRN-TA-0001) */
const CODE_BODY = '(PRN|BSL|ADR|REV|CMP)(?:-(AA|TA|DA))?-\\d{4,}'
const CODE = new RegExp(`^${CODE_BODY}$`)
/** 인용 `CODE@vN`. 기준선 항목이면 ` #항목`이 붙고, 화면 글에서는 뒤에 제목이 이어지기도 한다 */
const CITATION = new RegExp(`^(${CODE_BODY})@v([1-9]\\d*)(?:\\s*#(\\d+))?`)
const AREA_TYPES = new Set(['PRN', 'BSL'])

export type ArtifactType = 'PRN' | 'BSL' | 'ADR' | 'REV' | 'CMP'

const typeOf = (type: string | undefined, area: string | undefined): ArtifactType | null =>
  type !== undefined && AREA_TYPES.has(type) === Boolean(area) ? (type as ArtifactType) : null

/** 올바른 산출물 코드면 종류를, 아니면 null */
export function artifactTypeOf(code: string): ArtifactType | null {
  const match = CODE.exec(code)
  return match ? typeOf(match[1], match[2]) : null
}

export interface Citation {
  code: string
  type: ArtifactType
  versionNo: number
  itemNo: number | null
  /** 인용 뒤에 이어진 글(제목 등). 인용만 있어야 하는 곳은 빈 문자열인지 본다 */
  rest: string
}

/** 글 앞머리의 인용을 읽는다(앞뒤 공백 무시). 코드 문법이 틀리면 null */
export function parseCitation(text: string): Citation | null {
  const trimmed = text.trim()
  const match = CITATION.exec(trimmed)
  if (!match?.[1] || !match[4]) return null
  const type = typeOf(match[2], match[3])
  if (!type) return null
  return {
    code: match[1],
    type,
    versionNo: Number(match[4]),
    itemNo: match[5] ? Number(match[5]) : null,
    rest: trimmed.slice(match[0].length).trim(),
  }
}
