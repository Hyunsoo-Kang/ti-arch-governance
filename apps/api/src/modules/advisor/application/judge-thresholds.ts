/** noul 확률 경계(TypeSafe 문서 권장): 0.7 이상 예, 0.3 미만 아니오, 그 사이는 사람 확인 */
export const NOUL_YES = 0.7
export const NOUL_NO = 0.3

export const SCOPE_AUTO_CONFIRM = 0.9
export const SCORE_LOW_CONFIDENCE = 0.5

/** 판정이 늦어도 권고·채팅 완료를 붙잡지 않는다(SC-002) */
export const SUPPORT_DEADLINE_MS = 6_000
