/**
 * 프로젝트 참조 `부문/코드`(예: FIN/NGB). 주소의 ?project=, 프로젝트 선택 상자의 값, 생성 요청의
 * projectCode가 모두 이 모양이다. 만들고 읽는 곳을 여기 한곳에 둔다.
 */
const PROJECT_REF = /^([A-Z]+)\/([A-Z0-9-]+)$/

export const projectRefOf = (project: { division: string; code: string }) =>
  `${project.division}/${project.code}`

/** 모양이 맞으면 그대로, 아니면 null(주소 쿼리처럼 무엇이 올지 모르는 값을 받을 때) */
export function parseProjectRef(value: unknown): string | null {
  return typeof value === 'string' && PROJECT_REF.test(value) ? value : null
}

/** `부문/코드`의 부문. 모양이 다르면 null */
export function divisionOfProjectRef(ref: string | null | undefined): string | null {
  return ref ? (PROJECT_REF.exec(ref)?.[1] ?? null) : null
}

/** `부문/코드`의 코드. 모양이 다르면 받은 값 그대로(화면 표시용 대체 이름) */
export function codeOfProjectRef(ref: string): string {
  return PROJECT_REF.exec(ref)?.[2] ?? ref
}
