-- DRAFT / NOT DEPLOYED: Phase 4 (2026-12-15)
-- Validate on isolated database with representative roles before release.
-- Run in an explicit transaction; drift guard fails closed.
BEGIN;
SET LOCAL lock_timeout='3s';
SET LOCAL statement_timeout='30s';
DO $preflight$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='daily_result_distributions' AND policyname='sri_general_distribution_insert' AND cmd='INSERT' AND roles=ARRAY['authenticated']::name[] AND qual IS NOT DISTINCT FROM NULL AND with_check IS NOT DISTINCT FROM '((updated_by = auth.uid()) AND (EXISTS ( SELECT 1
   FROM daily_result_snapshots snapshot
  WHERE ((snapshot.id = daily_result_distributions.snapshot_id) AND (snapshot.team_id IS NULL) AND (private.is_manager() OR (snapshot.imported_by = auth.uid()))))) AND private.sri_p03_distribution_is_scoped(state))') THEN RAISE EXCEPTION 'Policy drift: sri_general_distribution_insert'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='daily_result_distributions' AND policyname='sri_general_distribution_read' AND cmd='SELECT' AND roles=ARRAY['authenticated']::name[] AND qual IS NOT DISTINCT FROM '((EXISTS ( SELECT 1
   FROM daily_result_snapshots snapshot
  WHERE ((snapshot.id = daily_result_distributions.snapshot_id) AND (snapshot.team_id IS NULL) AND (private.is_manager() OR (snapshot.imported_by = auth.uid()))))) AND private.sri_p03_distribution_is_scoped(state))' AND with_check IS NOT DISTINCT FROM NULL) THEN RAISE EXCEPTION 'Policy drift: sri_general_distribution_read'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='daily_result_distributions' AND policyname='sri_general_distribution_update' AND cmd='UPDATE' AND roles=ARRAY['authenticated']::name[] AND qual IS NOT DISTINCT FROM '((EXISTS ( SELECT 1
   FROM daily_result_snapshots snapshot
  WHERE ((snapshot.id = daily_result_distributions.snapshot_id) AND (snapshot.team_id IS NULL) AND (private.is_manager() OR (snapshot.imported_by = auth.uid())) AND (NOT (EXISTS ( SELECT 1
           FROM sri_general_day_closures closure
          WHERE (closure.operational_day = snapshot.operational_day))))))) AND private.sri_p03_distribution_is_scoped(state))' AND with_check IS NOT DISTINCT FROM '((updated_by = auth.uid()) AND (EXISTS ( SELECT 1
   FROM daily_result_snapshots snapshot
  WHERE ((snapshot.id = daily_result_distributions.snapshot_id) AND (snapshot.team_id IS NULL) AND (private.is_manager() OR (snapshot.imported_by = auth.uid()))))) AND private.sri_p03_distribution_is_scoped(state))') THEN RAISE EXCEPTION 'Policy drift: sri_general_distribution_update'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='daily_result_snapshots' AND policyname='sri_general_snapshots_read' AND cmd='SELECT' AND roles=ARRAY['authenticated']::name[] AND qual IS NOT DISTINCT FROM '((team_id IS NULL) AND (private.is_manager() OR ((imported_by = auth.uid()) AND (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY[''supervisor''::text, ''assistant''::text]))))))))' AND with_check IS NOT DISTINCT FROM NULL) THEN RAISE EXCEPTION 'Policy drift: sri_general_snapshots_read'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='sri_ra_protocols' AND policyname='sri_ra_protocols_read' AND cmd='SELECT' AND roles=ARRAY['authenticated']::name[] AND qual IS NOT DISTINCT FROM '(sri_ra_private.can_manage(assigned_to) OR ((sri_ra_private.role_now() = ''operator_reanalise''::text) AND (assigned_to = auth.uid())))' AND with_check IS NOT DISTINCT FROM NULL) THEN RAISE EXCEPTION 'Policy drift: sri_ra_protocols_read'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='teams' AND policyname='teams_select' AND cmd='SELECT' AND roles=ARRAY['authenticated']::name[] AND qual IS NOT DISTINCT FROM '(private.can_read_team(id) OR (EXISTS ( SELECT 1
   FROM operator_links l
  WHERE ((l.team_id = teams.id) AND (l.user_id = auth.uid())))))' AND with_check IS NOT DISTINCT FROM NULL) THEN RAISE EXCEPTION 'Policy drift: teams_select'; END IF;
END;
$preflight$;
ALTER POLICY "sri_general_distribution_insert" ON public."daily_result_distributions"
  WITH CHECK (((updated_by = (select auth.uid())) AND (EXISTS ( SELECT 1
   FROM daily_result_snapshots snapshot
  WHERE ((snapshot.id = daily_result_distributions.snapshot_id) AND (snapshot.team_id IS NULL) AND (private.is_manager() OR (snapshot.imported_by = (select auth.uid())))))) AND private.sri_p03_distribution_is_scoped(state)));

ALTER POLICY "sri_general_distribution_read" ON public."daily_result_distributions"
  USING (((EXISTS ( SELECT 1
   FROM daily_result_snapshots snapshot
  WHERE ((snapshot.id = daily_result_distributions.snapshot_id) AND (snapshot.team_id IS NULL) AND (private.is_manager() OR (snapshot.imported_by = (select auth.uid())))))) AND private.sri_p03_distribution_is_scoped(state)));

ALTER POLICY "sri_general_distribution_update" ON public."daily_result_distributions"
  USING (((EXISTS ( SELECT 1
   FROM daily_result_snapshots snapshot
  WHERE ((snapshot.id = daily_result_distributions.snapshot_id) AND (snapshot.team_id IS NULL) AND (private.is_manager() OR (snapshot.imported_by = (select auth.uid()))) AND (NOT (EXISTS ( SELECT 1
           FROM sri_general_day_closures closure
          WHERE (closure.operational_day = snapshot.operational_day))))))) AND private.sri_p03_distribution_is_scoped(state)))
  WITH CHECK (((updated_by = (select auth.uid())) AND (EXISTS ( SELECT 1
   FROM daily_result_snapshots snapshot
  WHERE ((snapshot.id = daily_result_distributions.snapshot_id) AND (snapshot.team_id IS NULL) AND (private.is_manager() OR (snapshot.imported_by = (select auth.uid())))))) AND private.sri_p03_distribution_is_scoped(state)));

ALTER POLICY "sri_general_snapshots_read" ON public."daily_result_snapshots"
  USING (((team_id IS NULL) AND (private.is_manager() OR ((imported_by = (select auth.uid())) AND (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = ANY (ARRAY['supervisor'::text, 'assistant'::text])))))))));

ALTER POLICY "sri_ra_protocols_read" ON public."sri_ra_protocols"
  USING ((sri_ra_private.can_manage(assigned_to) OR ((sri_ra_private.role_now() = 'operator_reanalise'::text) AND (assigned_to = (select auth.uid())))));

ALTER POLICY "teams_select" ON public."teams"
  USING ((private.can_read_team(id) OR (EXISTS ( SELECT 1
   FROM operator_links l
  WHERE ((l.team_id = teams.id) AND (l.user_id = (select auth.uid())))))));
COMMIT;

-- Rollback (review against current policy definitions before applying):
-- ALTER POLICY "sri_general_distribution_insert" ON public."daily_result_distributions"
--   WITH CHECK (((updated_by = auth.uid()) AND (EXISTS ( SELECT 1
--    FROM daily_result_snapshots snapshot
--   WHERE ((snapshot.id = daily_result_distributions.snapshot_id) AND (snapshot.team_id IS NULL) AND (private.is_manager() OR (snapshot.imported_by = auth.uid()))))) AND private.sri_p03_distribution_is_scoped(state)));
-- ALTER POLICY "sri_general_distribution_read" ON public."daily_result_distributions"
--   USING (((EXISTS ( SELECT 1
--    FROM daily_result_snapshots snapshot
--   WHERE ((snapshot.id = daily_result_distributions.snapshot_id) AND (snapshot.team_id IS NULL) AND (private.is_manager() OR (snapshot.imported_by = auth.uid()))))) AND private.sri_p03_distribution_is_scoped(state)));
-- ALTER POLICY "sri_general_distribution_update" ON public."daily_result_distributions"
--   USING (((EXISTS ( SELECT 1
--    FROM daily_result_snapshots snapshot
--   WHERE ((snapshot.id = daily_result_distributions.snapshot_id) AND (snapshot.team_id IS NULL) AND (private.is_manager() OR (snapshot.imported_by = auth.uid())) AND (NOT (EXISTS ( SELECT 1
--            FROM sri_general_day_closures closure
--           WHERE (closure.operational_day = snapshot.operational_day))))))) AND private.sri_p03_distribution_is_scoped(state)))
--   WITH CHECK (((updated_by = auth.uid()) AND (EXISTS ( SELECT 1
--    FROM daily_result_snapshots snapshot
--   WHERE ((snapshot.id = daily_result_distributions.snapshot_id) AND (snapshot.team_id IS NULL) AND (private.is_manager() OR (snapshot.imported_by = auth.uid()))))) AND private.sri_p03_distribution_is_scoped(state)));
-- ALTER POLICY "sri_general_snapshots_read" ON public."daily_result_snapshots"
--   USING (((team_id IS NULL) AND (private.is_manager() OR ((imported_by = auth.uid()) AND (EXISTS ( SELECT 1
--    FROM profiles
--   WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['supervisor'::text, 'assistant'::text])))))))));
-- ALTER POLICY "sri_ra_protocols_read" ON public."sri_ra_protocols"
--   USING ((sri_ra_private.can_manage(assigned_to) OR ((sri_ra_private.role_now() = 'operator_reanalise'::text) AND (assigned_to = auth.uid()))));
-- ALTER POLICY "teams_select" ON public."teams"
--   USING ((private.can_read_team(id) OR (EXISTS ( SELECT 1
--    FROM operator_links l
--   WHERE ((l.team_id = teams.id) AND (l.user_id = auth.uid()))))));
