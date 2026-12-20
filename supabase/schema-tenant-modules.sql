-- 업체별 사용 메뉴 (강아지·고양이·호텔·파양)
-- schema-tenants.sql 실행 후 SQL Editor에서 실행하세요.

alter table public.erp_tenants
  add column if not exists enabled_modules jsonb not null default '{
    "dogAdoption": true,
    "catAdoption": true,
    "hotel": true,
    "surrender": true
  }'::jsonb;

update public.erp_tenants
set enabled_modules = '{
  "dogAdoption": true,
  "catAdoption": true,
  "hotel": true,
  "surrender": true
}'::jsonb
where enabled_modules is null;