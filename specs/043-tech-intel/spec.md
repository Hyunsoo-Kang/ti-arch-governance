# 043 기술 동향 배치: 공식 릴리스·지원 종료·취약점

## 목적

기술 기준표에 올라 있는 기술마다 공식 출처에서 새 릴리스·지원 종료·알려진 취약점을 매일 가져와 보여 주고, 새 소식만 Google Chat 웹훅으로 알린다. 기준선 자체는 바꾸지 않는다(검토·승인을 거치는 문서라 사람이 고친다).

## 출처

- **endoflife.date** (`/api/v1/products/{slug}/`): 릴리스 주기, 주기별 최신 버전·지원 종료일, 패키지 식별자(purl).
- **OSV.dev** (`POST /v1/query`, purl + 버전): 그 버전에 해당하는 취약점(CVE, 심각도).
- 둘 다 공개 API, 키 없음. 동시 4건, 요청당 15초 제한.

## 배치 (`GET /api/v1/internal/cron/tech-intel`, 매일 07:00 KST — 매일 배치 묶음 `internal/cron/daily`의 마지막 일)

1. 대상: 승인·활성 기준선에 올라 있는 기술과 그 최소 허용 버전들.
2. 출처 자동 연결: 출처가 비어 있고 관리자가 정하지 않은 기술은 이름·별칭이 endoflife.date 제품(이름·표시 이름·별칭)과 똑같으면(공백·점·하이픈 무시, 하나만 맞을 때) 잇는다. OSV 패키지는 그 제품의 purl 중 OSV가 아는 생태계(maven·npm·pypi·nuget 등) 첫 것.
3. 릴리스·지원 종료 저장(`technology_intel`), 최소 버전의 취약점 저장(`technology_vulnerability`, 다음 확인에서 안 나오면 지움).
4. 소식: 새 최신 릴리스(이전 값이 있을 때만), 최소 버전 주기의 지원 종료·90일 안 종료, 최소 버전의 취약점.
5. 알림: 아직 알리지 않은 소식만(`technology_intel_notice` 선점) 카드 한 장으로. 보내기가 실패하면 선점도 되돌려 다음에 다시 보낸다. 웹훅이 없으면 알리지도 기록하지도 않는다.

## 화면 (기술 기준표)

- 카드: 최소 버전이 지원 종료·종료 임박이면 배지, 취약점이 있으면 수(높음 이상이면 빨강).
- 상세 패널 '공식 동향': 최신 릴리스, 최소 버전 주기의 지원 상태, 취약점 상위 5건(osv.dev 링크), 출처·확인 시각·실패 이유.
- 관리자: '동향 지금 확인'(`POST /api/v1/tech-intel/run`), '출처 고치기'(`PUT /api/v1/technologies/{id}/intel-source`; 정하면 자동 연결이 덮어쓰지 않음, 둘 다 비우면 다시 자동). 출처가 바뀌면 이전 출처로 모은 값은 지운다.

## 알림 봇

- 웹훅: API 환경 변수 `TECH_INTEL_WEBHOOK_URL`(Google Chat). 비우면 수집만.
- 아바타: `apps/web/public/bot/tech-radar.png`(256px, 원형으로 잘려도 보이게) — Google Chat에서 웹훅을 만들 때 아바타 URL로 `https://<웹 주소>/bot/tech-radar.png`. 카드 머리에도 같은 그림.

## 운영 반영

1. 병합 후 db-migrate 워크플로로 `0036_tech_intel` 반영.
2. Google Chat 스페이스에 웹훅 추가(이름 예 'TI 기술 레이더', 아바타 위 URL) → API 프로젝트 환경 변수 `TECH_INTEL_WEBHOOK_URL`.
3. 첫 실행은 지금 있는 취약점·지원 종료를 한 번에 알린다(이후로는 새 것만).
