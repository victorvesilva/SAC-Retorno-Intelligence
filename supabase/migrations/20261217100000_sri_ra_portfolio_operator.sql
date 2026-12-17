-- Canonical portfolio ownership: preserve a genuine operational assignment, otherwise
-- use the verified historical auditor for a classified historical treatment.
-- No operational assignment, timestamp, treatment, or event is manufactured.
begin;
alter table public.sri_ra_protocols add column portfolio_operator_id uuid generated always as (
  coalesce(assigned_to,
    case when treated_at is null and outcome is null
      and historical->>'outcome' in ('Procedente','Improcedente')
      and historical->>'auditor_match'='linked'
      then (historical->>'auditor_id')::uuid end)
) stored;
comment on column public.sri_ra_protocols.portfolio_operator_id is
  'Canonical owner for portfolio reads; historical credit is not a new operational assignment.';
create index sri_ra_protocols_portfolio_operator_idx on public.sri_ra_protocols(portfolio_operator_id,protocol);
alter policy sri_ra_protocols_read on public.sri_ra_protocols to authenticated
using (
  sri_ra_private.can_manage(portfolio_operator_id)
  or (sri_ra_private.role_now()='operator_reanalise' and portfolio_operator_id=(select auth.uid()))
);
-- Existing mutation RPCs keep the guard on historical classified outcomes.
notify pgrst,'reload schema';
commit;
