-- ============================================================================
-- Lore AI - Client AI Conversations (Ask Lore AI)
-- Separate from lawyer-only ai_query_messages.
-- ============================================================================

create table if not exists public.client_ai_conversations (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.users(id) on delete cascade,
  case_id uuid references public.cases(id) on delete set null,
  title text not null default 'New Conversation',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.client_ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.client_ai_conversations(id) on delete cascade,
  client_id uuid not null references public.users(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_client_ai_conv_client on public.client_ai_conversations(client_id);
create index if not exists idx_client_ai_msg_conv on public.client_ai_messages(conversation_id);

alter table public.client_ai_conversations enable row level security;
alter table public.client_ai_messages enable row level security;

drop policy if exists "Clients can manage own AI conversations" on public.client_ai_conversations;
create policy "Clients can manage own AI conversations"
  on public.client_ai_conversations for all
  using (auth.uid() = client_id)
  with check (auth.uid() = client_id);

drop policy if exists "Clients can manage own AI messages" on public.client_ai_messages;
create policy "Clients can manage own AI messages"
  on public.client_ai_messages for all
  using (auth.uid() = client_id)
  with check (auth.uid() = client_id);
