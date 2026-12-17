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

comment on table public.app_data is 'ERP 전체 상태 (AppData JSON). API는 service role 로만 읽기/쓰기.';

-- 선택: 예전 샘플 테이블을 쓰던 경우에도 app_data 만 있으면 됩니다.

alter table public.app_data enable row level security;

-- anon / authenticated 클라이언트는 직접 접근 불가 (Next.js API + service role 사용)
-- 정책을 추가하지 않으면 RLS 가 모든 직접 접근을 차단합니다.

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