-- ============================================================================
-- Lore AI - Intelligent Legal Intake + Dynamic Document Collection
-- ============================================================================

-- 1. Allow 'draft' status on cases for pre-submission document uploads
alter table public.cases
  drop constraint if exists cases_status_check;

alter table public.cases
  add constraint cases_status_check
  check (status in ('draft', 'new', 'ongoing', 'completed'));

alter table public.cases
  add column if not exists structured_summary jsonb;

-- 2. Track requested document category/type on case_documents
alter table public.case_documents
  add column if not exists requested_doc_type text;

-- 3. Allow clients to update their own draft cases (to finalize & assign lawyer)
drop policy if exists "Clients can update own draft cases" on public.cases;
create policy "Clients can update own draft cases"
  on public.cases for update
  using (auth.uid() = client_id and status = 'draft')
  with check (
    auth.uid() = client_id
    and (
      lawyer_id is null
      or exists (
        select 1 from public.users u
        where u.id = lawyer_id and u.role = 'lawyer'
      )
    )
  );
