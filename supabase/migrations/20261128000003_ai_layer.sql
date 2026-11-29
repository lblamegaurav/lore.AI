-- ============================================================================
-- Lore AI - Phase 2: Gemini AI Layer Persistence
-- ============================================================================

-- 1. Add extracted text & status to case_documents
alter table public.case_documents
  add column if not exists extracted_text text,
  add column if not exists extraction_status text not null default 'pending'
    check (extraction_status in ('pending', 'completed', 'failed')),
  add column if not exists extraction_error text;

-- 2. Add saved AI Overview & Initial Analysis to cases
alter table public.cases
  add column if not exists ai_overview text,
  add column if not exists ai_overview_updated_at timestamptz,
  add column if not exists ai_analysis text,
  add column if not exists ai_analysis_updated_at timestamptz;

-- 3. Private AI Query conversation history (Lawyer-only)
create table if not exists public.ai_query_messages (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete cascade,
  lawyer_id uuid not null references public.users(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_ai_query_case_id on public.ai_query_messages(case_id);

alter table public.ai_query_messages enable row level security;

drop policy if exists "Assigned lawyers can view own AI query history" on public.ai_query_messages;
create policy "Assigned lawyers can view own AI query history"
  on public.ai_query_messages for select
  using (
    auth.uid() = lawyer_id
    and exists (
      select 1 from public.cases c
      where c.id = case_id and c.lawyer_id = auth.uid()
    )
  );

drop policy if exists "Assigned lawyers can insert AI query messages" on public.ai_query_messages;
create policy "Assigned lawyers can insert AI query messages"
  on public.ai_query_messages for insert
  with check (
    auth.uid() = lawyer_id
    and exists (
      select 1 from public.cases c
      where c.id = case_id and c.lawyer_id = auth.uid()
    )
  );
