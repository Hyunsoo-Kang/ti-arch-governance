export const TAXONOMY_TERMS = [
  { scheme: 'architect_area', code: 'aa', label: '애플리케이션(AA)', sortOrder: 0 },
  { scheme: 'architect_area', code: 'ta', label: '기술(TA)', sortOrder: 1 },
  { scheme: 'architect_area', code: 'da', label: '데이터(DA)', sortOrder: 2 },
  { scheme: 'tech_category', code: 'cloud', label: '클라우드', sortOrder: 0 },
  { scheme: 'tech_category', code: 'container', label: '컨테이너·오케스트레이션', sortOrder: 1 },
  { scheme: 'tech_category', code: 'database', label: '데이터베이스', sortOrder: 2 },
  { scheme: 'tech_category', code: 'messaging', label: '메시징·이벤트', sortOrder: 3 },
  { scheme: 'tech_category', code: 'integration', label: '연계·API', sortOrder: 4 },
  { scheme: 'tech_category', code: 'security', label: '보안·인증', sortOrder: 5 },
  { scheme: 'tech_category', code: 'observability', label: '관측·운영', sortOrder: 6 },
  { scheme: 'tech_category', code: 'frontend', label: '프론트엔드', sortOrder: 7 },
  { scheme: 'tech_category', code: 'ai', label: 'AI·데이터 분석', sortOrder: 8 },
] as const
