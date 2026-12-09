# 055 구현 계획

명세: [spec.md](spec.md). 054 제안 초안 위에 항목 상태·변경 반영·확정판을 더한다. 054의 골격(outline)·장 판·점검 저장 방식은 바꾸지 않는다.

## 설계 요지

| 정할 것 | 결정 | 이유 |
| --- | --- | --- |
| 항목 상태 저장 | 새 표 `ai_proposal_item`(request_id, key) 한 줄에 지금 상태와 **마지막으로 반영한 상태**(`applied_status`·`applied_content`)를 같이 둔다 | 골격은 처음 만든 기록으로 둔다. 반영 대기는 두 상태를 비교해 계산한다 |
| 반영 대기 판정 | 지금 (상태, 내용) ≠ 반영한 (상태, 내용)이고, 둘 중 하나라도 본문을 바꾸는 상태(`changed`·`rejected`·`answered`)면 대기 | "바뀜 → 확인됨"으로 되돌리면 본문을 원래 가정으로 다시 써야 한다. "미확인 → 확인됨"은 본문을 안 바꾼다 |
| 영향 장 | 가정: 장마다 마지막 ready 판 본문의 `⟦가정 A-n⟧`. 질문: `affects` ∩ 실제 장 키 | 시스템이 계산한다(명세 2-1) |
| 반영 실행 | `ProposalStep.apply`: 장마다 054 `writeSection`을 지시문(항목 확정 내용 + 사람 지시)으로 부르고(동시 6), 끝난 장들만 `recheck` | 054 장 다시 쓰기 경로를 그대로 쓴다. 판 상한(20)도 같다 |
| 확정 사항 블록 | 장 쓰기 입력에 "확정 사항"(확인·바뀜·틀림 가정, 답한 질문)을 늘 넣는다. 처음 쓰기에는 항목이 없어 빈다 | 반영이 아닌 다시 쓰기에서도 확정 내용이 되돌아가지 않게 |
| 새 토큰 | `⟦확인 Q-n⟧`: 답한 질문만 남긴다. 054 `verifyBody`에 한 갈래를 더한다 | 054 토큰 규칙과 같다 |
| 확정판 | 새 표 `ai_proposal_release`. 장은 `ai_proposal_section` id 목록(판은 이미 바뀌지 않는다), 추적표·지적·항목 상태·경고 수는 jsonb 사본 | 장 본문은 판이 불변이라 복사하지 않는다 |
| 판 비교 | 두 판(또는 지금)의 장 id·키, 항목 상태, 추적표 상태를 비교 | 글자 비교는 하지 않는다(명세) |
| 회의록에서 찾기 | 동기 호출 1회(백그라운드 아님). 054 문서 읽기(`ProposalDocuments`)로 그 문서만 읽고 `submit_followup_suggestions`로 받는다. 저장하지 않는다 | 사람이 받기·버리기를 고른다 |
| 찾기 한도 | 요청마다 KST 하루 20회. `proposal.followup_suggested` 감사 기록 수로 센다 | 새 표 없이 센다 |

## 단계

### 1. 데이터·도메인 (api)

- 마이그레이션 `0045_proposal_followup`
  - `ai_proposal_item`: request_id, key, kind(`assumption`·`question`), status, content, document_id(프로젝트 문서, null), note, applied_status, applied_content, applied_at, updated_by, updated_at. PK(request_id, key). 상태 값 검사(check).
  - `ai_proposal_release`: id, request_id, number, note, section_ids uuid[], matrix·findings·items·warnings jsonb, finalized_by, created_at. unique(request_id, number)
- `domain/proposal-followup.ts`
  - 상태 표(`ASSUMPTION_STATUSES`, `QUESTION_STATUSES`), 입력 검사(바뀜·틀림·답함은 내용 필수, 길이)
  - `rewrites(status)`, `pending(item)`
  - `affectedSections(item, sections)`: 가정 토큰 찾기, 질문 affects
  - `followupInstruction(items)`: 장에 걸린 항목들의 지시문
  - `confirmedBlock(outline, items)`: 장 쓰기 입력용 확정 사항
  - `releaseWarnings(view)`: 미확인·미답·미대응·어긋남 지적·실패 장 수
  - `compareReleases(a, b)`
- `domain/proposal.ts`: `classifyToken`에 `⟦확인 Q-n⟧`(kind `answer`), `readableTokens`에 `(고객 확인 Q-n)`, 마크다운 내보내기에 머리·부록

### 2. 실행 (api)

- `proposal-step.ts`
  - `writeSection`이 항목을 읽어 확정 사항 블록을 입력에 더한다. `verifyBody`는 `⟦확인 Q-n⟧`을 답한 질문만 남긴다.
  - `apply(run, actor, { sections: {id,key}[], itemKeys, instruction })`: 장 병렬 쓰기 → 성공한 장들 점검 → 반영된 항목 표시(항목의 영향 장이 모두 성공했을 때만)
  - `suggest(run, actor, document)`: 문서 읽기 → 모델 1회 → 후보(쪽·근거 문장은 문서 쪽 수로 검사)
- `proposal-prompts.ts`: `PROPOSAL_PROMPT_VERSION = 'r2'`, 장 지시문에 확정 사항·`⟦확인 Q-n⟧` 규칙, `PROPOSAL_SUGGEST` 지시문
- `agent-runner.ts`: `applyFollowup(requestId, actor, plan)`

### 3. 응용·API (api)

- `proposal-followup.queries.ts`(새로)
  - `updateItem`, `applyPreview`, `apply`(202, 백그라운드), `suggest`, `release`, `releases`, `releaseView`, `compare`
  - 확정 막기: 쓰는 장·반영 대기. 경고는 `acknowledgedWarnings`가 없으면 409와 경고 목록
  - 확정판이 있는 요청에서도 초안 작업은 계속된다
- `ProposalQueries.view`에 항목 상태·반영 대기 수·확정판 요약을 더하고, `releaseView`는 같은 보기를 판 사본으로 만든다
- `export`에 `release`
- 권한: 쓰기는 `canWriteProposal`, 보기는 `access.proposal`
- 감사: `proposal.item_updated`, `proposal.followup_applied`, `proposal.finalized`, `proposal.followup_suggested`(+ `project_document.sent_to_ai`)
- 컨트롤러·DTO·OpenAPI·api-client 다시 생성
- 채팅 `get_advice` 제안 요약에 항목 상태·확정판 번호를 더한다

### 4. 화면 (web)

- `proposal/item-dialog.tsx`: 상태 바꾸기(상태, 내용/답, 근거 문서/메모)
- `proposal/decisions-tab`(기존 `DecisionsTab` 분리): 항목 줄 상태 칩·기댄 장·반영 대기, "회의록에서 찾기"
- `proposal/suggest-dialog.tsx`: 문서 고르기(054 picker 재사용, 1개) → 후보 받기·버리기
- `proposal/apply-bar.tsx` + `apply-dialog.tsx`: 반영 대기 요약, 영향 장 미리 보기·고치기, 덧붙일 지시
- `proposal/release-*.tsx`: 확정 대화상자(경고·메모), 판 고르기, 읽기 전용 판 보기, 비교 화면
- `proposal-markdown.tsx`: 가정 칩 상태 색, `⟦확인 Q-n⟧` 칩(`proposal-tokens.ts`)
- 메시지(ko.json), 감사 동작 이름

### 5. 테스트

- api 단위: 반영 대기 판정 표, 영향 장, 지시문·확정 사항, 경고 계산, 판 비교, `⟦확인 Q-n⟧` 검증·내보내기
- api 통합(`proposal-followup.int.spec.ts`, 각본 모델)
  - 항목 바꾸기 → 반영 대기·영향 장 → 반영 → 새 판·반영됨·점검 갱신
  - 되돌리기(바뀜 → 확인됨) 다시 대기
  - 확정: 막기(쓰는 중·반영 대기), 경고 409 → 확인 후 확정, 판 보기·내보내기(부록), 비교
  - 회의록에서 찾기 후보·한도
  - 권한(다른 부문 404, 수행팀 비PM 거부)·감사
- web 단위: 토큰·칩 상태

### 6. 문서

- 사용자 안내 `09-ai-advisor.md` 9.8에 "팔로업 반영과 확정" 절
- ADR은 쓰지 않는다(054 근거 규칙 안의 확장)

## 위험

- **영향 장이 너무 많음**: 개요 장은 거의 모든 가정을 쓴다. 미리 보기에서 사람이 빼게 한다. 반영 1회에 장 상한 10.
- **반영 중 다른 반영·다시 쓰기**: 쓰는 장이 있으면 반영을 막는다(409).
- **확정 사항이 길어짐**: 가정 15·질문 10 상한(054)이라 블록은 몇 천 자 안이다.

## 확인 방법

- `pnpm typecheck && pnpm lint && pnpm test && pnpm test:int`
- 로컬: 01a258d1 제안 초안에서 가정 하나를 "바뀜"으로 바꾸고 반영해 장이 다시 써지는지, 확정 → 내보내기 부록을 눈으로 본다(실제 모델 반영은 사용자 확인 후).
