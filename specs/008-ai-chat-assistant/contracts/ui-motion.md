# 화면 움직임 계약 (008)

세 컴포넌트 모두 `shared/ui/motion/spring.ts`(semi-implicit Euler, 4 substeps, dt ≤ 1/30)로 구현하고, 움직임 줄이기면 감쇠를 임계값(2√k)으로
바꾸거나 바로 놓는다. 색·글꼴·모서리는 제품 토큰(`--primary`, `--action`, `--surface`, `--background`, `--st-accepted`, `--danger`, Pretendard)을
쓴다. 출처: designbookmark "Goo menu"·"Streaming reply", Kokonut UI "AI loading"(MIT, 파일 머리에 저작권 표기).

## Goo menu — `shared/ui/motion/goo-menu.tsx`

| 값 | 스프링(강성 감쇠) / 수치 | 쓰임 |
| --- | --- | --- |
| goo-out | 230 15 | 거품이 + 버튼에서 튀어나옴 |
| goo-in | 520 34 | 거품이 돌아감 |
| goo-release | 300 12 | 끌어 놓은 버튼이 모서리로 돌아감 |
| goo-toast | 260 17 | 버튼이 안내 알약으로 늘어남 |
| goo-radius | 112px | + 중심에서 거품까지 거리(화면 안쪽 부채꼴 90°) |
| goo-stagger | 45ms | 거품 사이 시차 |
| goo-toast-ms | 2600ms | 알약 유지 |
| goo-blur | 10 | `feGaussianBlur stdDeviation` |

- 구조: `<div filter=url(#goo)>`에 원 모양(버튼·거품)만, 그 위 같은 좌표에 필터 없는 아이콘·글자 층(흐려짐 방지).
- 접근성: 버튼 `aria-haspopup="menu"`·`aria-expanded`, 거품은 `role="menuitem"` 링크/버튼, Esc로 닫고 포커스를 버튼으로 돌린다.
  끌기는 포인터 전용(키보드는 위치 고정).
- 항목: 채팅(말풍선), 새 권고(반짝이), 권고 이력(시계). 라벨은 거품 옆 툴팁.

## Streaming reply — `features/chat/streaming-reply.tsx`

- 새로 붙은 단어마다 `m-word`(blur 14px → 0, scale 1.06 → 1, 0.7s `cubic-bezier(0.16,1,0.3,1)`), 단어 사이 45ms 시차(한 번에 들어온 조각 안에서).
- 끝에 막대 캐럿(`m-caret-idle` 1.05s)이 붙어 있다가 완료 시 사라진다.
- 열린 블록은 평문, 닫힌 블록은 마크다운으로 바꿔 그린다. `⟦…⟧` 토큰은 "확인 중" 칩(점선 테두리)으로, 완료 뒤 `chat@1`의 판정 칩으로 바뀐다.
- 화면 낭독기: 흐르는 글은 `aria-hidden`, 완료 시 전체 답을 `aria-live="polite"`로 한 번 알린다.

## Agent steps — `features/chat/agent-steps.tsx`

Kokonut UI `ai-loading` v2.0.0의 시간값을 그대로 쓴다.

| 요소 | 값 |
| --- | --- |
| 단계 아이콘 바뀜 | 0.18s, blur 2px ↔ 0, ease `cubic-bezier(0.23,1,0.32,1)` |
| 실행 중 스피너 | 0.8s 회전(움직임 줄이기면 멈춤) |
| 완료 체크 그리기 | 0.3s, 지연 0.05s |
| 단계 사이 레일 채움 | 500ms `scaleY` |
| 로그 | 줄 높이 24px, 최근 3줄, 높이 240ms, 위로 밀기 300ms, 줄 나타남 0.2s, 2줄 넘으면 위쪽 흐림 마스크 |
| 실행 중 단계 이름 | 글자마다 밝기 물결 1.6s, 글자 지연 0.05s |
| 머리 | 진행 중: 현재 단계 + 경과 시간(500ms 갱신) / 완료: "n초 동안 조사 · 단계 n개" / 실패: "멈춘 곳: …" |
| 펼침·접힘 | 0.25s 높이·투명도, 완료되면 자동 접힘(다시 펼칠 수 있음) |

단계 라벨은 도구별 한국어 문구로 만든다: `search_artifacts` "산출물 검색: ‘{query}’", `get_artifact` "{CODE@vN} 읽기",
`get_project` "프로젝트 {div/code} 보기", `get_system` "시스템 {name} 보기", `check_technologies` "기준선 판정: {이름들}". 로그 줄은 돌려준 인용.
