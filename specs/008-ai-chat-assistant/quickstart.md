# Quickstart: 모든 화면의 AI 채팅 (008)

## 준비

```bash
pnpm install
pnpm --filter api exec prisma migrate deploy        # 0027_chat
# 시연 데이터는 007 quickstart 준비와 같다(seed:dev·principles·baselines·decisions·reviews·compliance·projects demo)
pnpm dev                                            # API :4000, 웹 :3000
```

- 각본 모델로 볼 때: `apps/api/.env.local`에 `AI_PROVIDER=scripted`. 실제 Claude: `AI_PROVIDER=live` + `ANTHROPIC_API_KEY`.
- 테스트: `pnpm --filter api test`(단위), `pnpm --filter api test:int`(Testcontainers), `pnpm --filter web e2e:isolated`(개발 서버를 띄운 채로 별도 포트).

## 수동 확인(실제 Claude)

| # | 하는 일 | 기대 |
| --- | --- | --- |
| 1 | 아무 화면에서 오른쪽 아래 AI 버튼 | 거품 3개(채팅·새 권고·권고 이력)가 시차를 두고 튀어나옴. Esc로 닫힘 |
| 2 | 채팅 → "금융 부문 배치 서버 OS는 뭘 써야 해?" | 2초 안에 첫 단계, 단계 로그가 흐르고, 답이 흘러나옴. 인용 칩이 "확인 중" → 확정 |
| 3 | 답의 인용 칩 클릭 | 그 버전(항목) 화면이 열리고 채팅 창은 그대로 |
| 4 | 답 도중 다른 메뉴로 이동 | 답이 이어서 완성됨 |
| 5 | "그럼 항공 부문은?" | 앞 대화를 이어받아 답함 |
| 6 | ADR 상세에서 채팅 열기 | 맥락 칩 "ADR-…@vN 제목". "이 ADR 요약해 줘" → 그 ADR 인용 |
| 7 | 칩 빼고 같은 질문 | 대상을 되묻거나 맥락 없이 답함 |
| 8 | 외부 전송 끈 부문의 ADR 화면 | 칩 대신 "이 부문 데이터는 AI로 보내지 않습니다" |
| 9 | 새로 고침 → 대화 목록 → 지난 대화 | 문답·인용·단계 그대로, 이어 질문 가능. 보관하면 목록에서 사라짐 |
| 10 | 질문 중 "멈춤" | "중단됨" 표시, 확인된 인용만 남음 |
| 11 | 관리 → AI 설정에서 채팅 한도 2 → 세 번째 질문 | 버튼이 "오늘 채팅 질문을 다 썼습니다" 알약으로 늘어남, 권고는 영향 없음 |
| 12 | AI 기능 끄기 | 모든 화면에서 AI 버튼 사라짐 |
| 13 | 영업 계정으로 리뷰 질문 | 판정·점수만, 체크리스트 응답·지적 본문 없음 |
| 14 | 감사 → 조사 기록 | 질문마다 도구 호출·돌려준 인용·결과, 질문 원문 없음 |

## 통합 테스트 시나리오(각본 모델, `chat.int.spec.ts`)

1. 질문 → SSE 이벤트 순서(turn → step·delta → answer), 저장된 `chat@1`의 인용이 모두 seen 안
2. 조회하지 않은·권한 밖·초안·없는 항목 인용 → removed 4개, 해당 블록 `grounded=false`
3. 영업 사용자: 도구 결과·맥락이 결과 수준, REV 본문 문자열이 모델 입력에 없음
4. 전송 꺼진 부문: 맥락 거부(transferBlocked), 도구 결과에서 제외
5. 초안 맥락: 모델 입력에 `<context draft="true">`, 초안 인용은 `not_approved`
6. 이어 묻기: 7번째 질문의 모델 입력에 최근 6개 + `history_digest`
7. 멈춤: stop 후 `stopped`, 이후 delta 저장 없음
8. 제공자 실패(글 전): 대체 제공자로 완료, `fallbackUsed`
9. 제공자 실패(글 후): `failed(provider_error)`, 감사 `chat.failed`
10. 한도: 50(설정값) 초과 시 429 + resetsAt, 권고 한도와 독립
11. 동시 진행: 같은 대화 두 번째 질문 409, 사용자 3번째 진행 409
12. 남의 대화·질문 읽기 404, `audit.read`는 가린 질문으로 읽기
13. AI 끔: 503 ai-disabled, 지난 대화 읽기는 200
14. 90초 지난 진행 중 질문은 읽을 때 `failed(timeout)`
15. 감사: `chat.answered` after에 질문·답 글 없음
16. 설정: chatDailyLimit 범위 검증·If-Match·감사 전후 값

## E2E(`chat.spec.ts`, 각본 모델)

- 홈 → AI 버튼 → 채팅 → 질문 → 단계·답·인용 열기 → 다른 화면 이동 후 답 유지 → axe
- ADR 상세 → 맥락 칩 → 질문 → 답에 그 ADR 인용 → 칩 빼기
- 대화 목록 → 다시 열기 → 보관
- 관리자 채팅 한도 1 → 두 번째 질문 거부 안내 → 되돌림

## 성능 기록(구현 후 채움)

| 항목 | 목표 | 측정 |
| --- | --- | --- |
| 첫 단계 표시 | ≤ 2s | 화면 "준비 중"은 즉시. 첫 도구 단계 3.7초(맥락 없음)·0.0초(ADR 맥락, 맥락 읽기가 첫 단계) |
| 첫 글자 | ≤ 15s | 10.4초 · 7.9초 |
| 답 완료 p95 | ≤ 60s | 10.5초 · 8.0초(2회, 확인률 100%·지운 인용 0) |
| SSE 프록시 통과(로컬·Vercel) | 버퍼링 없음 | 로컬 `next dev` 통과(이벤트당 약 10ms). Vercel은 배포 때 확인 |

측정: 2026-12-02, `pnpm --filter api advisor:smoke seed-park-delivery@example.com 0`(실제 Claude `claude-sonnet-5-5`, 시연 데이터).
첫 도구 단계는 모델이 첫 도구를 고르는 시간에 묶인다. 2초 목표를 꼭 맞춰야 하면 도구 입력이 흘러나오기 시작할 때(`tool-input-start`) 단계를
알리는 방식으로 당길 수 있다.
