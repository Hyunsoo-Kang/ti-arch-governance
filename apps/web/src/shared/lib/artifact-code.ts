/** 산출물 코드 문법(API artifacts/domain/artifact-code.ts와 같은 규칙). 원칙·기준선은 영역 표기가 붙는다(PRN-TA-0001) */
const CODE = /^(PRN|BSL|ADR|REV|CMP)(?:-(AA|TA|DA))?-\d{4,}$/
const AREA_TYPES = new Set(['PRN', 'BSL'])

export type ArtifactType = 'PRN' | 'BSL' | 'ADR' | 'REV' | 'CMP'

/** 올바른 산출물 코드면 종류를, 아니면 null */
export function artifactTypeOf(code: string): ArtifactType | null {
  const match = CODE.exec(code)
  if (!match) return null
  const type = match[1] as ArtifactType
  return AREA_TYPES.has(type) === Boolean(match[2]) ? type : null
}
