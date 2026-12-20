-- INFOCS ERP — 업체 간 이관 (재고·파양) + 업체별 이관 매출 정산
-- schema-entity-rows.sql 실행 후 SQL Editor에서 실행하세요.

create table if not exists public.erp_inter_tenant_transfers (
  id text primary key,
  kind text not null check (kind in ('adoption', 'surrender')),
  status text not null default 'awaiting_approvals',
  from_tenant_id text not null,
  to_tenant_id text not null,
  source_record_id text not null,
  target_record_id text,
  receiver_management_no text,
  receiver_cost_amount numeric not null default 0,
  sender_revenue numeric not null default 0,
  receiver_revenue numeric not null default 0,
  original_total_cost numeric,
  source_snapshot jsonb not null,
  notes text not null default '',
  created_at timestamptz not null default now(),
  created_by_username text not null,
  created_by_name text not null,
  from_approved_at timestamptz,
  from_approved_by text,
  to_approved_at timestamptz,
  to_approved_by text,
  executed_at timestamptz,
  executed_by_username text,
  executed_by_name text,
  rejected_at timestamptz,
  rejected_by text,
  reject_reason text
);

create index if not exists erp_inter_tenant_transfers_status_idx
  on public.erp_inter_tenant_transfers (status, created_at desc);

create index if not exists erp_inter_tenant_transfers_from_idx
  on public.erp_inter_tenant_transfers (from_tenant_id, created_at desc);

create index if not exists erp_inter_tenant_transfers_to_idx
  on public.erp_inter_tenant_transfers (to_tenant_id, created_at desc);

-- 업체별 이관 매출(±) — 세무/대시보드 집계용
create table if not exists public.erp_transfer_settlements (
  tenant_id text not null,
  id text not null,
  transfer_id text not null,
  executed_at timestamptz not null,
  kind text not null,
  direction text not null check (direction in ('out', 'in')),
  peer_tenant_id text not null,
  peer_tenant_name text not null default '',
  entity_label text not null default '',
  revenue_amount numeric not null,
  notes text not null default '',
  primary key (tenant_id, id)
);

create index if not exists erp_transfer_settlements_tenant_date_idx
  on public.erp_transfer_settlements (tenant_id, executed_at desc);

alter table public.erp_inter_tenant_transfers disable row level security;
alter table public.erp_transfer_settlements disable row level security;
grant all on table public.erp_inter_tenant_transfers to service_role;
grant all on table public.erp_transfer_settlements to service_role;
grant all on table public.erp_inter_tenant_transfers to postgres;
grant all on table public.erp_transfer_settlements to postgres;