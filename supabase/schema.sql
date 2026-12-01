create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 80),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

revoke all on table public.profiles from anon, authenticated;
grant select on table public.profiles to authenticated;

drop policy if exists "Users can read their own profile" on public.profiles;
create policy "Users can read their own profile"
  on public.profiles
  for select
  to authenticated
  using ((select auth.uid()) = id);

create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    left(
      coalesce(
        nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
        nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
        'Leitor'
      ),
      80
    )
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.create_profile_for_new_user();

create table if not exists public.user_data (
  user_id uuid not null references auth.users (id) on delete cascade,
  data_key text not null check (
    data_key ~ '^(litTunePerfil|historiasLitTune|litTuneFavoritos|litTuneHistoriasFavoritas|litTunePlaylists|litTunePlataformas|preferenciasLeitura|tema|progresso-historia-.+|progresso-exemplo-.+)$'
  ),
  data_value text not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, data_key)
);

alter table public.user_data enable row level security;
revoke all on table public.user_data from anon, authenticated;
grant select, insert, update, delete on table public.user_data to authenticated;

drop policy if exists "Users can manage their own app data" on public.user_data;
create policy "Users can manage their own app data"
  on public.user_data
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create table if not exists public.user_data_migrations (
  user_id uuid primary key references auth.users (id) on delete cascade,
  completed_at timestamptz not null default now()
);

alter table public.user_data_migrations enable row level security;
revoke all on table public.user_data_migrations from anon, authenticated;
grant select on table public.user_data_migrations to authenticated;

drop policy if exists "Users can read their own migration status" on public.user_data_migrations;
create policy "Users can read their own migration status"
  on public.user_data_migrations
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create table if not exists public.community_posts (
  id text primary key default gen_random_uuid()::text,
  author_id uuid not null references auth.users (id) on delete cascade,
  author_name text not null check (char_length(author_name) between 1 and 80),
  content text not null check (char_length(content) between 1 and 5000),
  category text not null check (
    category in ('Geral', 'Livros', 'Fanfics', 'Música', 'Recomendações')
  ),
  created_at timestamptz not null default now()
);

alter table public.community_posts enable row level security;
revoke all on table public.community_posts from anon, authenticated;
grant select, insert, delete on table public.community_posts to authenticated;

drop policy if exists "Authenticated users can read community posts" on public.community_posts;
create policy "Authenticated users can read community posts"
  on public.community_posts
  for select
  to authenticated
  using (true);

drop policy if exists "Users can publish their own posts" on public.community_posts;
create policy "Users can publish their own posts"
  on public.community_posts
  for insert
  to authenticated
  with check ((select auth.uid()) = author_id);

drop policy if exists "Users can delete their own posts" on public.community_posts;
create policy "Users can delete their own posts"
  on public.community_posts
  for delete
  to authenticated
  using ((select auth.uid()) = author_id);

create table if not exists public.community_likes (
  post_id text not null references public.community_posts (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

alter table public.community_likes enable row level security;
revoke all on table public.community_likes from anon, authenticated;
grant select, insert, delete on table public.community_likes to authenticated;

drop policy if exists "Authenticated users can read community likes" on public.community_likes;
create policy "Authenticated users can read community likes"
  on public.community_likes
  for select
  to authenticated
  using (true);

drop policy if exists "Users can like posts as themselves" on public.community_likes;
create policy "Users can like posts as themselves"
  on public.community_likes
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can remove their own likes" on public.community_likes;
create policy "Users can remove their own likes"
  on public.community_likes
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

create table if not exists public.community_comments (
  id uuid primary key default gen_random_uuid(),
  post_id text not null references public.community_posts (id) on delete cascade,
  author_id uuid not null references auth.users (id) on delete cascade,
  author_name text not null check (char_length(author_name) between 1 and 80),
  content text not null check (char_length(content) between 1 and 500),
  created_at timestamptz not null default now()
);

alter table public.community_comments enable row level security;
revoke all on table public.community_comments from anon, authenticated;
grant select, insert, delete on table public.community_comments to authenticated;

drop policy if exists "Authenticated users can read community comments" on public.community_comments;
create policy "Authenticated users can read community comments"
  on public.community_comments
  for select
  to authenticated
  using (true);

drop policy if exists "Users can comment as themselves" on public.community_comments;
create policy "Users can comment as themselves"
  on public.community_comments
  for insert
  to authenticated
  with check ((select auth.uid()) = author_id);

drop policy if exists "Users can delete their own comments" on public.community_comments;
create policy "Users can delete their own comments"
  on public.community_comments
  for delete
  to authenticated
  using ((select auth.uid()) = author_id);

create or replace function public.import_littune_local_data(
  p_data jsonb,
  p_posts jsonb
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  current_user_name text;
begin
  if current_user_id is null then
    raise exception 'Authentication required';
  end if;

  insert into public.user_data_migrations (user_id)
  values (current_user_id)
  on conflict (user_id) do nothing;

  if not found then
    return false;
  end if;

  insert into public.user_data (user_id, data_key, data_value)
  select current_user_id, entry.key, entry.value #>> '{}'
  from jsonb_each(coalesce(p_data, '{}'::jsonb)) as entry
  where entry.key ~ '^(litTunePerfil|historiasLitTune|litTuneFavoritos|litTuneHistoriasFavoritas|litTunePlaylists|litTunePlataformas|preferenciasLeitura|tema|progresso-historia-.+|progresso-exemplo-.+)$'
    and jsonb_typeof(entry.value) = 'string'
  on conflict (user_id, data_key) do nothing;

  select display_name
  into current_user_name
  from public.profiles
  where id = current_user_id;

  insert into public.community_posts (
    id,
    author_id,
    author_name,
    content,
    category,
    created_at
  )
  select
    left(coalesce(nullif(post->>'id', ''), gen_random_uuid()::text), 100),
    current_user_id,
    left(coalesce(nullif(current_user_name, ''), 'Leitor'), 80),
    left(post->>'texto', 5000),
    case
      when post->>'categoria' in ('Geral', 'Livros', 'Fanfics', 'Música', 'Recomendações')
        then post->>'categoria'
      else 'Geral'
    end,
    coalesce(nullif(post->>'data', '')::timestamptz, now())
  from jsonb_array_elements(coalesce(p_posts, '[]'::jsonb)) as legacy_posts(post)
  where post->>'nome' = 'Você'
    and char_length(coalesce(post->>'texto', '')) between 1 and 5000
  on conflict (id) do nothing;

  insert into public.community_likes (post_id, user_id)
  select
    left(coalesce(nullif(source.post->>'id', ''), gen_random_uuid()::text), 100),
    current_user_id
  from jsonb_array_elements(coalesce(p_posts, '[]'::jsonb)) as source(post)
  join public.community_posts as imported_post
    on imported_post.id = left(source.post->>'id', 100)
    and imported_post.author_id = current_user_id
  where source.post->>'nome' = 'Você'
    and coalesce((source.post->>'curtido')::boolean, false)
  on conflict (post_id, user_id) do nothing;

  insert into public.community_comments (
    post_id,
    author_id,
    author_name,
    content
  )
  select
    left(coalesce(nullif(source.post->>'id', ''), gen_random_uuid()::text), 100),
    current_user_id,
    left(coalesce(nullif(current_user_name, ''), 'Leitor'), 80),
    left(comment.item->>'texto', 500)
  from jsonb_array_elements(coalesce(p_posts, '[]'::jsonb)) as source(post)
    join public.community_posts as imported_post
      on imported_post.id = left(source.post->>'id', 100)
      and imported_post.author_id = current_user_id
  cross join lateral jsonb_array_elements(
    case
      when jsonb_typeof(source.post->'comentarios') = 'array'
        then source.post->'comentarios'
      else '[]'::jsonb
    end
  ) as comment(item)
  where source.post->>'nome' = 'Você'
    and comment.item->>'nome' = 'Você'
    and char_length(coalesce(comment.item->>'texto', '')) between 1 and 500;

  return true;
end;
$$;

revoke all on function public.import_littune_local_data(jsonb, jsonb) from public, anon;
grant execute on function public.import_littune_local_data(jsonb, jsonb) to authenticated;
