# 037 추이선이 절반만 그려지던 것

## 문제

대시보드 '내 할 일' 추이선(Sparkline)과 AI 지표 일별 그래프의 선이 중간에서 끊겨 보였다.
선 그리기 애니메이션이 `pathLength=1` + `stroke-dasharray: 1`인데 선은 `vector-effect: non-scaling-stroke` —
Chrome은 이때 대시 길이를 화면 픽셀로 잡아, 늘어난 SVG(`preserveAspectRatio="none"`)에서 선의 일부만 칠해진다.

## 변경

`.m-draw`를 대시 대신 `clip-path: inset()`으로 왼쪽부터 드러내게 바꾸고 `pathLength`를 뺐다. 모션 축소 설정에서는 그대로 애니메이션 없음.
