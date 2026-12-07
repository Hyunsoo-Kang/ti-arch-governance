# 030 알림은 이 저장소의 실행만

## 문제

저장소를 공개로 바꾸면 다른 사람이 fork에서 PR을 보낼 수 있고, 그 PR의 ci·e2e 결과도 `workflow_run`으로 알림 workflow를 깨워
팀 Google Chat에 카드가 올라간다(외부인의 커밋 제목·이름 포함).

## 변경

- `notify.yml`: `workflow_run.head_repository`가 이 저장소일 때만 알린다. 같은 저장소의 push·PR 알림은 그대로.
