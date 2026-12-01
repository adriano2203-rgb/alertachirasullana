-- Isolated test doubles for Supabase-managed system objects.
alter table auth.users add column raw_app_meta_data jsonb not null default '{}';
create schema storage;
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text,metadata jsonb);
alter table storage.objects enable row level security;
grant usage on schema storage to anon,authenticated;
grant select on storage.objects to anon,authenticated;
create function storage.foldername(p_name text) returns text[] language sql immutable as $$
  select (string_to_array(p_name,'/'))[1:cardinality(string_to_array(p_name,'/'))-1]
$$;
