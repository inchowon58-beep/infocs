-- INFOCS ERP — 업체(테넌트) 레지스트리 + 업체별 app_data 테이블
-- schema.sql 실행 후 이 파일을 SQL Editor에서 실행하세요.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- 플랫폼 전체 마스터 (모든 업체 관리)
-- ---------------------------------------------------------------------------
create table if not exists public.erp_platform_settings (
  id text primary key default 'default',
  master_username text not null,
  master_password text not null,
  updated_at timestamptz not null default now()
);

alter table public.erp_platform_settings disable row level security;
grant all on table public.erp_platform_settings to service_role;
grant all on table public.erp_platform_settings to postgres;

insert into public.erp_platform_settings (id, master_username, master_password)
values ('default', 'infocs', 'infocs070207')
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- 업체 목록 (업체 마스터 계정 + 데이터가 들어갈 테이블 이름)
-- data_table 예: tm_genipet_app_data (기존 단일 DB는 app_data 유지)
-- ---------------------------------------------------------------------------
create table if not exists public.erp_tenants (
  id text primary key,
  name text not null,
  data_table text not null unique,
  master_username text not null,
  master_password text not null,
  active boolean not null default true,
  enabled_modules jsonb not null default '{
    "dogAdoption": true,
    "catAdoption": true,
    "hotel": true,
    "surrender": true
  }'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists erp_tenants_active_idx on public.erp_tenants (active);

alter table public.erp_tenants disable row level security;
grant all on table public.erp_tenants to service_role;
grant all on table public.erp_tenants to postgres;

-- 기존 설치: 단일 app_data → 업체 id default
insert into public.erp_tenants (
  id,
  name,
  data_table,
  master_username,
  master_password,
  active
)
values (
  'default',
  '지니펫',
  'app_data',
  'store_master',
  'store070207',
  true
)
on conflict (id) do update set
  name = excluded.name,
  data_table = excluded.data_table,
  active = excluded.active;

update public.erp_tenants
set name = '지니펫'
where id = 'default'
   or name like '%기본 업체%'
   or name like '%기존 데이터%';

-- ---------------------------------------------------------------------------
-- 신규 업체용 app_data 테이블 생성 (서비스 롤 전용 RPC)
-- ---------------------------------------------------------------------------
create or replace function public.erp_create_tenant_data_table(p_table_name text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_table_name !~ '^[a-z][a-z0-9_]{0,62}_app_data$'
     and p_table_name <> 'app_data' then
    raise exception 'invalid table name: %', p_table_name;
  end if;

  execute format(
    'create table if not exists public.%I (
      id text primary key default ''default'',
      data_version text not null default ''dec2026-phone-v1'',
      payload jsonb not null,
      updated_at timestamptz not null default now()
    )',
    p_table_name
  );

  execute format(
    'create index if not exists %I on public.%I (updated_at desc)',
  quote_ident(p_table_name || '_updated_at_idx'),
    p_table_name
  );

  execute format('grant all on table public.%I to service_role', p_table_name);
  execute format('grant all on table public.%I to postgres', p_table_name);
  execute format('alter table public.%I disable row level security', p_table_name);
end;
$$;

grant execute on function public.erp_create_tenant_data_table(text) to service_role;