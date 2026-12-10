-- First-sign-in password change, manager temporary passwords,
-- a roster row for every issued account, and online courses.

alter table profiles add column if not exists must_change_password boolean not null default false;

alter table employees add column if not exists profile_id uuid unique references profiles(id) on delete set null;

create sequence if not exists employee_no_seq start 1001;

create table if not exists password_resets (
  id bigserial primary key,
  profile_id uuid not null references profiles(id) on delete cascade,
  requested_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid
);

create index if not exists password_resets_open_idx on password_resets (profile_id) where resolved_at is null;

create table if not exists course_lessons (
  id bigserial primary key,
  module_id bigint not null references training_modules(id) on delete cascade,
  sort int not null,
  title text not null,
  body text not null
);

create table if not exists course_questions (
  id bigserial primary key,
  module_id bigint not null references training_modules(id) on delete cascade,
  sort int not null,
  prompt text not null,
  choices text[] not null,
  answer smallint not null
);

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('admin', 'manager') and active
  );
$$;

-- Roster row for an issued account. Safe to call more than once.
create or replace function public.create_employee_for_profile(p_id uuid, p_department text default 'CLAD')
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  p public.profiles%rowtype;
  existing bigint;
  fname text;
  rest text;
  dept text;
  new_id bigint;
  title text;
begin
  select * into p from public.profiles where id = p_id;
  if not found then
    raise exception 'Account not found';
  end if;
  if p.role = 'admin' then
    return null;
  end if;
  select id into existing from employees where profile_id = p_id;
  if existing is not null then
    return existing;
  end if;

  fname := split_part(btrim(p.full_name), ' ', 1);
  rest := nullif(btrim(substr(btrim(p.full_name), length(fname) + 1)), '');
  if rest is null then
    rest := 'Employee';
  end if;
  dept := coalesce(nullif(btrim(p_department), ''), 'CLAD');
  if not exists (select 1 from departments where id = dept) then
    dept := 'CLAD';
  end if;
  title := case p.role when 'manager' then 'Manager' else 'Production Worker' end;

  insert into employees (emp_no, first_name, last_name, department_id, job_title, hire_date, shift, status, profile_id)
  values (
    'AC-' || lpad(nextval('employee_no_seq')::text, 4, '0'),
    fname, rest, dept, title, current_date, 'Swing', 'Active', p_id
  )
  returning id into new_id;

  perform assign_training_plan(new_id);
  return new_id;
end $$;

create or replace function public.ensure_my_employee()
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  rid text;
begin
  if auth.uid() is null then
    return null;
  end if;
  select role into rid from public.profiles where id = auth.uid() and active;
  if rid is null or rid = 'admin' then
    return null;
  end if;
  return public.create_employee_for_profile(auth.uid());
end $$;

-- Replace account creation so the password is temporary and a roster row is created.
drop function if exists public.admin_create_account(text, text, text, text);

create or replace function public.admin_create_account(
  p_email text, p_password text, p_name text, p_role text, p_department text default 'CLAD'
)
returns uuid
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
declare
  uid uuid := gen_random_uuid();
  new_email text := lower(btrim(p_email));
begin
  if not public.is_admin() then
    raise exception 'Only an administrator can create accounts';
  end if;
  if p_role not in ('manager', 'worker') then
    raise exception 'Role must be manager or worker';
  end if;
  if coalesce(btrim(p_name), '') = '' then
    raise exception 'Enter the person''s name';
  end if;
  if new_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Enter a valid email address';
  end if;
  if length(p_password) < 8 then
    raise exception 'Password must be at least 8 characters';
  end if;
  if not exists (select 1 from departments where id = p_department) then
    raise exception 'Choose a department';
  end if;

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  ) values (
    '00000000-0000-0000-0000-000000000000',
    uid, 'authenticated', 'authenticated', new_email,
    crypt(p_password, gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('full_name', btrim(p_name)),
    now(), now(),
    '', '', '', ''
  );

  insert into auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
  values (
    gen_random_uuid(), uid,
    jsonb_build_object('sub', uid::text, 'email', new_email, 'email_verified', true),
    'email', uid::text, now(), now(), now()
  );

  insert into public.profiles (id, full_name, role, must_change_password)
  values (uid, btrim(p_name), p_role, true);

  perform public.create_employee_for_profile(uid, p_department);
  return uid;
exception when unique_violation then
  raise exception 'An account with that email already exists';
end $$;

create or replace function public.admin_update_account(p_id uuid, p_name text, p_role text, p_active boolean)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  current_role text;
  fname text;
  rest text;
begin
  if not public.is_admin() then
    raise exception 'Only an administrator can change accounts';
  end if;
  select role into current_role from public.profiles where id = p_id;
  if current_role is null then
    raise exception 'Account not found';
  end if;
  if current_role = 'admin' then
    raise exception 'The administrator account is not changed here';
  end if;
  if p_role not in ('manager', 'worker') then
    raise exception 'Role must be manager or worker';
  end if;
  if coalesce(btrim(p_name), '') = '' then
    raise exception 'Enter the person''s name';
  end if;
  update public.profiles set full_name = btrim(p_name), role = p_role, active = p_active where id = p_id;
  update auth.users
    set raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object('full_name', btrim(p_name)),
        updated_at = now()
  where id = p_id;

  fname := split_part(btrim(p_name), ' ', 1);
  rest := nullif(btrim(substr(btrim(p_name), length(fname) + 1)), '');
  if rest is null then
    rest := 'Employee';
  end if;
  update employees
    set first_name = fname,
        last_name = rest,
        job_title = case when job_title in ('Manager', 'Production Worker')
          then case p_role when 'manager' then 'Manager' else 'Production Worker' end
          else job_title end
  where profile_id = p_id;
end $$;

create or replace function public.admin_set_password(p_id uuid, p_password text)
returns void
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
declare
  current_role text;
begin
  if not public.is_admin() then
    raise exception 'Only an administrator can reset passwords';
  end if;
  if length(p_password) < 8 then
    raise exception 'Password must be at least 8 characters';
  end if;
  select role into current_role from public.profiles where id = p_id;
  if current_role is null then
    raise exception 'Account not found';
  end if;
  if current_role = 'admin' then
    raise exception 'Change your own password from the account menu';
  end if;
  update auth.users set encrypted_password = crypt(p_password, gen_salt('bf')), updated_at = now() where id = p_id;
  update public.profiles set must_change_password = true where id = p_id;
  update password_resets set resolved_at = now(), resolved_by = auth.uid()
  where profile_id = p_id and resolved_at is null;
end $$;

drop function if exists public.admin_list_accounts();

create or replace function public.admin_list_accounts()
returns table (
  id uuid, full_name text, role text, active boolean, email text,
  last_sign_in_at timestamptz, created_at timestamptz, must_change_password boolean
)
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if not public.is_admin() then
    raise exception 'Only an administrator can view accounts';
  end if;
  return query
    select p.id, p.full_name, p.role, p.active, u.email::text, u.last_sign_in_at, p.created_at, p.must_change_password
    from public.profiles p
    join auth.users u on u.id = p.id
    order by case p.role when 'admin' then 0 when 'manager' then 1 else 2 end, p.full_name;
end $$;

create or replace function public.request_password_reset(p_email text)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  pid uuid;
  rid text;
begin
  select p.id, p.role into pid, rid
  from public.profiles p
  join auth.users u on u.id = p.id
  where lower(u.email) = lower(btrim(p_email))
    and p.active;
  if pid is null then
    return;
  end if;
  if rid = 'admin' then
    raise exception 'The administrator password is changed from the account menu after signing in';
  end if;
  if exists (select 1 from password_resets where profile_id = pid and resolved_at is null) then
    return;
  end if;
  insert into password_resets (profile_id) values (pid);
end $$;

create or replace function public.list_password_resets()
returns table (id bigint, profile_id uuid, full_name text, email text, role text, requested_at timestamptz)
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if not public.is_staff() then
    return;
  end if;
  return query
    select r.id, p.id, p.full_name, u.email::text, p.role, r.requested_at
    from password_resets r
    join public.profiles p on p.id = r.profile_id
    join auth.users u on u.id = p.id
    where r.resolved_at is null
    order by r.requested_at;
end $$;

create or replace function public.issue_temp_password(p_id uuid, p_password text)
returns void
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
declare
  rid text;
begin
  if not public.is_staff() then
    raise exception 'Only a manager can set a temporary password';
  end if;
  if length(p_password) < 8 then
    raise exception 'Temporary password must be at least 8 characters';
  end if;
  select role into rid from public.profiles where id = p_id and active;
  if rid is null then
    raise exception 'Account not found';
  end if;
  if rid = 'admin' then
    raise exception 'The administrator password is not reset here';
  end if;
  update auth.users set encrypted_password = crypt(p_password, gen_salt('bf')), updated_at = now() where id = p_id;
  update public.profiles set must_change_password = true where id = p_id;
  update password_resets set resolved_at = now(), resolved_by = auth.uid()
  where profile_id = p_id and resolved_at is null;
end $$;

create or replace function public.finish_password_change()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  update public.profiles set must_change_password = false where id = auth.uid();
end $$;

-- Knowledge modules become online courses. Shop-floor, fitting, and certification modules stay in person.
update training_modules
set delivery = 'Online',
    assessment = 'Online course quiz, 80% to pass'
where code in (
  'HR-001','SAF-003','SAF-005','SAF-101','SAF-104','SAF-105',
  'QA-101','QA-203','QA-204','MNT-203',
  'Y1-302','Y1-303','Y1-305','Y3-402','Y3-403','Y3-406',
  'Y5-503','Y5-505','Y5-506','Y10-604','Y10-606',
  'ANN-003','ANN-005','ANN-006'
);

insert into course_lessons (module_id, sort, title, body)
select id, 1, 'Overview', coalesce(description, title)
from training_modules where delivery = 'Online';

insert into course_lessons (module_id, sort, title, body)
select id, 2, 'What you need to be able to do', nullif(array_to_string(objectives, E'\n\n'), '')
from training_modules
where delivery = 'Online' and cardinality(objectives) > 0;

insert into course_lessons (module_id, sort, title, body)
select id, 3, 'How you finish',
  'Read each lesson, then pass the quiz with at least 80%. A passing score is written on your training plan. Your dashboard shows it as finished, including when a manager records a module for you. '
  || coalesce('Reference: ' || reference || '. ', '')
from training_modules where delivery = 'Online';

create table seed_q (
  code text, sort int, prompt text, choices text[], answer smallint
);

insert into seed_q (code, sort, prompt, choices, answer) values
('HR-001',1,'All-Clad bonded cookware has been made in Canonsburg since which year?',array['1950','1971','1998','2012'],1),
('HR-001',2,'Where do you look for the weekly schedule and overtime posting?',array['On the posted plant schedule','Only by asking a coworker','In the cut-sheet system','On the packing label'],0),
('HR-001',3,'Who do you contact for pay, benefits, and attendance questions?',array['The warehouse lead','HR','The blanking robot cell','A customer'],1),
('SAF-003',1,'A GHS label is used to',array['Show chemical hazards and pictograms','Record hourly press output','Identify a clad ply recipe','Replace an SDS'],0),
('SAF-003',2,'You must be able to find a safety data sheet within',array['One week','5 minutes','The next annual refresher','The end of the shift only'],1),
('SAF-003',3,'Secondary containers of chemicals must be',array['Left unlabeled if the original bottle is nearby','Labeled','Stored in the lunch area','Thrown in scrap'],1),
('SAF-005',1,'Stop-Work Authority means you',array['Stop a job you believe is unsafe, without retaliation','Wait for the weekly safety meeting','Only a supervisor can stop work','Finish the order, then report it'],0),
('SAF-005',2,'A near miss should be',array['Ignored if nobody was hurt','Reported','Entered as scrap on a cut sheet','Handled only by HR'],1),
('SAF-005',3,'Safety in SEB says each employee is',array['An actor in their own safety','Responsible only for their machine','Exempt during overtime','Covered only by the buddy'],0),
('SAF-101',1,'An affected employee may',array['Remove another person''s lock to restart the job','Recognize a locked-out machine and never bypass a lock or tag','Write the energy-control procedure','Reset a light curtain without training'],1),
('SAF-101',2,'Hazardous energy on presses and mills includes',array['Only noise','Electrical, hydraulic, pneumatic, gravity, and thermal energy','Only the attendance point system','Pack-out labels'],1),
('SAF-101',3,'Lockout/tagout for affected employees is refreshed',array['Every 12 months','Only at hire','Every 10 years','When a kaizen ends'],0),
('SAF-104',1,'Around a suspended coil you',array['Walk under it if the crane is stopped','Never stand under a suspended load','Guide it by hand','Use the coil as a step'],1),
('SAF-104',2,'Pedestrians in crane and forklift aisles must',array['Use designated walkways','Take the shortest path under the load','Run the crane if the operator is late','Ignore eye contact'],0),
('SAF-104',3,'The crane hand signal you must know is',array['Speed up','Stop','Change the ply recipe','Start the furnace'],1),
('SAF-105',1,'Grinding, buffing, and polishing stainless can create',array['Metal dust, including hexavalent chromium exposure','Only water vapor','A bonded ply','An SDS waiver'],0),
('SAF-105',2,'Before eating or smoking you',array['Stay at the workstation','Wash and follow the hygiene rules','Turn off the hearing protection only','Skip ventilation'],1),
('SAF-105',3,'Local exhaust ventilation is used to',array['Cool the lunch room','Control dust at the task','Replace cut-resistant gloves','Label a cut sheet'],1),
('QA-101',1,'A defect that cannot ship is handled by',array['The red-tag process','Erasing the standard','Shipping it and noting the order','Putting it in the SDS binder'],0),
('QA-101',2,'Quality basics cover',array['Defects, standards, and how to hold nonconforming work','Only forklift certification','Payroll','Crane signals'],0),
('QA-101',3,'Standards tell you',array['What good product looks like','The overtime posting','Which lock to cut off','The attendance points'],0),
('QA-203',1,'A control chart is used to',array['See whether a process is stable or signaling a change','Replace the work instruction','Schedule overtime','Fit PPE'],0),
('QA-203',2,'You react to an out-of-control signal by',array['Ignoring one point','Following the reaction plan instead of adjusting at random','Scrapping the whole coil automatically','Stopping the hearing-conservation program'],1),
('QA-203',3,'SPC is owned with',array['Quality engineering and the operator reading the chart','The union steward only','The cut-sheet tag','The fire extinguisher'],0),
('QA-204',1,'Material that fails inspection goes through',array['Nonconformance and MRB, not silent rework into a good lot','The attendance point system','A plant tour','Annual audiogram'],0),
('QA-204',2,'A customer complaint is',array['Tracked and investigated','Thrown out if the part already shipped','Only an HR grievance','A reason to skip the standard'],0),
('QA-204',3,'MRB decides',array['Use as-is, rework, or scrap','Who bids a job','The swing-shift start time','Which glove color to wear'],0),
('MNT-203',1,'Hydraulics and pneumatics move equipment with',array['Pressurized fluid and air','The attendance binder','A GHS pictogram only','Pack-out tape'],0),
('MNT-203',2,'Before working on a pressurized system you',array['Leave it energized so the fault is visible','Control the energy, including stored pressure','Open a fitting to bleed it on yourself','Remove the tag if you are in a hurry'],1),
('MNT-203',3,'This course is the knowledge portion. Hands-on maintenance stays',array['With the authorized maintenance training on the floor','Optional for everyone','An online quiz only','A cut-sheet transaction'],0),
('Y1-302',1,'A point outside the control limits means',array['The process is signaling; follow the reaction plan','The chart is decorative','Production should speed up','The standard changed by itself'],0),
('Y1-302',2,'Reacting to a signal means',array['Tweaking the process on a hunch','Using the documented reaction, then finding the cause','Erasing the point','Waiting until the yearly refresher'],1),
('Y1-302',3,'SPC charts are read by',array['The operator on the job, not only by quality','HR only','The customer','The crane'],0),
('Y1-303',1,'A 5-Why is used to',array['Ask why until the cause is reached, not stop at the first symptom','Assign blame','Replace the standard','Skip the fishbone'],0),
('Y1-303',2,'A fishbone diagram sorts causes into',array['Categories such as method, machine, material, and people','One guess','The overtime list','PPE sizes'],0),
('Y1-303',3,'The point of both tools is',array['A root cause you can act on','A longer meeting','More scrap','A new job bid'],0),
('Y1-305',1,'Cost of quality includes',array['Scrap, rework, and complaints, not only the inspector''s time','Only the selling price','Overtime posting','Glove inventory'],0),
('Y1-305',2,'Scrap awareness means you',array['Know what failed product costs the plant','Hide scrap in a good lot','Skip the red tag','Count only shipped pieces'],0),
('Y1-305',3,'A cheaper shortcut that creates scrap is',array['Not actually cheaper','Always preferred','Required by the contract','An online course'],0),
('Y3-402',1,'A lead operator is expected to',array['Keep the shift on standard work and escalate problems','Bypass guards to make rate','Remove locks for the crew','Skip the huddle'],0),
('Y3-402',2,'Leading the shift includes',array['Safety topic, plan versus target, and quality alerts','Only the attendance points','Writing the union contract','Calibrating gauges with no training'],0),
('Y3-402',3,'A problem the crew cannot close is',array['Escalated, not hidden','Left for the next hire','Scrapped without a record','Entered as a cut sheet'],0),
('Y3-403',1,'An OPS Yellow Belt project uses',array['A structured improvement method with a measured result','A new logo','Only a longer break','Skipping 5S'],0),
('Y3-403',2,'OPS at All-Clad is built on',array['Stable standard work, 5S, and solving problems at the process','Guessing at the press','Shipping defects faster','Annual audiograms only'],0),
('Y3-403',3,'Yellow Belt work is',array['Knowledge you can study here; a floor project is still signed off by your leader','A replacement for lockout training','Optional for every new hire on day 1','A cut-sheet move'],0),
('Y3-406',1,'Useful feedback is',array['Specific and about the work','A public insult','Saved for the yearly review only','Given through a near-miss card about a person'],0),
('Y3-406',2,'A disagreement on the crew is handled by',array['Addressing it directly and escalating if it does not close','Ignoring it until it stops the line','A grievance as the first step for every disagreement','Changing the standard in secret'],0),
('Y3-406',3,'Respectful workplace rules also live in',array['The Code of Ethics course','The ply recipe','The crane hand signals','The SDS binder only'],0),
('Y5-503',1,'An incident investigation looks for',array['Causes in the system, not a person to blame','Who to write up first','A reason to skip the standard','Only recordable injuries'],0),
('Y5-503',2,'The joint safety committee',array['Reviews incidents and near misses','Sets piece rate','Bids jobs','Packs orders'],0),
('Y5-503',3,'A near miss is investigated because',array['It shows the hazard before someone is hurt','It does not count','Only HR may hear about it','It replaces lockout'],0),
('Y5-505',1,'A production KPI tells you',array['Whether safety, quality, delivery, and cost are on plan','The glove size chart','Who the steward is','The SDS location'],0),
('Y5-505',2,'Labor and material are',array['Cost drivers you should be able to explain','Ignored on the huddle board','Only a finance topic with no shop meaning','The same as scrap tags'],0),
('Y5-505',3,'Reading the production plan means you',array['Know today''s work and what is behind','Run whatever is nearest the press','Skip shortages','Change the customer order'],0),
('Y5-506',1,'Contract administration for a lead covers',array['Seniority, bidding, and the grievance path at a high level','Writing a new contract alone','Setting dues','Replacing the steward'],0),
('Y5-506',2,'A grievance is',array['The contractual way to raise a dispute','A near-miss card','A cut-sheet scrap','An SPC signal'],0),
('Y5-506',3,'Questions about the agreement go to',array['HR and the union steward','The blanking cell','The customer','The audiogram nurse only'],0),
('Y10-604',1,'Leading safety culture means',array['You treat stop-work and near-miss reporting as normal','Rate comes before a guard','New hires figure safety out alone','Only the safety coordinator may speak up'],0),
('Y10-604',2,'A veteran sets the example by',array['Following the standard even when it is slower','Bypassing a light curtain to help','Removing a tag for a friend','Skipping the huddle safety topic'],0),
('Y10-604',3,'Coaching a newer employee on a hazard is',array['Part of the job','Optional after 10 years','HR''s work only','A cut-sheet note'],0),
('Y10-606',1,'Université Groupe SEB / iGrow is',array['The group learning platform for further courses','The cut-sheet database','The union contract','The local SDS binder'],0),
('Y10-606',2,'Enrichment courses are',array['Extra development, recorded here when you finish this orientation','A replacement for day-1 safety','Required before you may wear PPE','The forklift license'],0),
('Y10-606',3,'After this course your dashboard shows',array['This module finished once you pass','Every external course automatically','Nothing','Only scrap'],0),
('ANN-003',1,'The annual lockout review confirms you still',array['Know affected-employee rules and will not bypass a lock','Can write the corporate procedure','Skip the yearly check','Remove locks at the end of your shift'],0),
('ANN-003',2,'A lock and tag on a press means',array['The machine stays off until the authorized person releases it','You may jog it if the order is late','The guard is optional','The job is scrapped'],0),
('ANN-003',3,'This refresher is due',array['Every 12 months','Once at hire','Every 10 years','Only after an injury'],0),
('ANN-005',1,'The Code of Ethics requires you to',array['Treat people with respect and report concerns','Ignore harassment if it is a joke','Share the customer list','Skip a safety stop to protect a coworker''s rate'],0),
('ANN-005',2,'A concern about conduct is',array['Reported, not kept quiet','Posted on the huddle board with the person''s name as gossip','Only a grievance','A quality red tag'],0),
('ANN-005',3,'Retaliation for reporting is',array['Not allowed','Expected','Part of probation','Handled by the crane operator'],0),
('ANN-006',1,'The annual metal-dust refresher covers',array['Exposure controls for grinding, buffing, and polishing','A new ply recipe','Pack-out barcodes','Overtime bidding'],0),
('ANN-006',2,'Eating at a grinding or buffing station is',array['Not allowed; wash before breaks','Fine if you wear gloves','Required','Only a problem for maintenance'],0),
('ANN-006',3,'This refresher is due',array['Every 12 months','Only on day 1','Every five years','When a customer complains'],0);

insert into course_questions (module_id, sort, prompt, choices, answer)
select m.id, s.sort, s.prompt, s.choices, s.answer
from seed_q s
join training_modules m on m.code = s.code;

do $$
begin
  if exists (
    select 1 from training_modules m
    where m.delivery = 'Online'
      and (select count(*) from course_questions q where q.module_id = m.id) < 3
  ) then
    raise exception 'An online module is missing its quiz';
  end if;
end $$;

create or replace function public.grade_online_course(p_module_id bigint, p_answers jsonb, p_acknowledge boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  emp employees%rowtype;
  m training_modules%rowtype;
  q course_questions%rowtype;
  given int;
  correct int := 0;
  total int := 0;
  score int;
  passed boolean;
  expires date;
  trainer_name text;
begin
  if auth.uid() is null then
    raise exception 'Sign in to take a course';
  end if;
  select * into emp from employees where profile_id = auth.uid();
  if not found then
    raise exception 'Your name is not on the roster yet';
  end if;
  select * into m from training_modules where id = p_module_id;
  if not found or m.delivery <> 'Online' then
    raise exception 'This module is not an online course';
  end if;

  select full_name into trainer_name from public.profiles where id = auth.uid();

  for q in select * from course_questions where module_id = p_module_id order by sort loop
    total := total + 1;
    given := null;
    select (a->>'choice')::int into given
    from jsonb_array_elements(coalesce(p_answers, '[]'::jsonb)) a
    where (a->>'question_id')::bigint = q.id
    limit 1;
    if given = q.answer then
      correct := correct + 1;
    end if;
  end loop;

  if total = 0 then
    passed := coalesce(p_acknowledge, false);
    score := case when passed then 100 else 0 end;
  else
    score := round(100.0 * correct / total)::int;
    passed := score >= 80;
  end if;

  expires := case when passed and m.recert_months is not null
    then (current_date + make_interval(months => m.recert_months))::date
    else null end;

  if passed then
    insert into employee_training (employee_id, module_id, status, assigned_on, due_on, completed_on, expires_on, trainer, score, notes)
    values (emp.id, m.id, 'Completed', current_date, current_date, current_date, expires, 'Online course', score, 'Passed the online quiz')
    on conflict (employee_id, module_id) do update set
      status = 'Completed',
      completed_on = current_date,
      expires_on = excluded.expires_on,
      trainer = 'Online course',
      score = excluded.score,
      notes = excluded.notes;
  else
    insert into employee_training (employee_id, module_id, status, assigned_on, due_on, trainer, score, notes)
    values (emp.id, m.id, 'In Progress', current_date, current_date, trainer_name, score, 'Quiz score ' || score || '%. 80% is required.')
    on conflict (employee_id, module_id) do update set
      status = case when employee_training.status = 'Completed' then employee_training.status else 'In Progress' end,
      score = excluded.score,
      notes = excluded.notes
    where employee_training.status <> 'Completed';
  end if;

  return jsonb_build_object('passed', passed, 'score', score, 'correct', correct, 'total', total);
end $$;

create or replace function public.record_module_completion(p_employee_id bigint, p_module_id bigint, p_notes text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  m training_modules%rowtype;
  trainer_name text;
  expires date;
begin
  if not public.is_staff() then
    raise exception 'Only a manager can record a finished module';
  end if;
  if not exists (select 1 from employees where id = p_employee_id) then
    raise exception 'Employee not found';
  end if;
  select * into m from training_modules where id = p_module_id;
  if not found then
    raise exception 'Module not found';
  end if;
  select full_name into trainer_name from public.profiles where id = auth.uid();
  expires := case when m.recert_months is not null
    then (current_date + make_interval(months => m.recert_months))::date
    else null end;

  insert into employee_training (employee_id, module_id, status, assigned_on, due_on, completed_on, expires_on, trainer, notes)
  values (
    p_employee_id, p_module_id, 'Completed', current_date, current_date, current_date, expires,
    trainer_name, nullif(btrim(coalesce(p_notes, '')), '')
  )
  on conflict (employee_id, module_id) do update set
    status = 'Completed',
    completed_on = current_date,
    expires_on = excluded.expires_on,
    trainer = excluded.trainer,
    notes = coalesce(excluded.notes, employee_training.notes);
end $$;

alter table password_resets enable row level security;
alter table course_lessons enable row level security;
alter table course_questions enable row level security;

drop policy if exists course_lessons_read on course_lessons;
create policy course_lessons_read on course_lessons for select to anon, authenticated using (true);

create or replace view public.v_course_questions with (security_invoker = false) as
select id, module_id, sort, prompt, choices from course_questions;

drop table if exists seed_q;

grant select on course_lessons to anon, authenticated;
grant select on public.v_course_questions to anon, authenticated;

grant execute on function public.is_staff() to authenticated;
grant execute on function public.ensure_my_employee() to authenticated;
grant execute on function public.admin_create_account(text, text, text, text, text) to authenticated;
grant execute on function public.admin_list_accounts() to authenticated;
grant execute on function public.request_password_reset(text) to anon, authenticated;
grant execute on function public.list_password_resets() to authenticated;
grant execute on function public.issue_temp_password(uuid, text) to authenticated;
grant execute on function public.finish_password_change() to authenticated;
grant execute on function public.grade_online_course(bigint, jsonb, boolean) to authenticated;
grant execute on function public.record_module_completion(bigint, bigint, text) to authenticated;

revoke execute on function public.create_employee_for_profile(uuid, text) from public, anon, authenticated;
revoke execute on function public.admin_create_account(text, text, text, text, text) from anon, public;
revoke execute on function public.admin_list_accounts() from anon, public;
revoke execute on function public.request_password_reset(text) from public;
revoke execute on function public.list_password_resets() from anon, public;
revoke execute on function public.issue_temp_password(uuid, text) from anon, public;
revoke execute on function public.finish_password_change() from anon, public;
revoke execute on function public.grade_online_course(bigint, jsonb, boolean) from anon, public;
revoke execute on function public.record_module_completion(bigint, bigint, text) from anon, public;
revoke all on course_questions from anon, authenticated, public;
revoke all on password_resets from anon, authenticated, public;

-- Existing issued accounts join the roster. Anyone who has not signed in yet must set their own password.
do $$
declare r record;
begin
  for r in select id from public.profiles where role in ('manager', 'worker') loop
    perform public.create_employee_for_profile(r.id);
  end loop;
end $$;

update public.profiles p
set must_change_password = true
from auth.users u
where u.id = p.id
  and p.role <> 'admin'
  and u.last_sign_in_at is null;
