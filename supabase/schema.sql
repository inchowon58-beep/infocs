-- 지니펫 ERP — Supabase 스키마 (전체 앱 데이터)
-- Supabase 대시보드 → SQL Editor 에서 이 파일 전체를 실행하세요.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- 메인 저장소: 브라우저 localStorage 의 AppData 와 동일한 JSON 한 덩어리
-- (분양·호텔·계약·직원·감사로그 등 전부 payload 에 포함)
-- ---------------------------------------------------------------------------
create table if not exists public.app_data (
  id text primary key default 'default',
  data_version text not null default 'dec2026-phone-v1',
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

create index if not exists app_data_updated_at_idx on public.app_data (updated_at desc);

comment on table public.app_data is 'ERP 전체 상태 (AppData JSON). Next.js API + Secret/service_role 키로만 접근.';

grant usage on schema public to postgres, anon, authenticated, service_role;
grant all on table public.app_data to service_role;
grant all on table public.app_data to postgres;

-- ERP는 브라우저가 Supabase에 직접 안 붙음 → RLS 끔 (RLS만 켜 두면 anon 키로 저장 시 permission denied)
alter table public.app_data disable row level security;

-- 초기 행은 앱이 첫 로그인/로드 시 시드 데이터로 자동 생성합니다.

-- ---------------------------------------------------------------------------
-- (선택) app_settings — 과거 호환. 신규 설치는 app_data 만으로 충분합니다.
-- ---------------------------------------------------------------------------
create table if not exists public.app_settings (
  id text primary key default 'default',
  vat_rate numeric not null default 10,
  purchase_vat_deductible boolean not null default true,
  corporate_tax_rate numeric not null default 9,
  income_tax_brackets jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.app_settings enable row level security;