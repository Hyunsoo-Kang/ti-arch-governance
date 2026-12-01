/** 인용 문자열(서버 컴포넌트에서도 부른다 — 'use client' 파일에 두지 않는다) */

/** 평가 인용 `CMP-0031@v1` */
export const assessmentCitation = (code: string, versionNo: number) => `${code}@v${versionNo}`
/** 항목 인용 `CMP-0031@v1 K-3`·`CMP-0031@v1 B-1` */
export const itemCitation = (code: string, versionNo: number, key: string) =>
  `${assessmentCitation(code, versionNo)} ${key}`
/** 시정 조치 인용 `CMP-0031@v1 A-1 제목`(서버가 준 인용이 있으면 그것을 쓴다) */
export const actionCitation = (code: string, versionNo: number, no: number, title: string) =>
  `${assessmentCitation(code, versionNo)} A-${no} ${title}`
