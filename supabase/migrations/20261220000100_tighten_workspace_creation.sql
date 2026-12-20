-- Remove direct client inserts on workspaces.
-- Authenticated users must create workspaces through the create_workspace RPC,
-- which atomically adds the caller as owner. A direct insert policy allowed
-- clients to create orphan workspaces with no membership row.
drop policy if exists workspaces_owner_insert on public.workspaces;
