-- ============================================================
--  IronmonFR — schéma du panthéon
--  À coller dans Supabase : SQL Editor → New query → Run.
-- ============================================================

create extension if not exists pgcrypto;

create table if not exists public.victories (
  id uuid primary key default gen_random_uuid(),
  pseudo text not null check (char_length(pseudo) between 2 and 40),
  mode text not null default 'kaizo' check (mode in ('standard', 'ultimate', 'kaizo')),
  version text not null check (char_length(version) between 2 and 80),
  won_on date not null,
  pokemon jsonb not null check (jsonb_typeof(pokemon) = 'object' and pg_column_size(pokemon) < 4096),
  proof_url text not null check (proof_url ~* '^https?://' and char_length(proof_url) <= 300),
  message text check (message is null or char_length(message) <= 1000),
  attempts integer check (attempts is null or (attempts >= 0 and attempts <= 99999)),
  playtime text check (playtime is null or char_length(playtime) <= 40),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);

-- Base créée avant l'ajout du mode (Standard, Ultimate, Kaizo) : ajoute la
-- colonne si elle manque. Les fiches déjà enregistrées passent en « kaizo ».
-- Sans effet si la colonne existe déjà : la ligne peut être rejouée.
alter table public.victories
  add column if not exists mode text not null default 'kaizo'
  check (mode in ('standard', 'ultimate', 'kaizo'));

create index if not exists victories_status_won_on_idx
  on public.victories (status, won_on desc);

alter table public.victories enable row level security;

-- Lecture publique : uniquement les fiches validées.
drop policy if exists "lecture publique des victoires publiees" on public.victories;
create policy "lecture publique des victoires publiees"
  on public.victories
  for select
  to anon, authenticated
  using (status = 'approved');

-- Soumission publique : le statut imposé est « en attente ».
drop policy if exists "soumission publique" on public.victories;
create policy "soumission publique"
  on public.victories
  for insert
  to anon, authenticated
  with check (status = 'pending');

-- Modération : tout compte connecté (les inscriptions sont désactivées,
-- seuls les comptes créés à la main existent).
drop policy if exists "moderation authentifiee" on public.victories;
create policy "moderation authentifiee"
  on public.victories
  for all
  to authenticated
  using (true)
  with check (true);

grant usage on schema public to anon, authenticated;
grant select, insert on public.victories to anon;
grant select, insert, update, delete on public.victories to authenticated;
