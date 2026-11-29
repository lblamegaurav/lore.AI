-- ============================================================================
-- Lore AI - Align Lawyer AI Query & Appointment Update Policies
-- Matches 20261129000000_lawyer_view_all_cases.sql for demo-lawyer cases.
-- ============================================================================

drop policy if exists "Assigned lawyers can view own AI query history" on public.ai_query_messages;
create policy "Assigned lawyers can view own AI query history"
  on public.ai_query_messages for select
  using (
    auth.uid() = lawyer_id
    and public.current_user_role() = 'lawyer'
  );

drop policy if exists "Assigned lawyers can insert AI query messages" on public.ai_query_messages;
create policy "Assigned lawyers can insert AI query messages"
  on public.ai_query_messages for insert
  with check (
    auth.uid() = lawyer_id
    and public.current_user_role() = 'lawyer'
  );

drop policy if exists "Assigned lawyers can update appointments" on public.appointments;
create policy "Assigned lawyers can update appointments"
  on public.appointments for update
  using (public.current_user_role() = 'lawyer')
  with check (public.current_user_role() = 'lawyer');
