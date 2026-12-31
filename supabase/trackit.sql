-- One revision per owner makes a restore atomic across modules.
create table public.trackit_workspaces (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  revision bigint not null default 0 check (revision >= 0),
  settings jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create table public.trackit_records (
  owner_id uuid not null references public.trackit_workspaces(owner_id) on delete cascade,
  collection text not null check (collection in ('categories','items','trash','tasks','transactions','knowledge','links')),
  record_id text not null,
  position integer not null,
  body jsonb not null check (body->>'id' = record_id),
  primary key (owner_id, collection, record_id)
);
alter table public.trackit_workspaces enable row level security;
alter table public.trackit_records enable row level security;
revoke all on public.trackit_workspaces,public.trackit_records from public, anon, authenticated;
grant select, insert, update, delete on public.trackit_workspaces,public.trackit_records to authenticated;
create policy trackit_owner on public.trackit_workspaces for all to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy trackit_owner on public.trackit_records for all to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

create function public.trackit_read() returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('revision',w.revision,'workspace',w.settings ||
    (select jsonb_object_agg(k, coalesce((select jsonb_agg(r.body order by r.position)
      from public.trackit_records r where r.owner_id=w.owner_id and r.collection=k),'[]'::jsonb))
    from unnest(array['categories','items','trash','tasks','transactions','knowledge','links']) k))
  from public.trackit_workspaces w where w.owner_id=auth.uid()
$$;

create function public.trackit_save(expected bigint, workspace jsonb) returns bigint
language plpgsql security invoker set search_path = '' as $$
declare
  owner uuid := auth.uid();
  collections text[] := array['categories','items','trash','tasks','transactions','knowledge','links'];
  new_revision bigint;
begin
  insert into public.trackit_workspaces(owner_id) values(owner) on conflict do nothing;
  update public.trackit_workspaces set revision=revision+1, updated_at=now(), settings=workspace-collections
    where owner_id=owner and revision=expected returning revision into new_revision;
  if not found then raise exception 'trackit_conflict'; end if;
  delete from public.trackit_records r where r.owner_id=owner and not exists
    (select from jsonb_array_elements(workspace->r.collection) e where e->>'id'=r.record_id);
  insert into public.trackit_records as r(owner_id,collection,record_id,position,body)
    select owner,k,e->>'id',ord,e from unnest(collections) k
    cross join lateral jsonb_array_elements(workspace->k) with ordinality t(e,ord)
    on conflict (owner_id,collection,record_id) do update
      set position=excluded.position,body=excluded.body
      where (r.position,r.body) is distinct from (excluded.position,excluded.body);
  return new_revision;
end $$;
revoke all on function public.trackit_read(),public.trackit_save(bigint,jsonb) from public,anon;
grant execute on function public.trackit_read(),public.trackit_save(bigint,jsonb) to authenticated;
