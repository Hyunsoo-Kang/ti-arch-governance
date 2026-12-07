# 034 시작 로그 줄이기

## 문제

운영(Vercel)은 콜드 스타트마다 Nest가 시작하며 모듈·경로 등록 안내(`RouterExplorer` "Mapped {…} route" 등)를 info로 수십 줄 남겼다 —
첫 요청 하나에 그 줄들이 붙어 실제 요청·오류 로그를 덮었다.

## 변경

- `PinoNestLogger.log`: 시작 안내 컨텍스트(InstanceLoader·RoutesResolver·RouterExplorer·NestFactory)는 debug로 쓴다. 운영 수준(info)에서는 안 보이고 `LOG_LEVEL=debug`면 보인다.
  "Nest application successfully started"(NestApplication)는 info로 남긴다.
