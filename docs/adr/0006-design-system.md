# ADR-0006: 디자인 시스템과 모션

- 상태: Accepted
- 날짜: 2026-11-19

## 맥락

디자이너 없이 개발팀이 직접 화면을 만든다. 회사 CI(색상·로고)를 따르면서 다크 모드와 WCAG 2.1 AA
(헌장 원칙 VI)를 지켜야 한다. 다섯 거버넌스 영역이 같은 상태(Draft, Accepted, 재검토 필요 등)를
공유하므로 상태 표현이 영역마다 달라지면 안 된다. 모션은 designbookmark.com/motion의 컴포넌트를
참고한다.

## 결정

### 색상 토큰

CI 원색은 그대로 쓰고, 화면에서는 의미 토큰(semantic token)만 참조한다. 토큰은 CSS 변수로 정의하고
Tailwind 테마와 shadcn/ui 변수에 연결한다.

| 의미 토큰 | 라이트 | 다크 | 용도 |
| --- | --- | --- | --- |
| `--background` | `#FFFFFF` | `#060B2E` | 페이지 배경 |
| `--surface` | `#F5F9FF` | `#0C1640` | 카드, 사이드바 |
| `--surface-2` | `#E1F0FF`(blue-300) | `#13215A` | 선택·강조 영역 |
| `--border` | `#D6E2F0` | `#22336E` | 구분선 |
| `--foreground` | `#0B1437` | `#E8F0FF` | 본문 |
| `--muted` | `#476996`(blue-800) | `#A0BED7`(blue-500) | 보조 텍스트 |
| `--brand` | `#051469`(navy) | `#E1F0FF` | 로고 영역, 제목 강조 |
| `--primary` | `#1E64DC`(blue) | `#1E64DC` | 주요 버튼 배경(흰 글자 5.37:1) |
| `--link` | `#1E64DC` | `#7FA9F5` | 링크, 텍스트 강조 |
| `--accent` | `#00CDFF`(cyan) | `#00CDFF` | 라이트: 장식 전용. 다크: 강조·포커스 |
| `--ring` | `#1E64DC` | `#00CDFF` | 포커스 링 |

- 라이트 모드에서 cyan을 텍스트나 아이콘 단독 색으로 쓰지 않는다(흰 배경 대비 1.88:1).
- blue-700(`#6586AA`) 이하 밝은 단계는 흰 배경에서 큰 텍스트·아이콘에만 쓴다(3.79:1).
- 회색 계열과 상태색은 CI에 없으므로 아래처럼 보조 팔레트로 정의한다.

### 거버넌스 상태 표현

상태는 색만으로 구분하지 않고 항상 아이콘과 한국어 레이블을 함께 표시한다.

| 상태 | 레이블 | 라이트 | 다크 | 아이콘(lucide) |
| --- | --- | --- | --- | --- |
| Draft | 작성 중 | `#475569` | `#94A3B8` | `pencil` |
| Proposed / In Review | 검토 중 | `#1A56C4` | `#7FA9F5` | `clock` |
| Accepted / Approved | 승인 | `#166534` | `#4ADE80` | `check-circle` |
| Rejected | 반려 | `#B91C1C` | `#F87171` | `x-circle` |
| Needs Review | 재검토 필요 | `#92400E` | `#FBBF24` | `alert-triangle` |
| Waiver | 예외 승인 | `#155E75` | `#22D3EE` | `shield-check` |
| Superseded | 대체됨 | `#6D28D9` | `#A78BFA` | `git-branch` |
| Deprecated / Retired | 폐기 | `#57534E` | `#A8A29E` | `archive` |

배지는 상태색 글자에 같은 색 12% 배경을 깐다. 이 조합에서 모든 상태가 라이트·다크 모두 4.5:1 이상이다.

### 타이포그래피

- 본문·제목: Pretendard Variable. 코드·ID: JetBrains Mono.
- 크기 단계: 12 / 14(본문 기본) / 16 / 20 / 24 / 30px, 줄 간격은 본문 1.6, 제목 1.3.

### 다크 모드

- `light` / `dark` / `system` 세 가지를 지원하고, 기본은 `system`이다. `next-themes`로 `<html>`에
  클래스를 적용한다.
- 로고는 라이트에서 `logo.svg`(navy), 다크에서 `logo-white.svg`(white)를 쓴다.

### 모션

- designbookmark 컴포넌트를 그대로 쓴다. 원본은 대부분 React가 아니라 HTML 한 파일(CSS + 바닐라 JS)이며,
  HTML 원본 53종 모두 같은 토큰 체계(`--stage`, `--card`, `--text`, `--spring-*` 등)를 공유한다.
- 원본은 `docs/design/motion/vendor/`에 수정 없이 보관하고, CI 적용은 토큰 덮어쓰기 파일
  `docs/design/motion/ti-theme.css` 하나로만 한다. 갤러리는 `docs/design/motion/index.html`이다.
- 시안 단계에서는 8종(Sidebar collapse, Tab pill, Segmented control, Command palette, Checkbox list,
  Stat card, Step progress, Hold to publish)을 바닐라 JS로 이식해 검증했다: `docs/design/js/motion-engine.js`
  (공통 스프링 엔진), `docs/design/js/motion-components.js`, `docs/design/motion-components.css`.
  원본의 전역 ID·자동 재생을 없애고 데이터를 인자로 받으며, 스프링 값은 원본 그대로다.
- 구현 시 각 컴포넌트를 React 컴포넌트로 옮겨 `shared/ui/motion/`에 둔다. 원본의 스프링 물리
  (`stiffness damping` 토큰과 JS 루프)를 유지하므로 별도 모션 라이브러리는 도입하지 않는다.
  원본 JS로 옮기기 어려운 경우에만 `motion`(`motion/react`)을 쓴다.
- 원본 출처 주석(designbookmark URL)은 옮긴 코드에도 남긴다. React 원본(Command button)은 MIT로 명시돼
  있으나 HTML 원본 53종에는 라이선스 표기가 없으므로, Production 배포 전에 사용 조건을 운영사에 확인한다. Kokonut UI·SmoothUI는 각 저장소의
  라이선스를 확인한 뒤 쓴다.
- 일반 UI 전환 시간 토큰: `fast` 120ms(호버·토글), `base` 200ms(탭·드롭다운), `slow` 320ms(패널·페이지
  전환), easing `cubic-bezier(0.2, 0, 0, 1)`. 모션 컴포넌트는 원본의 스프링 토큰을 따른다.
- `prefers-reduced-motion`이면 이동·확대 모션을 끄고 투명도 변화만 남긴다(MUST). 원본 컴포넌트도 이
  설정을 확인하므로, 옮길 때 그 동작을 유지한다.
- 업무 도구이므로 장식성 모션(goo menu, jelly, like burst, swipe deck 등)은 쓰지 않는다. 예외로 Goo thinking은
  향후 AI 생각 중 표시에만 쓴다.

designbookmark 54종을 세 단계로 나눈다. 갤러리에서 같은 기준으로 걸러 볼 수 있다.

채택(MVP, 32종): 지금 화면에 쓴다.

| 컴포넌트 | 분류 | 쓰는 곳 |
| --- | --- | --- |
| Command button | 버튼 | 상단 검색 버튼 (React · MIT) |
| Copy button | 버튼 | 산출물 ID · 인용 링크 복사 |
| Hold to publish | 버튼 | 승인 · 폐기 · 제출 확정 |
| Loading to success | 버튼 | 저장 · 제출 버튼 |
| Expand card | 카드 | 목록 항목 펼쳐 보기 |
| Focus mode | 카드 | 알림 일시 중지(검토 집중 모드) |
| Morph island | 카드 | 저장 · 업로드 · 결재 진행 상태 알림 |
| Profile card | 카드 | 담당자 · 아키텍트 정보 |
| Stat card | 카드 | 대시보드 처리량 지표 |
| Checkbox list | 입력 | 내 할 일 · 체크리스트 응답 |
| File drop | 입력 | 컴플라이언스 증빙 업로드 |
| Invite people | 입력 | 리뷰어 · 결재자 지정 |
| Letter limit | 입력 | 제목 · 요약 글자 수 제한 |
| Mention picker | 입력 | 리뷰 코멘트 @멘션 |
| Number stepper | 입력 | 점수 · 가중치 입력 |
| Range slider | 입력 | 점수 · 기간 범위 필터 |
| Spring dropdown | 입력 | 부문 · 영역 · 상태 선택 |
| Springy input | 입력 | 모든 텍스트 입력의 기본 형태 |
| Star rating | 입력 | 리뷰 만족도 · 성숙도 평가(1~5) |
| Tag input | 입력 | 분류 · 태그 입력 |
| Toggle switch | 입력 | 설정 · 필터 켜기/끄기 |
| Command palette | 내비게이션 | 전역 검색 · 이동 (⌘K) |
| Dynamic menu | 내비게이션 | 행 단위 작업 메뉴 |
| Morph tooltip | 내비게이션 | 상태 배지 설명 |
| Pagination dots | 내비게이션 | 온보딩 · 안내 단계 |
| Segmented control | 내비게이션 | 사업부문 필터 |
| Sidebar collapse | 내비게이션 | 앱 사이드바 펼치기/접기 |
| Step progress | 내비게이션 | 리뷰 결재 단계 · 작성 마법사 |
| Tab pill | 내비게이션 | 위젯 · 상세 화면 탭 |
| Roll links | 텍스트 | 내비게이션 · 문서 링크 호버 |
| Scramble text | 텍스트 | 새 산출물 ID 발급 표시 |
| Word roll | 텍스트 | 대시보드 수치 · 상태 문구 전환 |

향후 채택(7종): AI 추천 기능(헌장 원칙 VII)이나 모바일 화면이 생길 때 쓴다.

| 컴포넌트 | 분류 | 쓰는 곳 |
| --- | --- | --- |
| Ghost suggestion | AI | AI 입력 제안 |
| Goo thinking | AI | AI 생각 중 표시 |
| Prompt box | AI | RFP 기반 AI 질의 입력 |
| Streaming reply | AI | AI 추천 응답 표시 |
| Pull to refresh | 카드 | 모바일 목록 새로고침 |
| Bottom bar | 내비게이션 | 모바일 하단 내비게이션 |
| Read along | 텍스트 | AI 응답 근거 하이라이트 |

제외(15종): Goo menu, Like burst, Magnetic button, Pull cord, Fan cards, Glass lens, Parallax ticket, Plan switch, Swipe deck, Jelly slider, OTP code, Password strength, Rubber dock, Goo morph, Weight wave. 업무 도구 성격에 맞지 않거나(장식성 모션), 쓰지 않는 기능(비밀번호·OTP — Google SSO만
사용)이다.

Kokonut UI의 Notification stack(재검토 필요·결재 요청 알림), Agent steps·Tool approval(향후 AI)은 라이선스 확인 후
추가로 검토한다.

## 결과

- 화면 코드는 토큰만 참조하므로 CI가 바뀌어도 토큰 파일만 고치면 된다.
- 시각 시안은 `docs/design/design-system.html`에서 라이트·다크로 확인한다.
- 복사해 온 모션 컴포넌트는 직접 유지보수해야 한다. 접근성(키보드, 포커스, reduced-motion)은
  가져올 때 점검한다.

## 검토한 대안

- CI 원색을 화면에 직접 사용: 다크 모드와 대비 기준을 지키기 어려워 기각.
- GSAP: 상용 라이선스 조건과 React 통합 측면에서 `motion`을 선택.
