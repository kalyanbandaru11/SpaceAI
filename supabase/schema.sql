-- Conversations
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null default 'New Conversation',
  model_used text not null default 'gemini-2.5-flash',
  created_at timestamptz not null default now()
);

-- Conversations indexes (typical query: my conversations ordered by created_at desc)
create index if not exists conversations_user_created_at_idx
  on public.conversations (user_id, created_at desc);


-- Messages
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  created_at timestamptz not null default now()
);

-- Messages indexes (typical query: messages in a conversation ordered by created_at desc)
create index if not exists messages_conversation_created_at_idx
  on public.messages (conversation_id, created_at desc);


-- RLS
alter table public.conversations enable row level security;
alter table public.messages enable row level security;

-- Conversations policies
drop policy if exists "Users read own conversations" on public.conversations;
create policy "Users read own conversations"
  on public.conversations for select
  using ((select auth.uid()) = user_id);

drop policy if exists "Users insert own conversations" on public.conversations;
create policy "Users insert own conversations"
  on public.conversations for insert
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users update own conversations" on public.conversations;
create policy "Users update own conversations"
  on public.conversations for update
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users delete own conversations" on public.conversations;
create policy "Users delete own conversations"
  on public.conversations for delete
  using ((select auth.uid()) = user_id);

-- Messages policies
drop policy if exists "Users read own messages" on public.messages;
create policy "Users read own messages"
  on public.messages for select
  using ((select auth.uid()) = user_id);

drop policy if exists "Users insert own messages" on public.messages;
create policy "Users insert own messages"
  on public.messages for insert
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users update own messages" on public.messages;
create policy "Users update own messages"
  on public.messages for update
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users delete own messages" on public.messages;
create policy "Users delete own messages"
  on public.messages for delete
  using ((select auth.uid()) = user_id);
