-- ============================================================================
-- Roomly — Supabase schema
-- Run once in Supabase Studio → SQL Editor → New query → Run.
--
-- Every table has RLS ENABLED with NO policies. That is deliberate: the app
-- only ever touches the DB from the server using the service-role key, which
-- bypasses RLS. So the anon/public key can read nothing, which is exactly
-- what we want.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------- users -----
create table if not exists public.users (
  id         uuid primary key default gen_random_uuid(),
  clerk_id   text unique not null,
  email      text not null default '',
  name       text not null default '',
  role       text check (role in ('tenant', 'owner', 'admin')),  -- null until onboarding
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------- listings -----
create table if not exists public.listings (
  id                uuid primary key default gen_random_uuid(),
  owner_id          uuid not null references public.users(id) on delete cascade,
  title             text not null,
  location          text not null,
  rent              numeric not null,
  available_from    date not null,
  room_type         text not null default 'private'
                      check (room_type in ('private', 'shared')),
  furnishing_status text not null default 'furnished'
                      check (furnishing_status in ('furnished', 'semi-furnished', 'unfurnished')),
  photos            text[] not null default '{}',   -- public Supabase Storage URLs
  is_filled         boolean not null default false,
  created_at        timestamptz not null default now()
);
create index if not exists listings_owner_idx  on public.listings (owner_id);
create index if not exists listings_open_idx   on public.listings (is_filled, created_at desc);

-- ------------------------------------------------------ tenant_profiles -----
create table if not exists public.tenant_profiles (
  id                 uuid primary key default gen_random_uuid(),
  tenant_id          uuid not null unique references public.users(id) on delete cascade,
  preferred_location text not null,
  budget_min         numeric not null,
  budget_max         numeric not null,
  move_in_date       date   not null,
  notes              text,
  created_at         timestamptz not null default now()
);

-- ------------------------------------------------------------ interests -----
create table if not exists public.interests (
  id         uuid primary key default gen_random_uuid(),
  tenant_id  uuid not null references public.users(id)    on delete cascade,
  listing_id uuid not null references public.listings(id) on delete cascade,
  status     text not null default 'pending'
               check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  unique (tenant_id, listing_id)   -- one interest per tenant per listing
);
create index if not exists interests_listing_idx on public.interests (listing_id);

-- ------------------------------------------------------------- messages -----
create table if not exists public.messages (
  id          uuid primary key default gen_random_uuid(),
  interest_id uuid not null references public.interests(id) on delete cascade,
  sender_id   uuid not null references public.users(id)     on delete cascade,
  body        text not null,
  created_at  timestamptz not null default now()
);
create index if not exists messages_interest_idx on public.messages (interest_id, created_at);

-- -------------------------------------------------- compatibility_scores -----
create table if not exists public.compatibility_scores (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references public.users(id)    on delete cascade,
  listing_id  uuid not null references public.listings(id) on delete cascade,
  score       integer not null check (score between 0 and 100),
  explanation text not null default '',
  source      text not null default 'llm' check (source in ('llm', 'fallback')),
  created_at  timestamptz not null default now(),
  unique (tenant_id, listing_id)   -- scores are cached, never recomputed
);

-- -------------------------------------------------------- notifications -----
create table if not exists public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.users(id) on delete cascade,
  type       text not null,
  payload    jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);

-- ------------------------------------------------------------------ RLS -----
alter table public.users                enable row level security;
alter table public.listings             enable row level security;
alter table public.tenant_profiles      enable row level security;
alter table public.interests            enable row level security;
alter table public.messages             enable row level security;
alter table public.compatibility_scores enable row level security;
alter table public.notifications        enable row level security;

-- ------------------------------------------------------------- promoting ----
-- To make yourself an admin after signing up:
--   update public.users set role = 'admin' where email = 'you@example.com';

-- ---------------------------------------------------------------- storage ---
-- Public bucket for listing photos. Uploads go through the server (service-role
-- key), so no storage policies are needed for writes; `public = true` just makes
-- the resulting URLs readable without a signed token.
insert into storage.buckets (id, name, public)
values ('listing-photos', 'listing-photos', true)
on conflict (id) do nothing;

-- ------------------------------------------------ already have an old DB? ----
-- If you ran an earlier version of this file, just add the new column:
--   alter table public.listings add column if not exists photos text[] not null default '{}';
