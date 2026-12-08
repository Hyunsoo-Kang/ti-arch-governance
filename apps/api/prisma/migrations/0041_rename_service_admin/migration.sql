-- 운영 관리자 계정 주소를 admin-ti-arch@asianaidt.com → admin@asianaidt.com 으로 바꾼다.
-- 계정을 새로 만들지 않고 주소만 바꿔 역할·작성/승인 이력·감사 기록을 그대로 잇는다.
-- 옛 주소가 없거나(로컬·CI DB) 새 주소가 이미 있으면 아무것도 바꾸지 않는다.
UPDATE "app_user"
SET "email" = 'admin@asianaidt.com', "updated_at" = CURRENT_TIMESTAMP
WHERE "email" = 'admin-ti-arch@asianaidt.com'
  AND NOT EXISTS (SELECT 1 FROM "app_user" WHERE "email" = 'admin@asianaidt.com');
