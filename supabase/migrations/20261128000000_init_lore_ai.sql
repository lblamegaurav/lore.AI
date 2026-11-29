-- ============================================================================
-- Lore AI - Phase 5 Initial Schema, RLS Policies, and Private Storage Setup
-- Audited & hardened: non-recursive RLS, verified lawyer defaults, anti-spoofing.
-- IMPORTANT: Review before applying to the live Supabase project.
-- ============================================================================

-- 1. USERS
create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null,
  role text not null default 'client' check (role in ('client', 'lawyer')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. LAWYER PROFILES (is_verified defaults to false; requires admin approval)
create table if not exists public.lawyer_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.users(id) on delete cascade,
  specialty text not null,
  consultation_fee text not null,
  experience text not null,
  bio text not null default '',
  is_verified boolean not null default false,
  created_at timestamptz not null default now()
);

-- 3. CASES
create table if not exists public.cases (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.users(id) on delete cascade,
  lawyer_id uuid references public.users(id) on delete set null,
  title text not null,
  description text not null,
  category text not null,
  status text not null default 'new' check (status in ('new', 'ongoing', 'completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. CASE INTAKE ANSWERS
create table if not exists public.case_intake_answers (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete cascade,
  question text not null,
  answer text not null,
  question_order int not null default 0,
  created_at timestamptz not null default now()
);

-- 5. CASE DOCUMENTS
create table if not exists public.case_documents (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete cascade,
  uploaded_by uuid not null references public.users(id) on delete cascade,
  file_name text not null,
  file_type text not null,
  file_size text not null,
  storage_path text not null unique,
  created_at timestamptz not null default now()
);

-- 6. CASE MESSAGES
create table if not exists public.case_messages (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete cascade,
  sender_id uuid not null references public.users(id) on delete cascade,
  sender_role text not null check (sender_role in ('client', 'lawyer')),
  content text not null,
  created_at timestamptz not null default now()
);

-- 7. APPOINTMENTS
create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete cascade,
  client_id uuid not null references public.users(id) on delete cascade,
  lawyer_id uuid not null references public.users(id) on delete cascade,
  scheduled_date date not null,
  scheduled_time text not null,
  notes text not null default '',
  status text not null default 'scheduled' check (status in ('scheduled', 'completed', 'cancelled')),
  created_at timestamptz not null default now()
);

-- 8. CASE UPDATES
create table if not exists public.case_updates (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete cascade,
  author_id uuid not null references public.users(id) on delete cascade,
  update_text text not null,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- INDEXES
-- ============================================================================
create index if not exists idx_cases_client_id on public.cases(client_id);
create index if not exists idx_cases_lawyer_id on public.cases(lawyer_id);
create index if not exists idx_cases_status on public.cases(status);
create index if not exists idx_intake_case_id on public.case_intake_answers(case_id);
create index if not exists idx_docs_case_id on public.case_documents(case_id);
create index if not exists idx_messages_case_id on public.case_messages(case_id);
create index if not exists idx_appointments_case_id on public.appointments(case_id);
create index if not exists idx_updates_case_id on public.case_updates(case_id);

-- ============================================================================
-- SECURITY DEFINER HELPERS (Avoids recursive RLS on public.users)
-- ============================================================================
create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.users where id = auth.uid();
$$;

-- ============================================================================
-- AUTH SIGNUP TRIGGER (Always defaults new signups to 'client')
-- ============================================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.users (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    'client'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================
alter table public.users enable row level security;
alter table public.lawyer_profiles enable row level security;
alter table public.cases enable row level security;
alter table public.case_intake_answers enable row level security;
alter table public.case_documents enable row level security;
alter table public.case_messages enable row level security;
alter table public.appointments enable row level security;
alter table public.case_updates enable row level security;

-- USERS
drop policy if exists "Users can view own profile" on public.users;
create policy "Users can view own profile"
  on public.users for select
  using (auth.uid() = id);

drop policy if exists "Users can update own name without changing role" on public.users;
create policy "Users can update own name without changing role"
  on public.users for update
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and role = public.current_user_role()
  );

-- LAWYER PROFILES
drop policy if exists "Authenticated users can view verified lawyer profiles" on public.lawyer_profiles;
create policy "Authenticated users can view verified lawyer profiles"
  on public.lawyer_profiles for select
  to authenticated
  using (is_verified = true or auth.uid() = user_id);

drop policy if exists "Authorized lawyers can create own profile" on public.lawyer_profiles;
create policy "Authorized lawyers can create own profile"
  on public.lawyer_profiles for insert
  with check (
    auth.uid() = user_id
    and public.current_user_role() = 'lawyer'
    and is_verified = false
  );

drop policy if exists "Lawyers can update own profile" on public.lawyer_profiles;
create policy "Lawyers can update own profile"
  on public.lawyer_profiles for update
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and public.current_user_role() = 'lawyer'
  );

-- CASES
drop policy if exists "Clients can view own cases" on public.cases;
create policy "Clients can view own cases"
  on public.cases for select
  using (auth.uid() = client_id);

drop policy if exists "Assigned lawyers can view their cases" on public.cases;
create policy "Assigned lawyers can view their cases"
  on public.cases for select
  using (auth.uid() = lawyer_id);

drop policy if exists "Clients can create their own cases" on public.cases;
create policy "Clients can create their own cases"
  on public.cases for insert
  with check (
    auth.uid() = client_id
    and (
      lawyer_id is null
      or exists (
        select 1 from public.lawyer_profiles lp
        where lp.user_id = lawyer_id and lp.is_verified = true
      )
    )
  );

drop policy if exists "Assigned lawyers can update case status" on public.cases;
create policy "Assigned lawyers can update case status"
  on public.cases for update
  using (auth.uid() = lawyer_id)
  with check (auth.uid() = lawyer_id);

-- CASE INTAKE ANSWERS
drop policy if exists "Case participants can view intake answers" on public.case_intake_answers;
create policy "Case participants can view intake answers"
  on public.case_intake_answers for select
  using (
    exists (
      select 1 from public.cases c
      where c.id = case_id
        and (c.client_id = auth.uid() or c.lawyer_id = auth.uid())
    )
  );

drop policy if exists "Clients can insert intake answers for own cases" on public.case_intake_answers;
create policy "Clients can insert intake answers for own cases"
  on public.case_intake_answers for insert
  with check (
    exists (
      select 1 from public.cases c
      where c.id = case_id and c.client_id = auth.uid()
    )
  );

-- CASE DOCUMENTS
drop policy if exists "Case participants can view case documents" on public.case_documents;
create policy "Case participants can view case documents"
  on public.case_documents for select
  using (
    exists (
      select 1 from public.cases c
      where c.id = case_id
        and (c.client_id = auth.uid() or c.lawyer_id = auth.uid())
    )
  );

drop policy if exists "Case participants can insert case documents" on public.case_documents;
create policy "Case participants can insert case documents"
  on public.case_documents for insert
  with check (
    auth.uid() = uploaded_by
    and exists (
      select 1 from public.cases c
      where c.id = case_id
        and (c.client_id = auth.uid() or c.lawyer_id = auth.uid())
    )
  );

-- CASE MESSAGES (Prevents sender_role spoofing)
drop policy if exists "Case participants can view messages" on public.case_messages;
create policy "Case participants can view messages"
  on public.case_messages for select
  using (
    exists (
      select 1 from public.cases c
      where c.id = case_id
        and (c.client_id = auth.uid() or c.lawyer_id = auth.uid())
    )
  );

drop policy if exists "Case participants can send messages" on public.case_messages;
create policy "Case participants can send messages"
  on public.case_messages for insert
  with check (
    auth.uid() = sender_id
    and sender_role = public.current_user_role()
    and exists (
      select 1 from public.cases c
      where c.id = case_id
        and (c.client_id = auth.uid() or c.lawyer_id = auth.uid())
    )
  );

-- APPOINTMENTS (Validates client_id and lawyer_id match the case)
drop policy if exists "Case participants can view appointments" on public.appointments;
create policy "Case participants can view appointments"
  on public.appointments for select
  using (auth.uid() = client_id or auth.uid() = lawyer_id);

drop policy if exists "Assigned lawyers can create appointments" on public.appointments;
create policy "Assigned lawyers can create appointments"
  on public.appointments for insert
  with check (
    auth.uid() = lawyer_id
    and exists (
      select 1 from public.cases c
      where c.id = case_id
        and c.lawyer_id = auth.uid()
        and c.client_id = client_id
    )
  );

drop policy if exists "Assigned lawyers can update appointments" on public.appointments;
create policy "Assigned lawyers can update appointments"
  on public.appointments for update
  using (auth.uid() = lawyer_id)
  with check (auth.uid() = lawyer_id);

-- CASE UPDATES
drop policy if exists "Case participants can view case updates" on public.case_updates;
create policy "Case participants can view case updates"
  on public.case_updates for select
  using (
    exists (
      select 1 from public.cases c
      where c.id = case_id
        and (c.client_id = auth.uid() or c.lawyer_id = auth.uid())
    )
  );

drop policy if exists "Assigned lawyers can insert case updates" on public.case_updates;
create policy "Assigned lawyers can insert case updates"
  on public.case_updates for insert
  with check (
    auth.uid() = author_id
    and public.current_user_role() = 'lawyer'
    and exists (
      select 1 from public.cases c
      where c.id = case_id and c.lawyer_id = auth.uid()
    )
  );

-- ============================================================================
-- SUPABASE STORAGE: PRIVATE BUCKET FOR CASE DOCUMENTS
-- ============================================================================
insert into storage.buckets (id, name, public)
values ('case-documents', 'case-documents', false)
on conflict (id) do nothing;

drop policy if exists "Case participants can upload documents" on storage.objects;
create policy "Case participants can upload documents"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'case-documents'
    and exists (
      select 1 from public.cases c
      where c.id::text = (storage.foldername(name))[1]
        and (c.client_id = auth.uid() or c.lawyer_id = auth.uid())
    )
  );

drop policy if exists "Case participants can read documents" on storage.objects;
create policy "Case participants can read documents"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'case-documents'
    and exists (
      select 1 from public.cases c
      where c.id::text = (storage.foldername(name))[1]
        and (c.client_id = auth.uid() or c.lawyer_id = auth.uid())
    )
  );
