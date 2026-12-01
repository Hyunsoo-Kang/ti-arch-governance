/**
 * 화면별 머리 이미지(회사 홈페이지 키비주얼, ADR-0011: 비공개 저장소에서만 쓴다).
 * 화면마다 다르게 두어 지금 어디에 있는지 한눈에 알 수 있게 한다. 영역끼리는 분위기를 맞춘다
 * (원칙: 건물·하늘 실사, 기준선: 도시·기술 일러스트, ADR: 데이터·솔루션 일러스트, 관리: 추상 배경).
 */
export const HERO = {
  principles: '/images/hero/company.jpg',
  principleCatalog: '/images/hero/ethics.jpg',
  principleOrder: '/images/hero/ring.jpg',
  principleNew: '/images/kv-airport.jpg',
  principleDetail: '/images/kv-sky.jpg',
  principleEdit: '/images/hero/cloud-net.jpg',
  baselines: '/images/kv-city.jpg',
  radar: '/images/hero/wave.jpg',
  baselineNew: '/images/hero/iso-construction.jpg',
  baselineDetail: '/images/kv-tech.jpg',
  baselineEdit: '/images/hero/deep-blue.jpg',
  adrs: '/images/kv-data.jpg',
  adrTimeline: '/images/hero/chart-lines.jpg',
  adrNew: '/images/hero/iso-finance.jpg',
  adrDetail: '/images/hero/iso-airline.jpg',
  adrEdit: '/images/hero/iso-airport.jpg',
  adrGraph: '/images/hero/iso-transport.jpg',
  // 리뷰: 공정·현장 일러스트(설계·건설·운영 단계를 거치는 리뷰의 성격)
  reviews: '/images/hero/iso-construction.jpg',
  reviewNew: '/images/hero/iso-transport.jpg',
  reviewDetail: '/images/hero/deep-blue.jpg',
  reviewEdit: '/images/hero/cloud-net.jpg',
  systemGates: '/images/hero/chart-lines.jpg',
  reviewGates: '/images/hero/ring.jpg',
  // 컴플라이언스: 점검·측정 분위기(차트·파동·데이터)
  compliance: '/images/hero/wave.jpg',
  complianceList: '/images/hero/chart-lines.jpg',
  complianceDetail: '/images/kv-tech.jpg',
  complianceCampaigns: '/images/hero/iso-finance.jpg',
  complianceTemplates: '/images/hero/soft-light.jpg',
  systemCompliance: '/images/kv-data.jpg',
  // 007 프로젝트·AI 조언
  projects: '/images/hero/together.jpg',
  projectDetail: '/images/hero/iso-construction.jpg',
  advisor: '/images/hero/deep-blue.jpg',
  advisorNew: '/images/hero/cloud-net.jpg',
  advisorDetail: '/images/kv-tech.jpg',
  adminAi: '/images/hero/soft-light.jpg',
  users: '/images/hero/station.jpg',
  userDetail: '/images/hero/station.jpg',
  audit: '/images/hero/soft-light.jpg',
  taxonomy: '/images/hero/together.jpg',
} as const

/** 이미지마다 보여 줄 부분(object-position). 기본은 가운데에서 조금 오른쪽·위(60% 45%) */
export const HERO_POSITION: Record<string, string> = {
  '/images/hero/wave.jpg': '50% 100%',
}
