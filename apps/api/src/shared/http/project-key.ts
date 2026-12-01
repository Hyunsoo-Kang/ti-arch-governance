/** 007 프로젝트 키 `{부문}/{코드}`(research R9) */
export const PROJECT_KEY = /^[A-Z]+\/[A-Z0-9][A-Z0-9-]{1,19}$/
/** 목록 필터: 프로젝트 키 또는 none(프로젝트 없음) */
export const PROJECT_FILTER = /^(none|[A-Z]+\/[A-Z0-9][A-Z0-9-]{1,19})$/
