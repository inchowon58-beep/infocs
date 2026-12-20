-- INFOCS ERP — 전자계약 도장·서명 이미지 (Supabase Storage)
-- schema-entity-rows.sql 실행 후 SQL Editor에서 실행하세요.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'erp-contract-assets',
  'erp-contract-assets',
  true,
  2097152,
  array['image/png', 'image/jpeg', 'image/webp', 'image/gif']::text[]
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- 공개 버킷: 객체 URL로 계약서·고객 서명 페이지에서 이미지 표시
-- 업로드는 Next.js API (service_role) 만 수행합니다.