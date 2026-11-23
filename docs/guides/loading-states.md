# 로딩 상태 가이드

데이터를 불러오는 동안 화면이 깜빡이거나 크기가 바뀌지 않게 하는 규칙입니다.
목표는 하나입니다: **로딩 중 화면과 로딩 후 화면의 자리·크기가 같아야 한다.**

## 원칙

1. **"불러오는 중…" 글자는 쓰지 않는다.** 실제 내용과 같은 자리·크기의 스켈레톤을 그린다.
   화면 읽기 프로그램용 상태 문구는 `LoadingStatus`(보이지 않음)로 낸다.
2. **데이터가 없는 부분은 스켈레톤으로 흉내 내지 않는다.** 히어로(제목·이미지), 필터 줄, 표 머리글처럼
   서버에서 바로 그릴 수 있는 것은 처음부터 진짜로 그린다. 페이지 전체를 흉내 내는 `loading.tsx`는 쓰지 않는다
   (히어로가 상단바 밑으로 들어가는 `-mt-16` 같은 배치를 흉내 내지 못해 새로고침 때 상단이 깨졌다).
3. **페이지 이동 피드백은 상단 진행 막대.** `RouteProgress`(셸 레이아웃에 이미 있음)가 내부 링크 클릭부터
   주소가 바뀔 때까지 화면 맨 위 얇은 막대를 보여 준다. 화면마다 따로 만들지 않는다.
4. **높이를 좌우하는 요소는 항상 자리를 잡아 둔다.** 페이지 번호 줄처럼 데이터가 있을 때만 생기는 요소가
   표 상자 높이를 바꾸면, 행 수를 다시 계산하고 다시 불러오며 깜빡인다. 내용이 없어도 `min-h-9` 같은 자리를 유지한다.
5. **목록 오류는 표 상자 안에 보인다.** 표 위에 오류 알림이 생겼다 없어지면 표 높이가 바뀌어 행 수가 7↔8로 바뀌고
   다시 불러오는 순환이 생긴다. 오류일 때는 스켈레톤도 멈춘다(`loading = !page.isError && …`).

## 표(목록) 스켈레톤

목록 표는 화면 높이에 맞춰 행 수를 정한다(`useFitRows`). 스켈레톤도 같은 행 수·같은 행 높이로 그린다.

```tsx
const boxRef = useRef<HTMLDivElement>(null)
const { limit, rowStyle } = useFitRows(boxRef, 'adrs') // 표마다 다른 key

// 처음 불러올 때와 페이지·필터를 바꿀 때 표 전체 행을 스켈레톤으로.
// 화면 크기로 행 수만 바뀌어 다시 불러올 때는 기존 행을 그대로 둔다(깜빡임 방지).
const shownFor = useRef(filters)
if (page.data && !page.isPlaceholderData) shownFor.current = filters
const loading =
  !page.isError && (limit === null || page.isPending || (page.isPlaceholderData && shownFor.current !== filters))

<tbody className="divide-y">
  {loading ? (
    <SkeletonRows
      rows={limit ?? 0}               // 행 수를 모를 땐 그리지 않는다(임시 10줄 → 8줄로 흔들리는 것 방지)
      rowStyle={rowStyle}              // 실제 행과 같은 높이
      columns={[                       // 실제 칸과 같은 순서·같은 반응형 숨김 클래스
        { kind: 'code', className: 'hidden sm:table-cell' },
        'name',
        { kind: 'text', className: 'hidden md:table-cell' },
        'badge',
        { kind: 'date', className: 'hidden lg:table-cell' },
      ]}
    />
  ) : null}
  {items.map(...)}                     // loading 중엔 items = []
</tbody>
{loading ? <LoadingStatus label={t('loading')} /> : page.error ? <ErrorInBox /> : items.length === 0 ? <Empty /> : null}
```

### 칸 모양(`SkeletonCell`)

막대 길이는 칸 폭의 비율이 아니라 **실제 글자·배지 크기에 맞춘 고정 폭**이다. 비율로 잡으면 실제 글자보다 훨씬 길어
로딩이 끝날 때 이질감이 생긴다.

| kind | 실제 내용 | 모양 |
|---|---|---|
| `code` | ID(고정폭 글꼴) | 80px 막대 |
| `name` | 이름 한 줄 | 약 105–150px 막대 |
| `title` | 이름 + 보조 줄 | 두 줄 |
| `text` | 짧은 값(적용 범위 등) | 약 36–52px 막대 |
| `badge` | 상태 배지 | 22px 높이 알약 |
| `pill` | 역할처럼 넓은 배지 | 26px 높이 알약 |
| `num` / `date` | 오른쪽 정렬 숫자·날짜 | 짧은 막대(오른쪽) |
| `avatar` | 원 + 이름·이메일 | 원 + 두 줄 |
| `icon` | 열기 화살표 | 작은 점 |

실제 값이 기본 폭과 많이 다르면 `widths`로 행마다 돌아가며 쓸 폭을 준다.

```tsx
{ kind: 'text', className: 'px-5', widths: ['w-[114px]'] }               // 소속처럼 긴 값
{ kind: 'badge', widths: ['w-[52px]', 'w-[88px]', 'w-[74px]'] }           // 길이가 제각각인 배지
```

### 새로고침 첫 화면

`useFitRows`는 표마다 마지막으로 잰 행 수·높이를 쿠키(`tig_fit_{key}=행수:높이`)에 기억한다.
셸 레이아웃이 그 쿠키를 읽어 `FitRowsProvider`로 넘기므로, 서버가 처음 그리는 HTML부터 실제와 같은 줄 수·높이로
표 줄이 나온다. 창 크기가 달라졌으면 화면을 그리기 직전(`useLayoutEffect`)에 다시 재서 보정한다.

- 새 표를 만들면 `useFitRows(boxRef, '<고유 key>')`만 쓰면 된다. 레이아웃 수정은 필요 없다.
- 쿠키를 읽는 함수(`fitsFromCookies`)는 `shared/ui/fit-cookie.ts`에 있다. 서버 컴포넌트에서 `'use client'` 파일의
  함수를 호출하면 500 오류가 나므로 이 분리를 유지한다.
- 그 표를 처음 열거나 쿠키를 지운 직후에는 기억값이 없어, 한 번만 줄이 없다가 생긴다.

## 목록 아래 줄

모든 목록은 `ListFooter`(`shared/ui/list-footer.tsx`)를 쓴다: 왼쪽 "**총 N건** 1–8", 오른쪽 번호 페이지.
자리를 항상 잡아 두므로 데이터가 오기 전후로 표 높이가 바뀌지 않는다. 전체 건수를 모르면 `total={null}`로 왼쪽을 비운다.
커서만 주는 API라면 번호 페이지를 만들 수 없으니, API에 `page`·`total`을 더한다(감사 이력이 그렇게 바뀌었다).

## 표가 아닌 곳

| 상황 | 쓰는 것 |
|---|---|
| 댓글·검토자 후보 같은 카드 목록 | `SkeletonList rows={n}` (전체 폭) |
| 기술 기준표 같은 격자 | 같은 격자 틀에 `Skeleton` 칸 |
| 막대 하나 | `Skeleton className="h-3 w-[120px]"` |

새 화면의 스켈레톤도 같은 기준으로 맞춘다: 실제 내용의 자리·높이·대략적 길이와 같게, 데이터가 없는 부분은 진짜로.

## 확인 방법

로딩 전후를 눈으로 비교한다. Playwright에서 목록 API 응답을 몇 초 늦추고(`page.route`로 지연),
로딩 중과 로딩 후를 각각 캡처해 행 위치·막대 길이·배지 크기를 비교한다.
로그인이 필요한 캡처는 실제 메일이 나가지 않게 API를 `MAIL_DRIVER=capture SMS_DRIVER=capture`로 띄운 뒤에만 한다.

## 관련 파일

- `apps/web/src/shared/ui/skeleton.tsx` — `Skeleton`, `SkeletonRows`, `SkeletonList`, `LoadingStatus`
- `apps/web/src/shared/ui/use-fit-rows.tsx` — `useFitRows`, `FitRowsProvider`
- `apps/web/src/shared/ui/fit-cookie.ts` — 쿠키 이름·해석
- `apps/web/src/shared/ui/route-progress.tsx` — 페이지 이동 진행 막대
- `apps/web/src/shared/ui/list-footer.tsx` — 목록 아래 줄(총 건수·범위·번호 페이지)
