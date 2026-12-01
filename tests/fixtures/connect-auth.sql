-- PostgREST supplies these signed claims on the hosted instance. CI injects fixture claims only.
alter table auth.users add column email text;
alter table auth.users add column email_confirmed_at timestamptz;
alter table auth.users add column is_anonymous boolean not null default false;
alter table auth.users add column banned_until timestamptz;
create function auth.jwt() returns jsonb language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb
$$;
create function auth.uid() returns uuid language sql stable as $$
  select (auth.jwt()->>'sub')::uuid
$$;
