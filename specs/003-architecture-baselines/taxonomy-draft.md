# 기술 분류 체계·항목 스펙 초안 (검토용)

상태: 초안 — 검토 후 spec/plan/data-model에 반영한다.

## 1. 원칙

- 분류는 **대분류 > 소분류** 2단계다. 기준 항목은 **소분류**에 속한다.
- 스펙 틀은 **소분류마다** 정한다. 작성자는 틀의 칸을 채우고, 필요하면 칸을 **자유롭게 더할** 수 있다(이름·값).
- 스펙 칸 형식: `텍스트` · `숫자(단위, 최소/최대 의미)` · `선택(보기 목록)` · `예/아니오` · `날짜`.
- 모든 스펙 칸은 선택 입력이다(비우면 "제한 없음"). 필수로 할 칸은 검토 후 정한다.
- 분류·스펙 틀은 관리자가 분류 관리 화면에서 고친다. 승인된 기준선은 승인 당시의 값을 그대로 보존한다(불변).

## 2. 분류 체계와 스펙 틀

표기: 소분류 — 스펙 틀 칸 (형식) · 예시 기술

### 인프라
| 소분류 | 스펙 틀 | 예시 기술 |
|---|---|---|
| 서버·OS | OS 아키텍처(선택: x86_64/arm64) · 지원 종료일(날짜) · 커널/패치 정책(텍스트) | RHEL, Rocky Linux, Ubuntu LTS, Windows Server, CentOS |
| 물리 서버 | CPU 코어(숫자, 최소) · 메모리(GB, 최소) · 전원/디스크 이중화(예/아니오) | Dell PowerEdge, HPE ProLiant |
| 가상화 | 하이퍼바이저 버전(텍스트) · HA 구성(예/아니오) | VMware vSphere, Hyper-V, OpenStack |
| 스토리지 | 유형(선택: 블록/파일/오브젝트) · 암호화(예/아니오) · IOPS(숫자, 최소) | NetApp ONTAP, Ceph, Amazon S3 |
| 네트워크 | 대역폭(Gbps, 최소) · 이중화(예/아니오) | Cisco, F5 BIG-IP, NGINX |

### 클라우드
| 소분류 | 스펙 틀 | 예시 기술 |
|---|---|---|
| 클라우드 플랫폼 | 사용 형태(선택: 퍼블릭/프라이빗/하이브리드) · 허용 리전(텍스트) · 계정 구조(텍스트) | AWS, Microsoft Azure, Google Cloud, NCP |
| 컴퓨팅 | 인스턴스 계열(텍스트) · vCPU(숫자, 최소) · 메모리(GB, 최소) · 구매 방식(선택: 온디맨드/예약/스팟) | Amazon EC2, Azure VM |
| 관리형 데이터베이스 | 엔진(텍스트) · 다중 AZ(예/아니오) · 백업 보존(일, 최소) | Amazon RDS, Amazon Aurora, Azure SQL |
| 서버리스 | 런타임(텍스트) · 최대 실행 시간(초) | AWS Lambda, Azure Functions |
| IaC | 상태 저장소(텍스트) · 모듈 레지스트리(텍스트) | Terraform, AWS CloudFormation |

### 컨테이너
| 소분류 | 스펙 틀 | 예시 기술 |
|---|---|---|
| 오케스트레이션 | 운영 형태(선택: 관리형/자체 구축) · 노드 OS(텍스트) · 최소 노드 수(숫자) | Kubernetes, Amazon EKS, Red Hat OpenShift |
| 런타임·이미지 | 베이스 이미지(텍스트) · 이미지 서명(예/아니오) · 취약점 스캔(예/아니오) | Docker, containerd, Harbor |
| 배포·서비스 메시 | 배포 방식(선택: GitOps/파이프라인) | Helm, Argo CD, Istio |

### 백엔드
| 소분류 | 스펙 틀 | 예시 기술 |
|---|---|---|
| 언어 | 배포판(텍스트) · LTS만 허용(예/아니오) | Java, Kotlin, Python, Go, Node.js, C#/.NET |
| 프레임워크 | 기반 언어 버전(텍스트) · 필수 모듈(텍스트) | Spring Boot, Spring Framework, NestJS, FastAPI, ASP.NET Core |
| WAS·런타임 | 힙 메모리(GB, 최소) · 클러스터링(예/아니오) | Apache Tomcat, JEUS, WebLogic, WildFly |
| 배치·스케줄링 | 재시작 지원(예/아니오) | Spring Batch, Quartz |

### 프론트엔드
| 소분류 | 스펙 틀 | 예시 기술 |
|---|---|---|
| 언어 | 엄격 모드(예/아니오) | TypeScript, JavaScript |
| 웹 프레임워크 | 렌더링 방식(선택: CSR/SSR/SSG/혼합) | React, Next.js, Vue.js, Angular |
| UI 라이브러리·디자인 시스템 | 접근성 기준(텍스트, 예: WCAG 2.2 AA) | MUI, Ant Design, Tailwind CSS, shadcn/ui |
| 상태 관리·데이터 | — (자유 추가) | Redux Toolkit, TanStack Query, Zustand |
| 모바일 | 최소 OS 버전(텍스트) · 배포 방식(선택: 네이티브/하이브리드) | Flutter, React Native, Swift, Kotlin(Android) |

### 데이터
| 소분류 | 스펙 틀 | 예시 기술 |
|---|---|---|
| 관계형 DB | 이중화(선택: 없음/Active-Standby/Active-Active) · 문자셋(텍스트) · 백업 주기(텍스트) | PostgreSQL, Oracle Database, MySQL, MariaDB, SQL Server, Tibero |
| NoSQL·캐시 | 영속성(예/아니오) · 클러스터 모드(예/아니오) | Redis, MongoDB, Cassandra |
| 검색 | 샤드 복제 수(숫자, 최소) | Elasticsearch, OpenSearch |
| 분석·데이터 플랫폼 | 저장 형식(텍스트) | Apache Spark, Airflow, Databricks, Snowflake |

### 메시징·연계
| 소분류 | 스펙 틀 | 예시 기술 |
|---|---|---|
| 메시지 브로커 | 복제 계수(숫자, 최소) · 보존 기간(일) · 전달 보장(선택: 최대1회/최소1회/정확히1회) | Apache Kafka, RabbitMQ, IBM MQ, Amazon SQS |
| API 방식 | 문서화 형식(텍스트, 예: OpenAPI 3.1) | REST, gRPC, GraphQL |
| API 게이트웨이 | 인증 방식(텍스트) · 호출 제한(예/아니오) | Kong Gateway, AWS API Gateway, Apigee |
| EAI·파일 연계 | 전송 암호화(예/아니오) | SFTP, MFT 솔루션 |

### 보안
| 소분류 | 스펙 틀 | 예시 기술 |
|---|---|---|
| 인증·인가 | 프로토콜(텍스트) · MFA 필수(예/아니오) | Keycloak, OAuth 2.0, OpenID Connect, SAML |
| 암호화 | 알고리즘(텍스트) · 키 길이(bit, 최소) | TLS 1.3, AES-256 |
| 비밀·키 관리 | 교체 주기(일, 최대) | HashiCorp Vault, AWS KMS |
| 보안 점검 | 점검 주기(텍스트) | SonarQube, Trivy |

### 관측·운영
| 소분류 | 스펙 틀 | 예시 기술 |
|---|---|---|
| 메트릭·모니터링 | 보존 기간(일, 최소) | Prometheus, Grafana, Datadog |
| 로그 | 보존 기간(일, 최소) · 개인정보 마스킹(예/아니오) | ELK Stack, Loki |
| 분산 추적 | 샘플링 비율(%) | OpenTelemetry, Jaeger |

### DevOps
| 소분류 | 스펙 틀 | 예시 기술 |
|---|---|---|
| 형상 관리 | 브랜치 보호(예/아니오) | GitLab, GitHub, Bitbucket |
| CI/CD | 승인 단계(예/아니오) | Jenkins, GitLab CI, GitHub Actions |
| 아티팩트 저장소 | — (자유 추가) | Nexus, Artifactory |

### AI
| 소분류 | 스펙 틀 | 예시 기술 |
|---|---|---|
| ML 프레임워크 | — (자유 추가) | PyTorch, TensorFlow |
| LLM·모델 서빙 | 호스팅(선택: 사내/외부 API) · 데이터 반출 허용(예/아니오) | 사내 LLM, 외부 LLM API, vLLM |
| 벡터 DB | — (자유 추가) | pgvector, Milvus |

## 3. 기술 간 관계

공유 기술 목록의 기술끼리 관계를 둔다. 관계는 기준선이 아니라 **기술 목록**에 속하며(모든 기준선이 같이 씀), 관리자·아키텍트가 기술 관리 화면에서 고친다.

| 관계 | 뜻 | 예 | 방향 표기 |
|---|---|---|---|
| 동작 기반 (runs-on) | A는 B 위에서 동작한다 | Spring Boot → Java, Next.js → React, NestJS → Node.js | A가 B를 필요로 함 |
| 제공 (provided-by) | A는 B가 제공하는 서비스다 | Amazon EKS → AWS, Amazon RDS → AWS, Azure Functions → Azure | A가 B에 속함 |
| 구현 (implements) | A는 B 규격·방식을 구현한다 | Keycloak → OpenID Connect, Kong Gateway → REST | A가 B를 따름 |
| 후속 (succeeds) | A는 B의 후속·대체 기술이다 | Rocky Linux → CentOS, OpenSearch → Elasticsearch | A가 B를 대신함 |

- 관계에 **버전 조건**을 텍스트로 붙일 수 있다(예: `Spring Boot 3.x → Java 17 이상`).
- 순환(A→B→A)과 자기 자신 관계는 막는다. 기술을 병합하면 관계도 병합 대상으로 옮긴다.

### 관계를 쓰는 곳

- **사전 검사(경고)**: 기준선의 유효 항목 중 A가 `표준/허용`인데 A의 동작 기반·제공 기술 B가 같은 기준선에서 `금지`이거나 `퇴출 예정`이면 경고한다
  (예: "Spring Boot는 표준인데 동작 기반인 Java 8 이하가 금지 — 버전 조건 확인"). B가 기준선에 아예 없으면 안내만 한다.
- **편집기**: 항목 기술을 고르면 "함께 정할 기술" 제안을 보여 준다(예: Spring Boot를 넣으면 Java 항목 추가 제안). 후속 관계가 있는 기술을 퇴출 예정·금지로 두면 대체 항목 후보로 후속 기술을 먼저 보인다.
- **상세·기술 기준표**: 항목·카드 패널에 "동작 기반: Java", "제공: AWS", "후속: Rocky Linux"를 보여 주고, 해당 기술 항목으로 이동한다.
  기준표에서 기술을 고르면 관계로 이어진 기술 카드를 강조한다(스택 보기).
- **기술 관리 화면**: 기술 상세에 관계 목록(나가는 관계·들어오는 관계)과 추가·삭제.

## 4. 화면에서 달라지는 점 (요약)

- **편집기**: 카테고리 고르기가 "대분류 > 소분류"로 묶이고, 소분류를 고르면 그 스펙 칸이 항목 아래 나타난다. "스펙 칸 추가"로 자유 칸을 더한다.
- **상세**: 항목 줄에 스펙을 짧은 칩으로 보여 준다(예: `vCPU ≥ 4` `메모리 ≥ 16GB` `Temurin`). 표는 대분류 > 소분류로 묶는다.
- **기술 기준표**: 행이 대분류이고, 펼치면 소분류별로 나뉜다. 카드에 핵심 스펙 1~2개를 보인다.
- **버전 비교**: 스펙 값 변경도 항목 단위 변경으로 보여 준다(예: `메모리 ≥ 8GB → 16GB`).
- **분류 관리(관리자)**: 대·소분류와 소분류별 스펙 틀을 고친다.

## 5. 기존 데이터 이전

- 기존 9개 카테고리의 항목은 기술마다 새 소분류로 옮긴다(예: Java → 백엔드 > 언어, CentOS → 인프라 > 서버·OS).
- 기존 항목은 스펙이 비어 있는 채로 이전된다. 승인본의 본문은 바꾸지 않고, 읽을 때 새 분류로 보여 준다.
- 기술 목록 seed에 기본 관계를 함께 넣는다(Spring Boot→Java, EKS→AWS, Rocky Linux→CentOS 등).

## 6. 검토해 주실 점

1. 대분류 11개·소분류 구성이 맞는지(빼거나 더할 것)
2. 소분류별 스펙 칸이 실무에서 쓰는 것인지
3. 필수로 해야 할 스펙 칸이 있는지
4. 관계 종류 4가지(동작 기반·제공·구현·후속)로 충분한지
5. 관계 위반을 사전 검사에서 **경고**로 둘지, 검토 요청을 **막을지**
