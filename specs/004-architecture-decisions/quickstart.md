# Quickstart: 아키텍처 결정 기록 관리

ADR 기능이 처음부터 끝까지 동작하는지 확인하는 안내다. 계약은 [contracts/openapi.yaml](contracts/openapi.yaml), 데이터는
[data-model.md](data-model.md)를 본다.

## 준비

```bash
pnpm install
pnpm --filter api prisma migrate deploy      # 0019~ 포함
pnpm --filter api prisma db seed             # 분류·기술 목록·기술 관계
pnpm --filter api seed:baselines demo        # 시연 기준선(BSL-TA 공통·금융·항공)
pnpm --filter api seed:decisions demo        # 시연 ADR(대체 사슬·예외 포함)
pnpm dev                                      # api :4000, web :3000
```

시험 사용자는 `pnpm --filter api dev:user`, 권한은 `dev:grant`로 만든다(금융 TA 아키텍트 2명, 공통 TA 아키텍트 1명, 금융 수행팀 1명,
금융 영업 1명). 메일·문자는 `MAIL_DRIVER=capture`, `SMS_DRIVER=capture`로 실제 발송하지 않는다.

## 자동 검증

```bash
pnpm --filter api test                       # 도메인 단위
pnpm --filter api test:int                   # decisions·systems 통합 + 002·003 회귀
pnpm --filter web test:e2e -- adrs           # ADR 상태 전이 E2E + axe
```

## 수동 시나리오

1. **작성(US1)**: 금융 TA로 "새 ADR"을 만든다. 대안 3개(장단점 포함)를 적고 두 번째를 결정으로 고른다. 근거로 원칙 하나와
   `BSL-TA-…@v1 #n` 항목 하나, 관련 기술 2개, 대상 시스템(없으면 그 자리에서 등록)을 넣는다. 다시 열어 그대로인지,
   ID가 `ADR-NNNN`인지 확인한다.
2. **제안(US1)**: 금융 수행팀으로 ADR을 만들면 "아키텍트 넘겨받기 대기"가 보이고 검토 요청이 없다. 금융 TA 할 일에 제안이 보이고,
   "담당자로 넘겨받기" 후 검토 요청이 열린다.
3. **기준선 예외(US2)**: 관련 기술에 금융 기준선에서 "금지"인 기술(시연 데이터의 Oracle Database)을 넣는다. 기준선 대비 패널에
   어긋남과 항목 인용이 보이고, 예외 사유 없이 또는 금융 TA 검토자 없이 검토 요청하면 막힌다. 사유와 검토자를 채우면 요청된다.
4. **검토(US2)**: 검토자 전원이 승인하면 "승인됨"이 되고 본문이 잠긴다. 한 명이 반려하면 사유와 함께 반려된다.
5. **조회(US3)**: 금융 영업으로 목록에서 시스템·기술 필터로 찾는다(초안은 안 보임). 기술 기준표에서 그 기술 카드를 고르면
   "이 기술을 다룬 결정"이 보이고 ADR로 이동한다. 상세에서 인용 복사 → `ADR-NNNN@v1 제목`.
6. **개정·대체(US4)**: 승인 ADR의 개정 초안에서 결정 대안을 바꾸려 하면 막히고 "새 ADR로 대체"가 보인다. 눌러 만든 새 ADR을
   승인하면 기존 ADR이 "대체됨 → 새 ADR"이 되고, 기존 ADR을 근거로 쓴 산출물에 재검토 필요가 붙는다.
7. **재검토(US5)**: 근거로 쓴 기준선의 새 버전을 승인하면 ADR에 재검토 필요와 원인이 보인다. 의견을 남겨 재검토 완료하면 사라진다.
8. **관계 보기·타임라인(US6)**: 시연 대체 사슬(A ← B ← C)의 B에서 관계 보기를 열어 A·C·근거가 이어져 보이는지, 표 보기도 같은지
   확인한다. 시스템 타임라인에 승인·대체 시점이 순서대로 보인다.
9. **할 일·알림(US7)**: 검토 요청·반려·승인·대체·재검토 필요가 각 담당자에게 생기고 처리하면 사라진다.
10. **시스템 관리**: 관리자로 분류 관리 "시스템" 탭에서 이름을 고치고 두 시스템을 병합하면 ADR이 남는 시스템으로 보인다.

## 배포 전 확인

- 운영 DB 기존 ADR 산출물 읽기 전용 확인(research D15)
- 운영 마이그레이션 0019~ 적용(사용자 승인 후)
