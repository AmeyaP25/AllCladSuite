-- Mark several modules finished or unfinished in one save.

create or replace function public.set_module_progress(
  p_employee_id bigint,
  p_finished bigint[] default array[]::bigint[],
  p_unfinished bigint[] default array[]::bigint[],
  p_notes text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  mid bigint;
begin
  if not public.is_staff() then
    raise exception 'Only a manager can change module progress';
  end if;
  if not exists (select 1 from employees where id = p_employee_id) then
    raise exception 'Employee not found';
  end if;

  foreach mid in array coalesce(p_finished, array[]::bigint[]) loop
    perform public.record_module_completion(p_employee_id, mid, p_notes);
  end loop;

  update employee_training
  set status = 'Assigned',
      completed_on = null,
      expires_on = null,
      score = null,
      trainer = null,
      notes = nullif(btrim(coalesce(p_notes, '')), '')
  where employee_id = p_employee_id
    and module_id = any(coalesce(p_unfinished, array[]::bigint[]))
    and status in ('Completed', 'Waived');
end $$;

grant execute on function public.set_module_progress(bigint, bigint[], bigint[], text) to authenticated;
revoke execute on function public.set_module_progress(bigint, bigint[], bigint[], text) from anon, public;
