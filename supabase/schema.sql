create table if not exists public.user_progress (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_progress enable row level security;

grant select, insert, update on public.user_progress to authenticated;

drop policy if exists "Users can read own progress" on public.user_progress;
create policy "Users can read own progress"
  on public.user_progress for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert own progress" on public.user_progress;
create policy "Users can insert own progress"
  on public.user_progress for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update own progress" on public.user_progress;
create policy "Users can update own progress"
  on public.user_progress for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Web Push VAPID Subscriptions
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete cascade,
  endpoint text unique not null,
  p256dh text not null,
  auth text not null,
  lat double precision default 23.8103,
  lon double precision default 90.4125,
  school smallint default 1,
  prayer_adjust_min integer default 0,
  reminder_offset_min integer default 10,
  lang text default 'en',
  updated_at timestamptz not null default now()
);

alter table public.push_subscriptions enable row level security;

grant select, insert, update, delete on public.push_subscriptions to authenticated;

drop policy if exists "Users can manage own push subscriptions" on public.push_subscriptions;
create policy "Users can manage own push subscriptions"
  on public.push_subscriptions for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Community Verified Mosques, Taraweeh & Free Iftar Locations
create table if not exists public.community_places (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null check (category in ('mosque', 'taraweeh', 'free_iftar', 'free_sehri', 'charity_event')),
  lat double precision not null,
  lon double precision not null,
  address text,
  taraweeh_time text,
  iftar_note text,
  event_date date,
  distribution_time text,
  google_maps_url text,
  contact_phone text,
  photo_url text,
  availability_status text not null default 'available' check (availability_status in ('available', 'limited', 'almost_finished', 'completed')),
  iftar_menu text,
  available_for text not null default 'everyone' check (available_for in ('everyone', 'students', 'travelers')),
  volunteer_needed boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  confirmations integer not null default 1,
  reports integer not null default 0,
  submitted_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.community_places
  add column if not exists reports integer not null default 0,
  add column if not exists event_date date,
  add column if not exists distribution_time text,
  add column if not exists google_maps_url text,
  add column if not exists contact_phone text,
  add column if not exists photo_url text,
  add column if not exists availability_status text not null default 'available',
  add column if not exists iftar_menu text,
  add column if not exists available_for text not null default 'everyone',
  add column if not exists volunteer_needed boolean not null default false;

alter table public.community_places drop constraint if exists community_places_category_check;
alter table public.community_places
  add constraint community_places_category_check
  check (category in ('mosque', 'taraweeh', 'free_iftar', 'free_sehri', 'charity_event'));

alter table public.community_places drop constraint if exists community_places_availability_status_check;
alter table public.community_places
  add constraint community_places_availability_status_check
  check (availability_status in ('available', 'limited', 'almost_finished', 'completed'));

create table if not exists public.community_place_feedback (
  id uuid primary key default gen_random_uuid(),
  place_id uuid references public.community_places (id) on delete cascade,
  flag_type text not null check (flag_type in ('green', 'red', 'thank_you')),
  comment text,
  sender_name text,
  sender_area text,
  ameen_count integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.community_place_feedback
  add column if not exists sender_name text,
  add column if not exists sender_area text,
  add column if not exists ameen_count integer not null default 0;

alter table public.community_place_feedback drop constraint if exists community_place_feedback_flag_type_check;
alter table public.community_place_feedback
  add constraint community_place_feedback_flag_type_check
  check (flag_type in ('green', 'red', 'thank_you'));
alter table public.community_place_feedback alter column place_id drop not null;

alter table public.community_place_feedback enable row level security;
grant select on public.community_place_feedback to anon, authenticated;
grant all on public.community_place_feedback to service_role;

drop policy if exists "Anyone can read place feedback" on public.community_place_feedback;
create policy "Anyone can read place feedback"
  on public.community_place_feedback for select
  to anon, authenticated
  using (true);

alter table public.community_places enable row level security;

grant select on public.community_places to anon, authenticated;
grant insert on public.community_places to authenticated;
grant all on public.community_places to service_role;

drop policy if exists "Anyone can read approved community places" on public.community_places;
create policy "Anyone can read approved community places"
  on public.community_places for select
  to anon, authenticated
  using (status = 'approved');

drop policy if exists "Authenticated users can submit community places" on public.community_places;
create policy "Authenticated users can submit community places"
  on public.community_places for insert
  to authenticated
  with check ((select auth.uid()) = submitted_by or submitted_by is null);

-- Global Moderation Settings (Auto Mode Toggle)
create table if not exists public.app_moderation_settings (
  id text primary key default 'default',
  auto_approve boolean not null default false,
  updated_at timestamptz not null default now()
);

insert into public.app_moderation_settings (id, auto_approve)
values ('default', false)
on conflict (id) do nothing;

alter table public.app_moderation_settings enable row level security;
grant select on public.app_moderation_settings to anon, authenticated;
grant all on public.app_moderation_settings to service_role;

drop policy if exists "Anyone can read moderation settings" on public.app_moderation_settings;
create policy "Anyone can read moderation settings"
  on public.app_moderation_settings for select
  to anon, authenticated
  using (true);
