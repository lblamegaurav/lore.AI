-- ============================================================================
-- Lore AI - Allow authenticated clients to view registered lawyers
-- and assign cases to any registered lawyer account.
-- ============================================================================

drop policy if exists "Authenticated users can view lawyer accounts" on public.users;
create policy "Authenticated users can view lawyer accounts"
  on public.users for select
  to authenticated
  using (role = 'lawyer');

drop policy if exists "Clients can create their own cases" on public.cases;
create policy "Clients can create their own cases"
  on public.cases for insert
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
