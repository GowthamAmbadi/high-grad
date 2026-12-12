create table public.profiles (
  owner uuid primary key references auth.users(id) on delete cascade,
  id uuid not null,
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  data jsonb not null check (jsonb_typeof(data) = 'object')
);

create table public.universities (
  owner uuid not null references auth.users(id) on delete cascade,
  id uuid not null,
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  primary key (owner, id)
);

create table public.programs (
  owner uuid not null references auth.users(id) on delete cascade,
  id uuid not null,
  university_id uuid not null,
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  primary key (owner, id),
  foreign key (owner, university_id) references public.universities(owner, id) on delete no action
);
create index programs_university_idx on public.programs(owner, university_id);

create table public.applications (
  owner uuid not null references auth.users(id) on delete cascade,
  id uuid not null,
  program_id uuid not null,
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  history jsonb not null default '[]'::jsonb,
  primary key (owner, id),
  foreign key (owner, program_id) references public.programs(owner, id) on delete no action
);
create index applications_program_idx on public.applications(owner, program_id);

create function public.gradpath_track_changes() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  if TG_OP = 'UPDATE' then
    new.version := old.version + 1;
  else
    new.version := 1;
  end if;

  if TG_TABLE_NAME = 'applications' then
    if TG_OP = 'INSERT' then
      new.history := '[]'::jsonb;
    else
      new.history := old.history;
    end if;
    if TG_OP = 'INSERT' or (new.data->>'status', new.data->>'outcome')
      is distinct from (old.data->>'status', old.data->>'outcome') then
      new.history := new.history || jsonb_build_array(jsonb_build_object(
        'at', now(), 'status', new.data->>'status', 'outcome', coalesce(new.data->>'outcome', '')
      ));
    end if;
  end if;
  return new;
end;
$$;

do $$
declare relation text;
begin
  foreach relation in array array['profiles','universities','programs','applications'] loop
    execute format('alter table public.%I enable row level security', relation);
    execute format('revoke all on public.%I from public, anon, authenticated', relation);
    execute format('grant select, insert, update on public.%I to authenticated', relation);
    execute format('create policy access_own on public.%I for all to authenticated using ((select auth.uid()) = owner) with check ((select auth.uid()) = owner)', relation);
    execute format('create trigger track_changes before insert or update on public.%I for each row execute function public.gradpath_track_changes()', relation);
  end loop;
end;
$$;
