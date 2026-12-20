-- INFOCS ERP — 대용량 업무 데이터를 row 단위로 분리 (테넌트별)
-- schema.sql · schema-tenants.sql 실행 후 SQL Editor에서 실행하세요.

-- 분양·재고 (adoptions)
create table if not exists public.erp_adoptions (
  tenant_id text not null,
  id text not null,
  payload jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (tenant_id, id)
);

create index if not exists erp_adoptions_tenant_updated_idx
  on public.erp_adoptions (tenant_id, updated_at desc);

-- 호텔
create table if not exists public.erp_hotels (
  tenant_id text not null,
  id text not null,
  payload jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (tenant_id, id)
);

create index if not exists erp_hotels_tenant_updated_idx
  on public.erp_hotels (tenant_id, updated_at desc);

-- 파양
create table if not exists public.erp_surrenders (
  tenant_id text not null,
  id text not null,
  payload jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (tenant_id, id)
);

create index if not exists erp_surrenders_tenant_updated_idx
  on public.erp_surrenders (tenant_id, updated_at desc);

-- 전자계약 문서 (서명·본문이 큼)
create table if not exists public.erp_contract_documents (
  tenant_id text not null,
  id text not null,
  payload jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (tenant_id, id)
);

create index if not exists erp_contract_documents_tenant_updated_idx
  on public.erp_contract_documents (tenant_id, updated_at desc);

-- 지출 (누적 시 커짐)
create table if not exists public.erp_expenses (
  tenant_id text not null,
  id text not null,
  payload jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (tenant_id, id)
);

create index if not exists erp_expenses_tenant_updated_idx
  on public.erp_expenses (tenant_id, updated_at desc);

do $$
declare
  t text;
begin
  foreach t in array array[
    'erp_adoptions',
    'erp_hotels',
    'erp_surrenders',
    'erp_contract_documents',
    'erp_expenses'
  ]
  loop
    execute format('alter table public.%I disable row level security', t);
    execute format('grant all on table public.%I to service_role', t);
    execute format('grant all on table public.%I to postgres', t);
  end loop;
end $$;