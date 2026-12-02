/** 검토 요청을 통과하는 실행형 원칙(principle@2, 010) 본문 칸(원칙 문장 제외). 통합 테스트에서 원칙을 승인까지 만들 때 쓴다 */
export const principleV2Rest = {
  problem: '직접 운영하는 미들웨어마다 패치·백업 부담이 생긴다.',
  benefits: ['운영 부담 감소'],
  dos: ['관리형 서비스를 먼저 고른다'],
  checks: ['관리형 대안을 검토했는가?'],
  impacts: { organization: '', technology: '표준 이미지 정비', cost: '' },
}

export const principleV2Fields = {
  statement: '새 시스템은 관리형 서비스를 먼저 검토한다.',
  ...principleV2Rest,
}
