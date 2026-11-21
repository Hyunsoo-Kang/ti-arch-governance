-- 쓰인 적 없는 분류 값은 지울 수 있다. 산출물에 붙은 값은 artifact_term 외래키(RESTRICT)가 삭제를 막는다(FR-028)
DROP TRIGGER IF EXISTS taxonomy_term_no_delete ON "taxonomy_term";
