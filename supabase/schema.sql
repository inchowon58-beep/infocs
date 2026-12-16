-- 지니펫 내부 ERP - Supabase Schema
-- Run in Supabase SQL Editor after creating a project.

create extension if not exists "uuid-ossp";

-- App settings (tax rates, etc.)
create table if not exists app_settings (
  id text primary key default 'default',
  vat_rate numeric not null default 10,
  purchase_vat_deductible boolean not null default true,
  corporate_tax_rate numeric not null default 9,
  income_tax_brackets jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- Users (master + employees)
create table if not exists users (
  id uuid primary key default uuid_generate_v4(),
  username text unique not null,
  password_hash text not null,
  role text not null check (role in ('master', 'employee')),
  name text not null,
  title text default '',
  phone text default '',
  hire_date date,
  base_salary numeric default 0,
  incentive_type text check (incentive_type in ('margin_percent', 'per_sale', 'tiered_revenue')),
  incentive_config jsonb default '{}'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 분양 (강아지/고양이)
create table if not exists adoptions (
  id uuid primary key default uuid_generate_v4(),
  species text not null check (species in ('dog', 'cat')),
  management_no text not null,
  breed text not null,
  gender text not null,
  intake_date date not null,
  source text default '',
  kennel_location text default '',
  cost_amount numeric not null default 0,
  sale_amount numeric not null default 0,
  sale_date date,
  seller_username text,
  seller_phone text default '',
  customer_name text default '',
  customer_phone text default '',
  customer_address text default '',
  payment_method text check (payment_method in ('card', 'cash', 'transfer')),
  notes text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists adoptions_species_idx on adoptions (species);
create index if not exists adoptions_sale_date_idx on adoptions (sale_date);
create index if not exists adoptions_seller_idx on adoptions (seller_username);

-- 호텔
create table if not exists hotels (
  id uuid primary key default uuid_generate_v4(),
  check_in date not null,
  check_out date not null,
  pet_name text not null,
  species text not null check (species in ('dog', 'cat')),
  breed text default '',
  weight_kg numeric,
  guardian_name text not null,
  guardian_phone text default '',
  guardian_address text default '',
  room_no text default '',
  nightly_rate numeric not null default 0,
  extra_charges numeric not null default 0,
  total_amount numeric not null default 0,
  staff_username text,
  payment_method text,
  notes text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists hotels_check_in_idx on hotels (check_in);

-- 파양
create table if not exists surrenders (
  id uuid primary key default uuid_generate_v4(),
  intake_date date not null,
  pet_name text not null,
  species text not null check (species in ('dog', 'cat')),
  breed text default '',
  gender text default '',
  age text default '',
  prev_guardian_name text default '',
  prev_guardian_phone text default '',
  prev_guardian_address text default '',
  reason text default '',
  health_status text default '',
  management_fee numeric not null default 0,
  extra_cost numeric not null default 0,
  staff_username text,
  status text not null default '보호중',
  notes text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 지출
create table if not exists expenses (
  id uuid primary key default uuid_generate_v4(),
  expense_date date not null,
  category text not null,
  description text not null,
  amount numeric not null,
  payment_type text default '',
  notes text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists expenses_date_idx on expenses (expense_date);

-- 월별 급여 수동 조정
create table if not exists payroll_adjustments (
  id uuid primary key default uuid_generate_v4(),
  employee_username text not null,
  year int not null,
  month int not null,
  amount numeric not null,
  note text default '',
  unique (employee_username, year, month, note)
);

-- RLS (optional: enable and add policies per your auth strategy)
alter table app_settings enable row level security;
alter table users enable row level security;
alter table adoptions enable row level security;
alter table hotels enable row level security;
alter table surrenders enable row level security;
alter table expenses enable row level security;
alter table payroll_adjustments enable row level security;

-- Service role bypasses RLS; for anon access use policies or API routes only.

insert into app_settings (id) values ('default') on conflict (id) do nothing;