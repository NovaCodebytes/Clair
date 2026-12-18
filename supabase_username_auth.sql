-- Exécuter une seule fois après le SQL initial de Clair.
create table if not exists public.clair_usernames (
  username text primary key check (username ~ '^[a-z0-9_]{3,20}$'),
  user_id uuid unique references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create unique index if not exists clair_usernames_username_lower_uidx
  on public.clair_usernames (lower(username));

alter table public.clair_usernames enable row level security;
revoke all on public.clair_usernames from anon, authenticated;
grant all on public.clair_usernames to service_role;

-- Ajoute les comptes existants au registre sans rendre leur adresse e-mail publique.
do $$
declare
  account record;
  base_name text;
  candidate text;
  suffix integer;
begin
  for account in
    select u.id,
      regexp_replace(
        lower(coalesce(nullif(u.raw_user_meta_data->>'username', ''), nullif(u.raw_user_meta_data->>'display_name', ''), split_part(u.email, '@', 1))),
        '[^a-z0-9_]+', '_', 'g'
      ) as raw_name
    from auth.users u
    left join public.clair_usernames cu on cu.user_id = u.id
    where cu.user_id is null
    order by u.created_at, u.id
  loop
    base_name := trim(both '_' from account.raw_name);
    if length(base_name) < 3 then
      base_name := 'user_' || substr(replace(account.id::text, '-', ''), 1, 6);
    end if;
    base_name := left(base_name, 20);
    candidate := base_name;
    suffix := 1;
    while exists (select 1 from public.clair_usernames where username = candidate) loop
      candidate := left(base_name, 20 - length('_' || suffix::text)) || '_' || suffix::text;
      suffix := suffix + 1;
    end loop;
    insert into public.clair_usernames (username, user_id) values (candidate, account.id);
  end loop;
end $$;
