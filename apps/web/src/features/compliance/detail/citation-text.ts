/** 서버 컴포넌트에서도 부르므로 'use client' 파일에 두지 않는다 */

export const assessmentCitation = (code: string, versionNo: number) => `${code}@v${versionNo}`
export const itemCitation = (code: string, versionNo: number, key: string) =>
  `${assessmentCitation(code, versionNo)} ${key}`
export const actionCitation = (code: string, versionNo: number, no: number, title: string) =>
  `${assessmentCitation(code, versionNo)} A-${no} ${title}`
