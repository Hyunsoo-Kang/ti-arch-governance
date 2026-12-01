-- 006: 증빙 참조 종류(research C7). 평가 버전 → 리뷰·ADR 버전 인용. 재검토 전파·하류 조회는 relation과 무관하게 동작한다
ALTER TYPE "ReferenceRelation" ADD VALUE IF NOT EXISTS 'evidence';
