-- All-Clad Operations Suite: core schema
-- Training Management + Clad Department Cut Sheet (Restock) Tracking

------------------------------------------------------------------
-- Shared reference data
------------------------------------------------------------------
create table if not exists departments (
  id text primary key,
  name text not null,
  sort int not null default 0
);

create table if not exists workstations (
  id bigserial primary key,
  department_id text not null references departments(id),
  code text not null unique,
  name text not null,
  sort int not null default 0
);

------------------------------------------------------------------
-- Training
------------------------------------------------------------------
create table if not exists training_tiers (
  id text primary key,
  name text not null,
  short_name text not null,
  sort int not null,
  min_months int not null default 0,
  description text,
  goals text[] not null default '{}'
);

create table if not exists training_modules (
  id bigserial primary key,
  code text not null unique,
  tier_id text not null references training_tiers(id),
  department_id text references departments(id),
  title text not null,
  category text not null,
  delivery text not null,
  duration_hours numeric(6,1) not null default 1,
  required boolean not null default true,
  recert_months int,
  due_days int not null default 30,
  trainer_role text,
  description text,
  objectives text[] not null default '{}',
  assessment text,
  reference text,
  sort int not null default 0
);

create table if not exists employees (
  id bigserial primary key,
  emp_no text not null unique,
  first_name text not null,
  last_name text not null,
  department_id text not null references departments(id),
  job_title text not null,
  hire_date date not null,
  shift text not null default 'Swing',
  status text not null default 'Active',
  supervisor text,
  is_trainer boolean not null default false,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists employee_training (
  id bigserial primary key,
  employee_id bigint not null references employees(id) on delete cascade,
  module_id bigint not null references training_modules(id) on delete cascade,
  status text not null default 'Assigned'
    check (status in ('Assigned','In Progress','Completed','Waived')),
  assigned_on date not null default current_date,
  due_on date,
  completed_on date,
  expires_on date,
  trainer text,
  score int,
  notes text,
  unique (employee_id, module_id)
);

create table if not exists skill_ratings (
  employee_id bigint not null references employees(id) on delete cascade,
  workstation_id bigint not null references workstations(id) on delete cascade,
  level smallint not null default 0 check (level between 0 and 4),
  rated_on date not null default current_date,
  rated_by text,
  primary key (employee_id, workstation_id)
);

------------------------------------------------------------------
-- Cut sheet (restock / overcut) tracking
------------------------------------------------------------------
create table if not exists clad_recipes (
  id bigserial primary key,
  code text not null unique,
  name text not null,
  ply int not null,
  layers text not null,
  core text not null,
  product_line text,
  density_lb_in3 numeric(6,4) not null default 0.2,
  color text not null default '#8a9099',
  active boolean not null default true
);

create table if not exists storage_locations (
  id bigserial primary key,
  code text not null unique,
  zone text not null,
  rack text,
  bay text,
  level text,
  capacity int not null default 40,
  description text,
  active boolean not null default true
);

create sequence if not exists cut_sheet_tag_seq start 1001;

create table if not exists cut_sheets (
  id bigserial primary key,
  tag_no text not null unique
    default ('CS-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('cut_sheet_tag_seq')::text, 5, '0')),
  recipe_id bigint not null references clad_recipes(id),
  gauge_in numeric(6,3) not null,
  width_in numeric(7,2) not null,
  length_in numeric(7,2) not null,
  quantity int not null check (quantity >= 0),
  original_qty int not null,
  location_id bigint references storage_locations(id),
  status text not null default 'In Stock'
    check (status in ('In Stock','Reserved','Used','Scrapped')),
  condition text not null default 'Good',
  source_order text,
  heat_lot text,
  reserved_for text,
  received_on date not null default current_date,
  received_by text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists cut_sheets_status_idx on cut_sheets(status);
create index if not exists cut_sheets_recipe_idx on cut_sheets(recipe_id);

create table if not exists sheet_transactions (
  id bigserial primary key,
  sheet_id bigint not null references cut_sheets(id) on delete cascade,
  txn_type text not null
    check (txn_type in ('RECEIVE','USE','SCRAP','MOVE','RESERVE','UNRESERVE','ADJUST')),
  qty int not null default 0,
  order_no text,
  reason text,
  from_location_id bigint references storage_locations(id),
  to_location_id bigint references storage_locations(id),
  performed_by text,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists sheet_txn_sheet_idx on sheet_transactions(sheet_id);
create index if not exists sheet_txn_created_idx on sheet_transactions(created_at desc);

-- Log a RECEIVE transaction automatically whenever a sheet batch is entered.
create or replace function cs_log_receive() returns trigger
language plpgsql set search_path = public as $$
begin
  insert into sheet_transactions (sheet_id, txn_type, qty, order_no, to_location_id, performed_by, notes, created_at)
  values (new.id, 'RECEIVE', new.original_qty, new.source_order, new.location_id, new.received_by,
          'Overcut sheets entered into restock inventory', coalesce(new.created_at, now()));
  return new;
end $$;

drop trigger if exists trg_cs_receive on cut_sheets;
create trigger trg_cs_receive after insert on cut_sheets
for each row execute function cs_log_receive();

-- Use or scrap one or more batches atomically.
-- p_items: [{"id": 12, "qty": 5}, ...]
create or replace function cs_process_batch(
  p_items jsonb, p_action text, p_order text, p_reason text, p_user text, p_notes text
) returns int
language plpgsql set search_path = public as $$
declare
  it jsonb;
  s cut_sheets%rowtype;
  q int;
  n int := 0;
begin
  if p_action not in ('USE','SCRAP') then
    raise exception 'Invalid action %', p_action;
  end if;
  if p_action = 'USE' and coalesce(trim(p_order), '') = '' then
    raise exception 'An order number is required to record usage';
  end if;
  if p_action = 'SCRAP' and coalesce(trim(p_reason), '') = '' then
    raise exception 'A scrap reason is required';
  end if;

  for it in select * from jsonb_array_elements(p_items) loop
    select * into s from cut_sheets where id = (it->>'id')::bigint for update;
    if not found then raise exception 'Sheet % not found', it->>'id'; end if;
    q := coalesce((it->>'qty')::int, s.quantity);
    if q <= 0 or q > s.quantity then
      raise exception 'Invalid quantity % for % (on hand %)', q, s.tag_no, s.quantity;
    end if;

    update cut_sheets set
      quantity = s.quantity - q,
      status = case
        when s.quantity - q > 0 then s.status
        when p_action = 'USE' then 'Used'
        else 'Scrapped' end,
      reserved_for = case when s.quantity - q > 0 then s.reserved_for else null end,
      updated_at = now()
    where id = s.id;

    insert into sheet_transactions (sheet_id, txn_type, qty, order_no, reason, from_location_id, performed_by, notes)
    values (s.id, p_action, q, nullif(trim(p_order), ''), nullif(trim(p_reason), ''), s.location_id, p_user, p_notes);
    n := n + 1;
  end loop;
  return n;
end $$;

create or replace function cs_move(p_ids bigint[], p_location_id bigint, p_user text, p_notes text)
returns int language plpgsql set search_path = public as $$
declare s cut_sheets%rowtype; n int := 0;
begin
  for s in select * from cut_sheets where id = any(p_ids) for update loop
    if s.location_id is distinct from p_location_id then
      update cut_sheets set location_id = p_location_id, updated_at = now() where id = s.id;
      insert into sheet_transactions (sheet_id, txn_type, qty, from_location_id, to_location_id, performed_by, notes)
      values (s.id, 'MOVE', s.quantity, s.location_id, p_location_id, p_user, p_notes);
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;

create or replace function cs_reserve(p_ids bigint[], p_order text, p_user text)
returns int language plpgsql set search_path = public as $$
declare s cut_sheets%rowtype; n int := 0;
begin
  for s in select * from cut_sheets where id = any(p_ids) and quantity > 0 for update loop
    if coalesce(trim(p_order), '') = '' then
      update cut_sheets set status = 'In Stock', reserved_for = null, updated_at = now() where id = s.id;
      insert into sheet_transactions (sheet_id, txn_type, qty, order_no, performed_by)
      values (s.id, 'UNRESERVE', s.quantity, s.reserved_for, p_user);
    else
      update cut_sheets set status = 'Reserved', reserved_for = trim(p_order), updated_at = now() where id = s.id;
      insert into sheet_transactions (sheet_id, txn_type, qty, order_no, performed_by)
      values (s.id, 'RESERVE', s.quantity, trim(p_order), p_user);
    end if;
    n := n + 1;
  end loop;
  return n;
end $$;

create or replace function cs_adjust(p_id bigint, p_qty int, p_reason text, p_user text)
returns void language plpgsql set search_path = public as $$
declare s cut_sheets%rowtype;
begin
  select * into s from cut_sheets where id = p_id for update;
  if not found then raise exception 'Sheet not found'; end if;
  if p_qty < 0 then raise exception 'Quantity cannot be negative'; end if;
  update cut_sheets set
    quantity = p_qty,
    status = case when p_qty = 0 then 'Scrapped'
                  when s.status in ('Used','Scrapped') then 'In Stock'
                  else s.status end,
    updated_at = now()
  where id = p_id;
  insert into sheet_transactions (sheet_id, txn_type, qty, reason, from_location_id, performed_by, notes)
  values (p_id, 'ADJUST', p_qty - s.quantity, p_reason, s.location_id, p_user,
          'Count adjusted from ' || s.quantity || ' to ' || p_qty);
end $$;

-- Assign the required curriculum an employee is eligible for, based on tenure + department.
create or replace function assign_training_plan(p_employee_id bigint)
returns int language plpgsql set search_path = public as $$
declare e employees%rowtype; n int;
begin
  select * into e from employees where id = p_employee_id;
  if not found then raise exception 'Employee not found'; end if;

  insert into employee_training (employee_id, module_id, status, assigned_on, due_on)
  select e.id, m.id, 'Assigned',
         greatest(e.hire_date + make_interval(months => t.min_months), e.hire_date)::date,
         case
           when t.id = 'ANNUAL' then
             (e.hire_date + make_interval(years =>
               greatest(1, extract(year from age(current_date, e.hire_date))::int + 1)))::date
           else (e.hire_date + make_interval(months => t.min_months) + make_interval(days => m.due_days))::date
         end
  from training_modules m
  join training_tiers t on t.id = m.tier_id
  where m.required
    and (m.department_id is null or m.department_id = e.department_id)
    and (t.id = 'ANNUAL' or (e.hire_date + make_interval(months => t.min_months)) <= current_date + 30)
  on conflict (employee_id, module_id) do nothing;

  get diagnostics n = row_count;
  return n;
end $$;

------------------------------------------------------------------
-- Reporting views
------------------------------------------------------------------
create or replace view v_cut_sheets with (security_invoker = on) as
select
  s.*,
  r.code as recipe_code, r.name as recipe_name, r.ply, r.layers, r.core, r.color as recipe_color,
  l.code as location_code, l.zone as location_zone,
  round((s.gauge_in * s.width_in * s.length_in * r.density_lb_in3)::numeric, 2) as weight_each_lb,
  round((s.gauge_in * s.width_in * s.length_in * r.density_lb_in3 * s.quantity)::numeric, 1) as weight_total_lb,
  (current_date - s.received_on) as age_days
from cut_sheets s
join clad_recipes r on r.id = s.recipe_id
left join storage_locations l on l.id = s.location_id;

create or replace view v_sheet_transactions with (security_invoker = on) as
select t.*, s.tag_no, r.code as recipe_code, s.gauge_in, s.width_in, s.length_in,
       fl.code as from_location, tl.code as to_location,
       round((s.gauge_in * s.width_in * s.length_in * r.density_lb_in3 * abs(t.qty))::numeric, 1) as weight_lb
from sheet_transactions t
join cut_sheets s on s.id = t.sheet_id
join clad_recipes r on r.id = s.recipe_id
left join storage_locations fl on fl.id = t.from_location_id
left join storage_locations tl on tl.id = t.to_location_id;

create or replace view v_location_usage with (security_invoker = on) as
select l.*,
  coalesce(sum(s.quantity) filter (where s.status in ('In Stock','Reserved')), 0)::int as sheets_on_hand,
  count(s.id) filter (where s.status in ('In Stock','Reserved'))::int as batches_on_hand
from storage_locations l
left join cut_sheets s on s.location_id = l.id
group by l.id;

create or replace view v_employee_training with (security_invoker = on) as
select et.*, m.code as module_code, m.title as module_title, m.category, m.delivery,
       m.duration_hours, m.tier_id, t.name as tier_name, t.sort as tier_sort, m.department_id as module_department,
       e.emp_no, e.first_name, e.last_name, e.department_id, e.job_title, e.shift, e.hire_date,
       case
         when et.status in ('Completed','Waived') and et.expires_on is not null and et.expires_on < current_date then 'Expired'
         when et.status in ('Completed','Waived') then et.status
         when et.due_on < current_date then 'Overdue'
         else et.status
       end as effective_status
from employee_training et
join training_modules m on m.id = et.module_id
join training_tiers t on t.id = m.tier_id
join employees e on e.id = et.employee_id;

------------------------------------------------------------------
-- Row Level Security (local single-site deployment, publishable key)
------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['departments','workstations','training_tiers','training_modules','employees',
                           'employee_training','skill_ratings','clad_recipes','storage_locations',
                           'cut_sheets','sheet_transactions']
  loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "local_all" on %I', t);
    execute format('create policy "local_all" on %I for all to anon, authenticated using (true) with check (true)', t);
  end loop;
end $$;

grant usage on sequence cut_sheet_tag_seq to anon, authenticated;
grant execute on function cs_process_batch(jsonb, text, text, text, text, text) to anon, authenticated;
grant execute on function cs_move(bigint[], bigint, text, text) to anon, authenticated;
grant execute on function cs_reserve(bigint[], text, text) to anon, authenticated;
grant execute on function cs_adjust(bigint, int, text, text) to anon, authenticated;
grant execute on function assign_training_plan(bigint) to anon, authenticated;
