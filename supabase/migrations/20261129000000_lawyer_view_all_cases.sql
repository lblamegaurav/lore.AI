-- ============================================================================
-- Lore AI - Allow any authenticated lawyer to view & manage submitted cases
-- (Supports demo lawyer selection & showcase across all lawyer accounts)
-- ============================================================================

drop policy if exists "Assigned lawyers can view their cases" on public.cases;
create policy "Assigned lawyers can view their cases"
  on public.cases for select
  using (public.current_user_role() = 'lawyer');

drop policy if exists "Assigned lawyers can update case status" on public.cases;
create policy "Assigned lawyers can update case status"
  on public.cases for update
  using (public.current_user_role() = 'lawyer')
  with check (public.current_user_role() = 'lawyer');

drop policy if exists "Case participants can view intake answers" on public.case_intake_answers;
create policy "Case participants can view intake answers"
  on public.case_intake_answers for select
  using (
    public.current_user_role() = 'lawyer'
    or exists (
      select 1 from public.cases c
      where c.id = case_id and c.client_id = auth.uid()
    )
  );

drop policy if exists "Case participants can view case documents" on public.case_documents;
create policy "Case participants can view case documents"
  on public.case_documents for select
  using (
    public.current_user_role() = 'lawyer'
    or exists (
      select 1 from public.cases c
      where c.id = case_id and c.client_id = auth.uid()
    )
  );

drop policy if exists "Case participants can view messages" on public.case_messages;
create policy "Case participants can view messages"
  on public.case_messages for select
  using (
    public.current_user_role() = 'lawyer'
    or exists (
      select 1 from public.cases c
      where c.id = case_id and c.client_id = auth.uid()
    )
  );

drop policy if exists "Case participants can send messages" on public.case_messages;
create policy "Case participants can send messages"
  on public.case_messages for insert
  with check (
    auth.uid() = sender_id
    and sender_role = public.current_user_role()
    and (
      public.current_user_role() = 'lawyer'
      or exists (
        select 1 from public.cases c
        where c.id = case_id and c.client_id = auth.uid()
      )
    )
  );

drop policy if exists "Case participants can view appointments" on public.appointments;
create policy "Case participants can view appointments"
  on public.appointments for select
  using (
    public.current_user_role() = 'lawyer'
    or auth.uid() = client_id
  );

drop policy if exists "Assigned lawyers can create appointments" on public.appointments;
create policy "Assigned lawyers can create appointments"
  on public.appointments for insert
  with check (
    auth.uid() = lawyer_id
    and public.current_user_role() = 'lawyer'
  );

drop policy if exists "Case participants can insert case documents" on public.case_documents;
create policy "Case participants can insert case documents"
  on public.case_documents for insert
  with check (
    auth.uid() = uploaded_by
    and (
      public.current_user_role() = 'lawyer'
      or exists (
        select 1 from public.cases c
        where c.id = case_id and c.client_id = auth.uid()
      )
    )
  );

drop policy if exists "Case participants can upload documents" on storage.objects;
create policy "Case participants can upload documents"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'case-documents'
    and (
      public.current_user_role() = 'lawyer'
      or exists (
        select 1 from public.cases c
        where c.id::text = (storage.foldername(name))[1]
          and c.client_id = auth.uid()
      )
    )
  );

drop policy if exists "Case participants can read documents" on storage.objects;
create policy "Case participants can read documents"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'case-documents'
    and (
      public.current_user_role() = 'lawyer'
      or exists (
        select 1 from public.cases c
        where c.id::text = (storage.foldername(name))[1]
          and c.client_id = auth.uid()
      )
    )
  );
