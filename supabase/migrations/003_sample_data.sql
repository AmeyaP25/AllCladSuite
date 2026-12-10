-- Sample operating data so the application is usable immediately.
select setseed(0.42);

insert into employees (emp_no, first_name, last_name, department_id, job_title, hire_date, shift, supervisor, is_trainer) values
  ('10412','Gary','Kowalski','CLAD','Stack Assembly Operator','2001-04-16','Swing','D. Rossi',true),
  ('10587','Denise','Rossi','CLAD','Clad Department Supervisor','1998-09-08','Day','M. Haller',true),
  ('11203','Matt','Sullivan','CLAD','Blanking Cell Operator','2012-06-04','Swing','D. Rossi',true),
  ('11877','Tony','Petrillo','CLAD','Mill Operator','2014-03-17','Swing','D. Rossi',true),
  ('12455','Keisha','Barnes','CLAD','Grinder Operator','2019-08-12','Swing','D. Rossi',false),
  ('12610','Ryan','McAllister','CLAD','Shear Operator','2021-02-01','Swing','D. Rossi',true),
  ('12988','Jose','Alvarez','CLAD','Clipping / Inspection','2023-05-22','Swing','D. Rossi',false),
  ('13190','Brittany','Novak','CLAD','Clad Laborer','2025-10-06','Swing','D. Rossi',false),
  ('13301','Devin','Harris','CLAD','Clad Laborer','2026-10-26','Swing','D. Rossi',false),
  ('13302','Samantha','Yoder','CLAD','Clad Laborer','2026-11-09','Swing','D. Rossi',false),
  ('13310','Marcus','Webb','CLAD','Clad Laborer','2026-11-30','Swing','D. Rossi',false),
  ('13311','Ashley','Fiore','CLAD','Clad Laborer','2026-11-30','Swing','D. Rossi',false),
  ('10633','Frank','Dombrowski','FORM','Press Setup Technician','1996-07-22','Swing','J. Turner',true),
  ('11450','Jennifer','Turner','FORM','Forming Supervisor','2009-01-12','Day','M. Haller',true),
  ('12077','Luis','Ortega','FORM','Press Operator','2016-11-28','Swing','J. Turner',true),
  ('12730','Chris','Bauer','FORM','Hilite Operator','2022-04-18','Swing','J. Turner',false),
  ('13120','Tyler','Grant','FORM','Press Operator','2024-09-09','Swing','J. Turner',false),
  ('13305','Olivia','Chen','FORM','Production Worker','2026-11-09','Swing','J. Turner',false),
  ('13312','Jacob','Miller','FORM','Production Worker','2026-11-30','Swing','J. Turner',false),
  ('11022','Paul','Greco','INLN','In-Line Lead Operator','2007-05-14','Swing','A. Patel',true),
  ('12201','Nicole','Sutton','INLN','COSMAP Operator','2017-08-21','Swing','A. Patel',true),
  ('12844','Brandon','Lee','INLN','In-Line Operator','2022-10-03','Swing','A. Patel',false),
  ('13250','Kayla','Simmons','INLN','In-Line Operator','2025-06-16','Swing','A. Patel',false),
  ('13306','Ethan','Walsh','INLN','Production Worker','2026-11-09','Swing','A. Patel',false),
  ('10811','Linda','Martinez','FIN','Riveter','2003-02-10','Swing','R. Kim',true),
  ('11590','Robert','Kim','FIN','Finishing Supervisor','2010-07-19','Day','M. Haller',true),
  ('12133','Tanya','Brooks','FIN','Polisher','2017-03-27','Swing','R. Kim',false),
  ('12521','Derek','Stewart','FIN','Final Inspector','2020-01-13','Swing','R. Kim',true),
  ('12902','Maria','Lopez','FIN','Buffing Operator','2023-01-09','Swing','R. Kim',false),
  ('13207','Cody','Schmidt','FIN','Pack-Out','2025-03-03','Swing','R. Kim',false),
  ('13307','Hannah','Price','FIN','Production Worker','2026-11-09','Swing','R. Kim',false),
  ('13313','Isaiah','Thompson','FIN','Production Worker','2026-11-30','Swing','R. Kim',false),
  ('11720','Steve','Kaminski','LIDS','Lid Line Lead','2011-09-26','Swing','R. Kim',true),
  ('12655','Amber','Reed','LIDS','Lid Press Operator','2021-07-12','Swing','R. Kim',false),
  ('13308','Noah','Fischer','LIDS','Production Worker','2026-11-09','Swing','R. Kim',false),
  ('11315','Karen','Wolfe','QA','Quality Engineer','2008-04-07','Day','Q. Manager',true),
  ('12377','Andre','Jackson','QA','Quality Technician','2018-10-15','Swing','K. Wolfe',true),
  ('13002','Emily','Carter','QA','Quality Technician','2023-08-28','Swing','K. Wolfe',false),
  ('10955','Jeff','Sumney','MAINT','Electrician','2005-06-20','Day','B. Doyle',true),
  ('11640','Bill','Doyle','MAINT','Maintenance Supervisor','2010-11-01','Day','M. Haller',true),
  ('12588','Kyle','Hendricks','MAINT','Millwright','2020-09-14','Swing','B. Doyle',false),
  ('13240','Zach','Morgan','MAINT','Millwright Apprentice','2025-05-05','Day','B. Doyle',false),
  ('11999','Rick','Palmer','WHSE','Warehouse Lead','2015-02-23','Day','M. Haller',true),
  ('12777','Jasmine','Ward','WHSE','Forklift Operator','2022-06-27','Swing','R. Palmer',false),
  ('13309','Logan','Hughes','WHSE','Material Handler','2026-11-09','Swing','R. Palmer',false)
on conflict (emp_no) do nothing;

-- Assign each employee their eligible curriculum
select assign_training_plan(id) from employees;

-- Simulate a realistic training history
update employee_training et set
  status = 'Completed',
  completed_on = least(current_date - 1, et.due_on - (floor(random() * 6))::int),
  trainer = (array['D. Rossi','G. Kowalski','M. Sullivan','Safety Coord.','HR - G. Petrisin','K. Wolfe','J. Turner','P. Greco'])[1 + floor(random()*8)::int],
  score = 80 + floor(random() * 21)::int
where et.due_on < current_date - 10 and random() > 0.06;

update employee_training et set status = 'In Progress'
where et.status = 'Assigned' and et.due_on >= current_date and random() > 0.55;

-- Some refresher expirations, and completions of DAY1/WEEK1 items by brand-new hires
update employee_training et set
  status = 'Completed', completed_on = e.hire_date + 1, trainer = 'HR - G. Petrisin', score = 90 + floor(random()*11)::int
from employees e, training_modules m
where e.id = et.employee_id and m.id = et.module_id
  and m.tier_id in ('DAY1','WEEK1') and e.hire_date <= current_date - 8 and et.status <> 'Completed';

update employee_training et set expires_on = (et.completed_on + make_interval(months => m.recert_months))::date
from training_modules m
where m.id = et.module_id and et.status = 'Completed' and m.recert_months is not null;

-- Skill matrix (ILUO): level grows with tenure
insert into skill_ratings (employee_id, workstation_id, level, rated_on, rated_by)
select e.id, w.id,
  greatest(0, least(4,
    case
      when current_date - e.hire_date < 45 then floor(random()*2)::int
      when current_date - e.hire_date < 120 then 1 + floor(random()*2)::int
      when current_date - e.hire_date < 730 then floor(random()*4)::int
      when current_date - e.hire_date < 1825 then 1 + floor(random()*3)::int
      else 2 + floor(random()*3)::int
    end
    + case when e.is_trainer then 1 else 0 end
  )),
  current_date - (floor(random()*120))::int,
  'Dept. Supervisor'
from employees e
join workstations w on w.department_id = e.department_id
on conflict do nothing;

-- Cut sheet restock inventory (insert trigger logs RECEIVE transactions)
insert into cut_sheets (recipe_id, gauge_in, width_in, length_in, quantity, original_qty, location_id, condition,
                        source_order, heat_lot, received_on, received_by, notes, created_at)
select
  r.id,
  g.gauge,
  w.width,
  l.len,
  q.qty, q.qty,
  (select id from storage_locations where zone = 'CLAD Restock' order by random() + n*0 limit 1),
  (array['Good','Good','Good','Good','Minor Scratches','Edge Wave'])[1 + floor(random()*6)::int],
  'WO-' || (260000 + floor(random()*9000))::int,
  'H' || (24000 + floor(random()*900))::int || '-' || chr(65 + floor(random()*6)::int),
  d.rcv,
  (array['G. Kowalski','R. McAllister','J. Alvarez','T. Petrillo','K. Barnes'])[1 + floor(random()*5)::int],
  null,
  d.rcv::timestamptz + interval '14 hours'
from generate_series(1, 64) n
cross join lateral (select (array['D3','D3','D3','D5','D5','CU5','MC2','LTD','G7','D3'])[1 + floor(random()*10 + n*0)::int] as code) rc
join clad_recipes r on r.code = rc.code
cross join lateral (select (array[0.080,0.090,0.100,0.100,0.110,0.125,0.150])[1 + floor(random()*7 + n*0)::int]::numeric as gauge) g
cross join lateral (select (array[14,16,18,20,22,24])[1 + floor(random()*6 + n*0)::int]::numeric as width) w
cross join lateral (select (array[24,30,36,40,44,48])[1 + floor(random()*6 + n*0)::int]::numeric as len) l
cross join lateral (select (2 + floor(random()*22 + n*0))::int as qty) q
cross join lateral (select (current_date - (floor(random()*420 + n*0))::int) as rcv) d;

-- Simulate usage and scrap history
do $$
declare s record; take int;
begin
  for s in select * from cut_sheets order by random() limit 22 loop
    take := greatest(1, floor(random() * s.quantity)::int);
    if random() > 0.35 then take := s.quantity; end if;
    perform cs_process_batch(jsonb_build_array(jsonb_build_object('id', s.id, 'qty', take)),
      'USE', 'WO-' || (268000 + floor(random()*1500))::int, null,
      (array['G. Kowalski','R. McAllister','M. Sullivan'])[1 + floor(random()*3)::int], 'Pulled from restock for blanking');
  end loop;
  for s in select * from cut_sheets where quantity > 0 order by random() limit 8 loop
    take := greatest(1, floor(random() * s.quantity)::int);
    if random() > 0.5 then take := s.quantity; end if;
    perform cs_process_batch(jsonb_build_array(jsonb_build_object('id', s.id, 'qty', take)),
      'SCRAP', null, (array['Damaged in Handling','Surface Oxidation','Out of Spec - Thickness','Aged Out','Bond Defect / Delamination'])[1 + floor(random()*5)::int],
      'D. Rossi', null);
  end loop;
  for s in select * from cut_sheets where quantity > 0 and status = 'In Stock' order by random() limit 5 loop
    perform cs_reserve(array[s.id], 'WO-' || (269500 + floor(random()*400))::int, 'D. Rossi');
  end loop;
end $$;

-- Backdate the simulated transactions so history looks realistic
update sheet_transactions t set created_at = greatest(s.created_at + interval '1 day',
  now() - (floor(random() * greatest(1, (current_date - s.received_on)))::int || ' days')::interval)
from cut_sheets s
where s.id = t.sheet_id and t.txn_type <> 'RECEIVE';
