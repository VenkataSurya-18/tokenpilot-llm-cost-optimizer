-- TokenPilot PostgreSQL Schema & Atomic Security RPCs
-- Run in Supabase SQL Editor or via `supabase db push`

create extension if not exists pgcrypto;

-- 1. Public shareable reports (sanitized snapshots only; never stores email/company/raw text)
create table if not exists public.reports (
  id text primary key,
  created_at timestamptz not null default now(),
  catalog_date text not null,
  total_current_monthly_cost numeric(14, 4) not null check (total_current_monthly_cost >= 0),
  total_optimized_monthly_cost numeric(14, 4) not null check (total_optimized_monthly_cost >= 0),
  total_monthly_savings numeric(14, 4) not null check (total_monthly_savings >= 0),
  total_annual_savings numeric(14, 4) not null check (total_annual_savings >= 0),
  total_savings_pct numeric(7, 3) not null check (total_savings_pct >= 0 and total_savings_pct <= 100),
  portfolio_snapshot jsonb not null,
  workloads_snapshot jsonb not null
);

create index if not exists idx_reports_created_at on public.reports (created_at desc);

-- 2. Normalized per-workload rows for reporting & analytics
create table if not exists public.report_workloads (
  id uuid primary key default gen_random_uuid(),
  report_id text not null references public.reports(id) on delete cascade,
  workload_name text not null,
  current_provider text not null,
  current_model text not null,
  recommended_model text not null,
  monthly_requests bigint not null check (monthly_requests >= 0),
  avg_input_tokens integer not null check (avg_input_tokens >= 0),
  avg_output_tokens integer not null check (avg_output_tokens >= 0),
  task_type text not null,
  quality_requirement text not null,
  current_monthly_cost numeric(14, 4) not null,
  optimized_monthly_cost numeric(14, 4) not null
);

create index if not exists idx_report_workloads_report_id on public.report_workloads (report_id);

-- 3. Lead capture & transactional email delivery state (strictly private, server-side only)
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  report_id text not null references public.reports(id) on delete cascade,
  email text not null,
  company_name text,
  role text,
  monthly_spend_band text,
  cta_intent text not null check (cta_intent in ('save_report', 'meterline_call', 'price_alert')),
  price_alert_opt_in boolean not null default false,
  marketing_consent boolean not null default false,
  email_delivery_status text not null default 'pending' check (email_delivery_status in ('pending', 'sent', 'failed', 'skipped')),
  email_error text,
  constraint uq_leads_report_email_intent unique (report_id, email, cta_intent)
);

create index if not exists idx_leads_report_id on public.leads (report_id);
create index if not exists idx_leads_created_at on public.leads (created_at desc);

-- 4. Price-drop notification subscriptions
create table if not exists public.price_alert_subscriptions (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  report_id text not null references public.reports(id) on delete cascade,
  email text not null,
  watched_models jsonb not null,
  active boolean not null default true,
  constraint uq_price_alerts_report_email unique (report_id, email)
);

-- 5. IP-based rate-limit buckets
create table if not exists public.rate_limits (
  bucket_key text primary key,
  window_start timestamptz not null,
  request_count integer not null default 0
);

-- 6. Daily AI spend budget tracking (hard <= $5.00/day cap)
create table if not exists public.ai_daily_budgets (
  budget_date date primary key,
  reserved_usd numeric(12, 6) not null default 0 check (reserved_usd >= 0),
  spent_usd numeric(12, 6) not null default 0 check (spent_usd >= 0),
  request_count integer not null default 0,
  updated_at timestamptz not null default now()
);

-- Row Level Security: block direct anon/public access; server uses SUPABASE_SERVICE_ROLE_KEY
alter table public.reports enable row level security;
alter table public.report_workloads enable row level security;
alter table public.leads enable row level security;
alter table public.price_alert_subscriptions enable row level security;
alter table public.rate_limits enable row level security;
alter table public.ai_daily_budgets enable row level security;

-- Atomic rate limit check & increment
create or replace function public.check_rate_limit(
  p_key text,
  p_window_seconds integer,
  p_max_requests integer
)
returns table (
  allowed boolean,
  remaining integer,
  reset_at timestamptz
)
language plpgsql
security definer
as $$
declare
  v_now timestamptz := now();
  v_window_start timestamptz;
  v_count integer;
begin
  insert into public.rate_limits (bucket_key, window_start, request_count)
  values (p_key, v_now, 1)
  on conflict (bucket_key) do update
  set
    window_start = case
      when public.rate_limits.window_start + make_interval(secs => p_window_seconds) <= v_now
      then v_now
      else public.rate_limits.window_start
    end,
    request_count = case
      when public.rate_limits.window_start + make_interval(secs => p_window_seconds) <= v_now
      then 1
      else public.rate_limits.request_count + 1
    end
  returning public.rate_limits.window_start, public.rate_limits.request_count
  into v_window_start, v_count;

  allowed := v_count <= p_max_requests;
  remaining := greatest(0, p_max_requests - v_count);
  reset_at := v_window_start + make_interval(secs => p_window_seconds);
  return next;
end;
$$;

-- Atomic AI budget reservation: prevents concurrent requests from exceeding daily cap
create or replace function public.reserve_ai_budget(
  p_day date,
  p_estimated_cost_usd numeric,
  p_daily_cap_usd numeric
)
returns table (
  granted boolean,
  remaining_usd numeric
)
language plpgsql
security definer
as $$
declare
  v_reserved numeric;
  v_spent numeric;
begin
  insert into public.ai_daily_budgets (budget_date, reserved_usd, spent_usd, request_count)
  values (p_day, 0, 0, 0)
  on conflict (budget_date) do nothing;

  update public.ai_daily_budgets
  set
    reserved_usd = reserved_usd + p_estimated_cost_usd,
    request_count = request_count + 1,
    updated_at = now()
  where budget_date = p_day
    and (reserved_usd + spent_usd + p_estimated_cost_usd) <= p_daily_cap_usd
  returning reserved_usd, spent_usd
  into v_reserved, v_spent;

  if found then
    granted := true;
    remaining_usd := greatest(0, p_daily_cap_usd - (v_reserved + v_spent));
  else
    select reserved_usd, spent_usd into v_reserved, v_spent
    from public.ai_daily_budgets
    where budget_date = p_day;
    granted := false;
    remaining_usd := greatest(0, p_daily_cap_usd - coalesce(v_reserved + v_spent, 0));
  end if;

  return next;
end;
$$;

-- Reconcile reservation with actual (or conservative fallback) cost after LLM call completes
create or replace function public.reconcile_ai_budget(
  p_day date,
  p_reserved_usd numeric,
  p_actual_usd numeric
)
returns void
language plpgsql
security definer
as $$
begin
  update public.ai_daily_budgets
  set
    reserved_usd = greatest(0, reserved_usd - p_reserved_usd),
    spent_usd = spent_usd + greatest(0, p_actual_usd),
    updated_at = now()
  where budget_date = p_day;
end;
$$;
