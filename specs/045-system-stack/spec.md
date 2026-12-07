# 045 시스템 서버 구성과 버전 점검

## 왜

기술 동향 배치(043)는 기준선의 **최소 허용 버전**만 봤다. 실제로 운영 중인 시스템이 어떤 버전을 쓰는지는 몰라서, 지원이 끝났거나 취약점이 있는 버전이 깔려 있어도 미리 알 수 없었다.

## 무엇

- **시스템 서버 구성**: 시스템마다 서버 묶음과 그 위 구성 요소를 정확한 버전으로 기록한다. 같은 시스템을 쓰는 프로젝트는 같은 구성을 본다.
  - 서버 묶음: 역할(WEB·WAS·AP·DB·배치·기타), 환경(운영·검증·개발), 이름, 대수, CPU 코어, 메모리(GB)
  - 구성 요소: 기술(카탈로그), 설치 버전(숫자로 시작하는 정확한 버전, 범위·latest 불가), 메모. OS도 구성 요소로 넣는다.
- **누가**: 관리자, 그 시스템 부문의 아키텍트·수행팀이 고친다. 부문을 볼 수 있는 사람은 읽는다.
- **화면**
  - 프로젝트 상세 '운영 구성': 연결된 시스템마다 서버와 구성 요소, 버전별 지원 종료·취약점 배지, 최신 버전, 취약점 목록(osv.dev)
  - `/systems/{id}/stack`: 고치기 화면(서버 추가·빼기, 구성 요소 추가·빼기, 오른쪽 요약). 동시 수정은 version으로 막는다(409).
- **배치(043 확장)**: 점검 대상에 사용 중인 시스템의 구성 요소 버전을 더한다. 웹훅 카드의 취약점·지원 종료 줄에 그 버전을 쓰는 시스템 이름을 붙인다.
- **카탈로그**: 소분류 '웹 서버'를 추가하고 WebToB, Apache HTTP Server, Microsoft IIS를 넣었다. JEUS는 이미 'WAS·런타임'에 있었다.

## API

- `GET /api/v1/systems/{id}/stack` — 서버 구성 + 구성 요소별 `intel`(TechIntelDto) + `canEdit` + `version`
- `PUT /api/v1/systems/{id}/stack` — `{ version, servers[] }` 전체 저장. 감사 `system.stack_set`(전후 요약)

## 데이터

마이그레이션 `0037_system_stack`: `system_server`, `system_component`, `system.stack_version·stack_updated_at·stack_updated_by`. 추가만 하므로 배포 전후 어느 쪽에 적용해도 된다.

## 한계

- 점검 출처(endoflife.date·OSV)에 없는 제품은 '점검 출처 없음'으로 보인다. JEUS·WebToB 같은 국산 제품, Oracle Database의 취약점은 공개 출처가 없어 수동 확인이 필요하다.
- 알림 중복 방지 열쇠는 (기술, 버전, 취약점)이다. 이미 알린 취약점 버전을 다른 시스템이 새로 쓰기 시작하면 다시 알리지 않는다(화면에는 바로 보인다).

## 시연 데이터

`seed:projects demo`가 정산 시스템(WebToB 5·JEUS 8.5·RHEL 7.9·Oracle 19c), 고객 포털(NGINX·Tomcat 9·Spring Boot 2.7), 창고 관리(Tomcat 10·Spring Boot 3.2·MySQL 8), 충전 관제(Node.js 18·NestJS 10·Redis 7) 구성을 넣는다.
