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

/**
 * 어긋난 기준선 하나가 만드는 검토자 요건. key는 기준선 코드 — 후보의 meets와 어긋남의 requirementKey가 이 값으로 만난다
 * (화면이 라벨 문자열을 다시 조립해 맞추지 않는다).
 */
export function baselineRequirement(baseline: {
  code: string
  area: ArchitectArea
  scope: readonly DivisionCode[]
}): { key: string; label: string } {
  return {
    key: baseline.code,
    label: `${baseline.code} — ${requirementLabel(baseline.area, baseline.scope)}`,
  }
}
