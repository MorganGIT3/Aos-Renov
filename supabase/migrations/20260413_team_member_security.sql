create extension if not exists pgcrypto;

create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.workspace_users (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'co_owner')),
  created_at timestamptz not null default now(),
  unique(workspace_id, user_id)
);

create table if not exists public.team_members (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null,
  role text not null default 'Ouvrier',
  email text,
  phone text,
  pin_hash text not null,
  pin_hmac text not null unique,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.team_member_sessions (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.team_members(id) on delete cascade,
  token text not null unique,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table if not exists public.team_member_pin_attempts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references public.workspaces(id) on delete cascade,
  attempted_pin_hmac text not null,
  attempted_at timestamptz not null default now(),
  ip_address text
);

create table if not exists public.team_member_permissions (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.team_members(id) on delete cascade,
  feature text not null check (feature in (
    'dashboard','estimation','quotes','ai-visualization',
    'prospects','projects','clients','planning','crm','team'
  )),
  is_enabled boolean not null default false,
  unique(member_id, feature)
);

create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null,
  email text default '',
  phone text default '',
  created_at timestamptz not null default now()
);

create table if not exists public.chantiers (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  nom text not null,
  client_id uuid references public.clients(id) on delete set null,
  date_debut date not null,
  duree text not null,
  images jsonb not null default '[]'::jsonb,
  statut text not null default 'planifié' check (statut in ('planifié', 'en cours', 'terminé')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.team_member_assignments (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.team_members(id) on delete cascade,
  chantier_id uuid not null references public.chantiers(id) on delete cascade,
  assigned_at timestamptz not null default now(),
  assigned_by uuid references auth.users(id),
  unique(member_id, chantier_id)
);

create table if not exists public.team_member_chantier_notes (
  id uuid primary key default gen_random_uuid(),
  member_id uuid references public.team_members(id) on delete set null,
  chantier_id uuid not null references public.chantiers(id) on delete cascade,
  note text not null,
  created_at timestamptz not null default now()
);

create or replace function public.current_workspace_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select workspace_id
  from public.workspace_users
  where user_id = auth.uid()
  limit 1
$$;

create or replace function public.is_workspace_admin(target_workspace uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.workspace_users wu
    where wu.user_id = auth.uid()
      and wu.workspace_id = target_workspace
      and wu.role in ('owner', 'co_owner')
  )
$$;

create or replace function public.check_pin_unique(p_hmac text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select not exists (select 1 from public.team_members where pin_hmac = p_hmac)
$$;

create or replace function public.member_can_write_note(member uuid, chantier uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.team_member_assignments a
    where a.member_id = member and a.chantier_id = chantier
  )
$$;

alter table public.workspaces enable row level security;
alter table public.workspace_users enable row level security;
alter table public.team_members enable row level security;
alter table public.team_member_sessions enable row level security;
alter table public.team_member_pin_attempts enable row level security;
alter table public.team_member_permissions enable row level security;
alter table public.team_member_assignments enable row level security;
alter table public.team_member_chantier_notes enable row level security;
alter table public.clients enable row level security;
alter table public.chantiers enable row level security;

drop policy if exists "workspace users select own workspace" on public.workspace_users;
create policy "workspace users select own workspace"
on public.workspace_users for select
using (user_id = auth.uid());

drop policy if exists "workspace admins manage workspace users" on public.workspace_users;
create policy "workspace admins manage workspace users"
on public.workspace_users for all
using (public.is_workspace_admin(workspace_id))
with check (public.is_workspace_admin(workspace_id));

drop policy if exists "workspace admins manage team members" on public.team_members;
create policy "workspace admins manage team members"
on public.team_members for all
using (public.is_workspace_admin(workspace_id))
with check (public.is_workspace_admin(workspace_id));

drop policy if exists "members read own profile by session role" on public.team_members;
create policy "members read own profile by session role"
on public.team_members for select
using (
  auth.jwt() ->> 'role' = 'team_member'
  and id::text = auth.jwt() ->> 'sub'
);

drop policy if exists "workspace admins manage permissions" on public.team_member_permissions;
create policy "workspace admins manage permissions"
on public.team_member_permissions for all
using (
  public.is_workspace_admin(
    (select workspace_id from public.team_members tm where tm.id = member_id)
  )
)
with check (
  public.is_workspace_admin(
    (select workspace_id from public.team_members tm where tm.id = member_id)
  )
);

drop policy if exists "members read own permissions" on public.team_member_permissions;
create policy "members read own permissions"
on public.team_member_permissions for select
using (
  auth.jwt() ->> 'role' = 'team_member'
  and member_id::text = auth.jwt() ->> 'sub'
);

drop policy if exists "workspace admins manage assignments" on public.team_member_assignments;
create policy "workspace admins manage assignments"
on public.team_member_assignments for all
using (
  public.is_workspace_admin(
    (select workspace_id from public.team_members tm where tm.id = member_id)
  )
)
with check (
  public.is_workspace_admin(
    (select workspace_id from public.team_members tm where tm.id = member_id)
  )
);

drop policy if exists "members read own assignments" on public.team_member_assignments;
create policy "members read own assignments"
on public.team_member_assignments for select
using (
  auth.jwt() ->> 'role' = 'team_member'
  and member_id::text = auth.jwt() ->> 'sub'
);

drop policy if exists "workspace admins read all notes" on public.team_member_chantier_notes;
create policy "workspace admins read all notes"
on public.team_member_chantier_notes for select
using (
  public.is_workspace_admin(
    (select workspace_id from public.chantiers c where c.id = chantier_id)
  )
);

drop policy if exists "members insert assigned chantier notes" on public.team_member_chantier_notes;
create policy "members insert assigned chantier notes"
on public.team_member_chantier_notes for insert
with check (
  auth.jwt() ->> 'role' = 'team_member'
  and member_id::text = auth.jwt() ->> 'sub'
  and public.member_can_write_note(member_id, chantier_id)
);

drop policy if exists "workspace admins manage clients" on public.clients;
create policy "workspace admins manage clients"
on public.clients for all
using (public.is_workspace_admin(workspace_id))
with check (public.is_workspace_admin(workspace_id));

drop policy if exists "members read clients for assigned chantiers" on public.clients;
create policy "members read clients for assigned chantiers"
on public.clients for select
using (
  auth.jwt() ->> 'role' = 'team_member'
  and exists (
    select 1
    from public.chantiers c
    join public.team_member_assignments a on a.chantier_id = c.id
    where c.client_id = clients.id
      and a.member_id::text = auth.jwt() ->> 'sub'
  )
);

drop policy if exists "workspace admins manage chantiers" on public.chantiers;
create policy "workspace admins manage chantiers"
on public.chantiers for all
using (public.is_workspace_admin(workspace_id))
with check (public.is_workspace_admin(workspace_id));

drop policy if exists "members read assigned chantiers" on public.chantiers;
create policy "members read assigned chantiers"
on public.chantiers for select
using (
  auth.jwt() ->> 'role' = 'team_member'
  and exists (
    select 1 from public.team_member_assignments a
    where a.chantier_id = chantiers.id
      and a.member_id::text = auth.jwt() ->> 'sub'
  )
);

revoke all on public.team_member_sessions from anon, authenticated;
revoke all on public.team_member_pin_attempts from anon, authenticated;
