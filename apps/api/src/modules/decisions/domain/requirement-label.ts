import type { ArchitectArea, DivisionCode } from '../../../shared/authz/index.js'

const DIVISION_LABEL: Readonly<Record<DivisionCode, string>> = {
  COMMON: '전사 공통',
  FIN: '금융',
  AIR: '항공',
  LOG: '물류',
  MOB: '모빌리티',
}

/** 기준선 검토자 요건 라벨(예: "TA · 금융 아키텍트") */
export function requirementLabel(area: ArchitectArea, scope: readonly DivisionCode[]): string {
  return `${area} · ${scope.map((d) => DIVISION_LABEL[d]).join('·')} 아키텍트`
}
