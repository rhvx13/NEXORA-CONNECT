-- NEXORA CONNECT: multi-tenant workspace foundation.
-- Additive migration: preserves existing owner_id records and creates one personal workspace per existing user.
begin;

create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,58}[a-z0-9]$'),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.workspace_members (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','admin','member','viewer')),
  joined_at timestamptz not null default now(),
  primary key (workspace_id,user_id)
);
create index if not exists workspace_members_user_idx on public.workspace_members(user_id,workspace_id);

create or replace function public.is_workspace_member(p_workspace_id uuid)
returns boolean language sql stable security definer
set search_path=public,pg_temp
as $$
  select exists(select 1 from public.workspace_members wm
    where wm.workspace_id=p_workspace_id and wm.user_id=(select auth.uid()));
$$;
create or replace function public.has_workspace_role(p_workspace_id uuid,p_roles text[])
returns boolean language sql stable security definer
set search_path=public,pg_temp
as $$
  select exists(select 1 from public.workspace_members wm
    where wm.workspace_id=p_workspace_id and wm.user_id=(select auth.uid()) and wm.role=any(p_roles));
$$;
revoke all on function public.is_workspace_member(uuid) from public,anon;
revoke all on function public.has_workspace_role(uuid,text[]) from public,anon;
grant execute on function public.is_workspace_member(uuid) to authenticated;
grant execute on function public.has_workspace_role(uuid,text[]) to authenticated;

-- Every existing user receives a personal workspace. Existing records are backfilled below.
insert into public.workspaces(name,slug,created_by)
select coalesce(nullif(split_part(u.email,'@',1),''),'My') || '''s workspace',
       'user-' || replace(u.id::text,'-',''), u.id
from auth.users u
where not exists(select 1 from public.workspace_members wm where wm.user_id=u.id);

insert into public.workspace_members(workspace_id,user_id,role)
select w.id,w.created_by,'owner'
from public.workspaces w
on conflict(workspace_id,user_id) do nothing;

alter table public.integrations add column if not exists workspace_id uuid references public.workspaces(id) on delete cascade;
update public.integrations i set workspace_id=w.id
from public.workspaces w where w.created_by=i.owner_id and i.workspace_id is null;
create index if not exists integrations_workspace_created_idx on public.integrations(workspace_id,created_at desc);

alter table public.provider_connections add column if not exists workspace_id uuid references public.workspaces(id) on delete cascade;
alter table public.provider_oauth_states add column if not exists workspace_id uuid references public.workspaces(id) on delete cascade;
update public.provider_oauth_states s set workspace_id=w.id
from public.workspaces w where w.created_by=s.owner_id and s.workspace_id is null;
update public.provider_connections p set workspace_id=w.id
from public.workspaces w where w.created_by=p.owner_id and p.workspace_id is null;
create index if not exists provider_connections_workspace_idx on public.provider_connections(workspace_id,provider);

alter table public.notification_preferences add column if not exists workspace_id uuid references public.workspaces(id) on delete cascade;
update public.notification_preferences p set workspace_id=w.id
from public.workspaces w where w.created_by=p.owner_id and p.workspace_id is null;
alter table public.notification_deliveries add column if not exists workspace_id uuid references public.workspaces(id) on delete cascade;
update public.notification_deliveries d set workspace_id=w.id
from public.workspaces w where w.created_by=d.owner_id and d.workspace_id is null;

-- Fail closed: a workspace-scoped row must always have a workspace after backfill.
alter table public.integrations alter column workspace_id set not null;
alter table public.provider_connections alter column workspace_id set not null;
alter table public.provider_oauth_states alter column workspace_id set not null;
-- Replace the old per-user uniqueness with per-workspace uniqueness so one user can
-- connect the same provider in several workspaces without overwriting another workspace's row.
alter table public.provider_connections drop constraint if exists provider_connections_owner_id_provider_key;
create unique index if not exists provider_connections_workspace_provider_uidx
  on public.provider_connections(workspace_id,provider);

alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
revoke all on public.workspaces,public.workspace_members from anon;
grant select,insert,update,delete on public.workspaces to authenticated;
grant select,insert,update,delete on public.workspace_members to authenticated;

drop policy if exists workspaces_member_read on public.workspaces;
create policy workspaces_member_read on public.workspaces for select to authenticated
using(public.is_workspace_member(id));
drop policy if exists workspaces_owner_insert on public.workspaces;
create policy workspaces_owner_insert on public.workspaces for insert to authenticated
with check(created_by=(select auth.uid()));
drop policy if exists workspaces_admin_update on public.workspaces;
create policy workspaces_admin_update on public.workspaces for update to authenticated
using(public.has_workspace_role(id,array['owner','admin']))
with check(public.has_workspace_role(id,array['owner','admin']));
drop policy if exists workspaces_owner_delete on public.workspaces;
create policy workspaces_owner_delete on public.workspaces for delete to authenticated
using(public.has_workspace_role(id,array['owner']));

drop policy if exists workspace_members_member_read on public.workspace_members;
create policy workspace_members_member_read on public.workspace_members for select to authenticated
using(public.is_workspace_member(workspace_id));
drop policy if exists workspace_members_admin_insert on public.workspace_members;
create policy workspace_members_admin_insert on public.workspace_members for insert to authenticated
with check((public.has_workspace_role(workspace_id,array['owner']) and role in ('admin','member','viewer')) or (public.has_workspace_role(workspace_id,array['admin']) and role in ('member','viewer')));
drop policy if exists workspace_members_admin_update on public.workspace_members;
create policy workspace_members_admin_update on public.workspace_members for update to authenticated
using((public.has_workspace_role(workspace_id,array['owner']) and role <> 'owner') or (public.has_workspace_role(workspace_id,array['admin']) and role in ('member','viewer')))
with check((public.has_workspace_role(workspace_id,array['owner']) and role in ('admin','member','viewer')) or (public.has_workspace_role(workspace_id,array['admin']) and role in ('member','viewer')));
drop policy if exists workspace_members_admin_delete on public.workspace_members;
create policy workspace_members_admin_delete on public.workspace_members for delete to authenticated
using(public.has_workspace_role(workspace_id,array['owner','admin']) and role <> 'owner');

-- Workspace access is additive to the existing owner policies. Editors can manage integrations;
-- viewers can read. Child records inherit access through their parent integration.
drop policy if exists integrations_workspace_select on public.integrations;
create policy integrations_workspace_select on public.integrations for select to authenticated
using(public.is_workspace_member(workspace_id));
drop policy if exists integrations_workspace_insert on public.integrations;
create policy integrations_workspace_insert on public.integrations for insert to authenticated
with check(owner_id=(select auth.uid()) and public.has_workspace_role(workspace_id,array['owner','admin','member']));
drop policy if exists integrations_workspace_update on public.integrations;
create policy integrations_workspace_update on public.integrations for update to authenticated
using(public.has_workspace_role(workspace_id,array['owner','admin','member']))
with check(public.has_workspace_role(workspace_id,array['owner','admin','member']));
drop policy if exists integrations_workspace_delete on public.integrations;
create policy integrations_workspace_delete on public.integrations for delete to authenticated
using(public.has_workspace_role(workspace_id,array['owner','admin']));

drop policy if exists provider_connections_workspace_select on public.provider_connections;
create policy provider_connections_workspace_select on public.provider_connections for select to authenticated
using(public.is_workspace_member(workspace_id));

-- Do not expose OAuth credentials or OAuth state to browser roles.
-- Notification delivery history is visible only to workspace members.
drop policy if exists notification_deliveries_workspace_select on public.notification_deliveries;
create policy notification_deliveries_workspace_select on public.notification_deliveries for select to authenticated
using(workspace_id is not null and public.is_workspace_member(workspace_id));

-- Workspace creation is performed atomically; clients cannot self-assign an elevated role.
create or replace function public.create_workspace(p_name text)
returns uuid language plpgsql security definer
set search_path=public,pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
  v_slug text;
  v_name text := trim(coalesce(p_name,''));
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  if char_length(v_name) < 2 or char_length(v_name) > 120 then raise exception 'Workspace name must be 2 to 120 characters'; end if;
  v_slug := trim(both '-' from regexp_replace(lower(v_name),'[^a-z0-9]+','-','g'));
  v_slug := left(coalesce(nullif(v_slug,''),'workspace'),45) || '-' || substr(replace(gen_random_uuid()::text,'-',''),1,10);
  insert into public.workspaces(name,slug,created_by) values(v_name,v_slug,v_uid) returning id into v_id;
  insert into public.workspace_members(workspace_id,user_id,role) values(v_id,v_uid,'owner');
  return v_id;
end;
$$;
revoke all on function public.create_workspace(text) from public,anon;
grant execute on function public.create_workspace(text) to authenticated;

-- Create a personal workspace for every new signup. The function is not executable by client roles.
create or replace function public.create_personal_workspace_for_new_user()
returns trigger language plpgsql security definer
set search_path=public,pg_temp
as $$
declare
  v_workspace_id uuid;
  v_name text;
begin
  v_name := coalesce(nullif(split_part(coalesce(new.email,''),'@',1),''),'My') || '''s workspace';
  insert into public.workspaces(name,slug,created_by)
  values(v_name,'user-' || replace(new.id::text,'-',''),new.id)
  returning id into v_workspace_id;
  insert into public.workspace_members(workspace_id,user_id,role)
  values(v_workspace_id,new.id,'owner');
  return new;
end;
$$;
revoke all on function public.create_personal_workspace_for_new_user() from public,anon,authenticated;
drop trigger if exists create_personal_workspace_after_signup on auth.users;
create trigger create_personal_workspace_after_signup
after insert on auth.users for each row
execute function public.create_personal_workspace_for_new_user();

-- Workspace members can read related monitoring records, but cannot see another tenant's rows.
drop policy if exists integration_checks_workspace_select on public.integration_checks;
create policy integration_checks_workspace_select on public.integration_checks for select to authenticated
using(exists(select 1 from public.integrations i where i.id=integration_checks.integration_id and public.is_workspace_member(i.workspace_id)));
drop policy if exists integration_events_workspace_select on public.integration_events;
create policy integration_events_workspace_select on public.integration_events for select to authenticated
using(exists(select 1 from public.integrations i where i.id=integration_events.integration_id and public.is_workspace_member(i.workspace_id)));
drop policy if exists integration_alerts_workspace_select on public.integration_alerts;
create policy integration_alerts_workspace_select on public.integration_alerts for select to authenticated
using(exists(select 1 from public.integrations i where i.id=integration_alerts.integration_id and public.is_workspace_member(i.workspace_id)));
drop policy if exists permission_mappings_workspace_select on public.permission_mappings;
create policy permission_mappings_workspace_select on public.permission_mappings for select to authenticated
using(exists(select 1 from public.integrations i where i.id=permission_mappings.integration_id and public.is_workspace_member(i.workspace_id)));

commit;
