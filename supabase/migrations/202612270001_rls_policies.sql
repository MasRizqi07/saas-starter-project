-- LedgerOps Row-Level Security Policies
-- Apply after Prisma schema tables exist in public schema.
-- Follows Supabase security rules: TO authenticated, (select auth.uid()), USING + WITH CHECK.

alter table public.users enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_memberships enable row level security;
alter table public.workspace_invitations enable row level security;
alter table public.clients enable row level security;
alter table public.projects enable row level security;
alter table public.tasks enable row level security;
alter table public.subscriptions enable row level security;
alter table public.stripe_webhook_events enable row level security;
alter table public.workspace_events enable row level security;
alter table public.workspace_metrics_projections enable row level security;
alter table public.project_health_projections enable row level security;

-- Users: read own row or fellow workspace members; update only own row.
create policy "users_select_self_or_teammates"
  on public.users for select
  to authenticated
  using (
    id = (select auth.uid())::text
    or exists (
      select 1
      from public.workspace_memberships wm_self
      join public.workspace_memberships wm_other
        on wm_self.workspace_id = wm_other.workspace_id
      where wm_self.user_id = (select auth.uid())::text
        and wm_other.user_id = public.users.id
    )
  );

create policy "users_update_self"
  on public.users for update
  to authenticated
  using (id = (select auth.uid())::text)
  with check (id = (select auth.uid())::text);

-- Workspaces: visible only to members; updatable only by OWNER or ADMIN.
create policy "workspaces_select_member"
  on public.workspaces for select
  to authenticated
  using (
    exists (
      select 1 from public.workspace_memberships wm
      where wm.workspace_id = public.workspaces.id
        and wm.user_id = (select auth.uid())::text
    )
  );

create policy "workspaces_update_admin"
  on public.workspaces for update
  to authenticated
  using (
    exists (
      select 1 from public.workspace_memberships wm
      where wm.workspace_id = public.workspaces.id
        and wm.user_id = (select auth.uid())::text
        and wm.role in ('OWNER', 'ADMIN')
    )
  )
  with check (
    exists (
      select 1 from public.workspace_memberships wm
      where wm.workspace_id = public.workspaces.id
        and wm.user_id = (select auth.uid())::text
        and wm.role in ('OWNER', 'ADMIN')
    )
  );

-- Workspace memberships: readable by workspace members.
create policy "memberships_select_workspace"
  on public.workspace_memberships for select
  to authenticated
  using (
    exists (
      select 1 from public.workspace_memberships wm
      where wm.workspace_id = public.workspace_memberships.workspace_id
        and wm.user_id = (select auth.uid())::text
    )
  );

-- Clients: readable by workspace members; writable by OWNER, ADMIN, MEMBER.
create policy "clients_select_workspace"
  on public.clients for select
  to authenticated
  using (
    exists (
      select 1 from public.workspace_memberships wm
      where wm.workspace_id = public.clients.workspace_id
        and wm.user_id = (select auth.uid())::text
    )
  );

create policy "clients_insert_member"
  on public.clients for insert
  to authenticated
  with check (
    exists (
      select 1 from public.workspace_memberships wm
      where wm.workspace_id = public.clients.workspace_id
        and wm.user_id = (select auth.uid())::text
        and wm.role in ('OWNER', 'ADMIN', 'MEMBER')
    )
  );

create policy "clients_update_member"
  on public.clients for update
  to authenticated
  using (
    exists (
      select 1 from public.workspace_memberships wm
      where wm.workspace_id = public.clients.workspace_id
        and wm.user_id = (select auth.uid())::text
        and wm.role in ('OWNER', 'ADMIN', 'MEMBER')
    )
  )
  with check (
    exists (
      select 1 from public.workspace_memberships wm
      where wm.workspace_id = public.clients.workspace_id
        and wm.user_id = (select auth.uid())::text
        and wm.role in ('OWNER', 'ADMIN', 'MEMBER')
    )
  );

create policy "clients_delete_admin"
  on public.clients for delete
  to authenticated
  using (
    exists (
      select 1 from public.workspace_memberships wm
      where wm.workspace_id = public.clients.workspace_id
        and wm.user_id = (select auth.uid())::text
        and wm.role in ('OWNER', 'ADMIN')
    )
  );

-- Projects: tenant-isolated per workspace membership.
create policy "projects_select_workspace"
  on public.projects for select
  to authenticated
  using (
    exists (
      select 1 from public.workspace_memberships wm
      where wm.workspace_id = public.projects.workspace_id
        and wm.user_id = (select auth.uid())::text
    )
  );

create policy "projects_insert_member"
  on public.projects for insert
  to authenticated
  with check (
    exists (
      select 1 from public.workspace_memberships wm
      where wm.workspace_id = public.projects.workspace_id
        and wm.user_id = (select auth.uid())::text
        and wm.role in ('OWNER', 'ADMIN', 'MEMBER')
    )
  );

create policy "projects_update_member"
  on public.projects for update
  to authenticated
  using (
    exists (
      select 1 from public.workspace_memberships wm
      where wm.workspace_id = public.projects.workspace_id
        and wm.user_id = (select auth.uid())::text
        and wm.role in ('OWNER', 'ADMIN', 'MEMBER')
    )
  )
  with check (
    exists (
      select 1 from public.workspace_memberships wm
      where wm.workspace_id = public.projects.workspace_id
        and wm.user_id = (select auth.uid())::text
        and wm.role in ('OWNER', 'ADMIN', 'MEMBER')
    )
  );

create policy "projects_delete_admin"
  on public.projects for delete
  to authenticated
  using (
    exists (
      select 1 from public.workspace_memberships wm
      where wm.workspace_id = public.projects.workspace_id
        and wm.user_id = (select auth.uid())::text
        and wm.role in ('OWNER', 'ADMIN')
    )
  );

-- Tasks: tenant-isolated per workspace membership.
create policy "tasks_select_workspace"
  on public.tasks for select
  to authenticated
  using (
    exists (
      select 1 from public.workspace_memberships wm
      where wm.workspace_id = public.tasks.workspace_id
        and wm.user_id = (select auth.uid())::text
    )
  );

create policy "tasks_insert_member"
  on public.tasks for insert
  to authenticated
  with check (
    exists (
      select 1 from public.workspace_memberships wm
      where wm.workspace_id = public.tasks.workspace_id
        and wm.user_id = (select auth.uid())::text
        and wm.role in ('OWNER', 'ADMIN', 'MEMBER')
    )
  );

create policy "tasks_update_member"
  on public.tasks for update
  to authenticated
  using (
    exists (
      select 1 from public.workspace_memberships wm
      where wm.workspace_id = public.tasks.workspace_id
        and wm.user_id = (select auth.uid())::text
        and wm.role in ('OWNER', 'ADMIN', 'MEMBER')
    )
  )
  with check (
    exists (
      select 1 from public.workspace_memberships wm
      where wm.workspace_id = public.tasks.workspace_id
        and wm.user_id = (select auth.uid())::text
        and wm.role in ('OWNER', 'ADMIN', 'MEMBER')
    )
  );

create policy "tasks_delete_member"
  on public.tasks for delete
  to authenticated
  using (
    exists (
      select 1 from public.workspace_memberships wm
      where wm.workspace_id = public.tasks.workspace_id
        and wm.user_id = (select auth.uid())::text
        and wm.role in ('OWNER', 'ADMIN', 'MEMBER')
    )
  );

-- Subscriptions, events, and read-model projections: read-only for authenticated members; mutated strictly server-side.
create policy "subscriptions_select_workspace"
  on public.subscriptions for select
  to authenticated
  using (
    exists (
      select 1 from public.workspace_memberships wm
      where wm.workspace_id = public.subscriptions.workspace_id
        and wm.user_id = (select auth.uid())::text
    )
  );

create policy "workspace_events_select_workspace"
  on public.workspace_events for select
  to authenticated
  using (
    exists (
      select 1 from public.workspace_memberships wm
      where wm.workspace_id = public.workspace_events.workspace_id
        and wm.user_id = (select auth.uid())::text
    )
  );

create policy "workspace_metrics_select_workspace"
  on public.workspace_metrics_projections for select
  to authenticated
  using (
    exists (
      select 1 from public.workspace_memberships wm
      where wm.workspace_id = public.workspace_metrics_projections.workspace_id
        and wm.user_id = (select auth.uid())::text
    )
  );

create policy "project_health_select_workspace"
  on public.project_health_projections for select
  to authenticated
  using (
    exists (
      select 1
      from public.projects p
      join public.workspace_memberships wm on wm.workspace_id = p.workspace_id
      where p.id = public.project_health_projections.project_id
        and wm.user_id = (select auth.uid())::text
    )
  );

-- stripe_webhook_events intentionally has zero authenticated/anon policies (server-only table).
