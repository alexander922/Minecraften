-- Minecraften - schema Supabase
-- Progetto "Game server 1" - organizzazione "T and A games".
-- Il progetto e' condiviso con altri giochi: tutto cio' che e' di Minecraften
-- ha prefisso `minecraften_` e una colonna `game` fissata a 'minecraften'.

-- ============ TABELLE ============
create table if not exists public.minecraften_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  game text not null default 'minecraften' check (game = 'minecraften'),
  username text not null check (username ~ '^[A-Za-z0-9_]{3,16}$'),
  games_played int not null default 0,
  wins int not null default 0,
  created_at timestamptz not null default now()
);
create unique index if not exists minecraften_profiles_username_key
  on public.minecraften_profiles (lower(username));

create table if not exists public.minecraften_parties (
  id uuid primary key default gen_random_uuid(),
  game text not null default 'minecraften' check (game = 'minecraften'),
  code text not null unique,
  host_id uuid not null references public.minecraften_profiles(id) on delete cascade,
  mode int not null default 4 check (mode between 1 and 4),
  max_players int not null default 4 check (max_players between 1 and 4),
  status text not null default 'waiting' check (status in ('waiting','playing','finished')),
  created_at timestamptz not null default now(),
  fill_bots_at timestamptz not null default (now() + interval '60 seconds'),
  started_at timestamptz
);

create table if not exists public.minecraften_party_members (
  party_id uuid not null references public.minecraften_parties(id) on delete cascade,
  user_id uuid not null references public.minecraften_profiles(id) on delete cascade,
  game text not null default 'minecraften' check (game = 'minecraften'),
  joined_at timestamptz not null default now(),
  primary key (party_id, user_id),
  unique (user_id)  -- un solo party alla volta
);
create index if not exists minecraften_party_members_party_idx
  on public.minecraften_party_members (party_id);

-- ============ MASSIMO 4 GIOCATORI PER PARTY ============
create or replace function public.minecraften_check_party_size()
returns trigger language plpgsql set search_path = public as $$
begin
  if (select count(*) from public.minecraften_party_members where party_id = new.party_id)
     >= (select max_players from public.minecraften_parties where id = new.party_id) then
    raise exception 'Party pieno (max 4 giocatori)';
  end if;
  return new;
end $$;
drop trigger if exists minecraften_party_size on public.minecraften_party_members;
create trigger minecraften_party_size before insert on public.minecraften_party_members
  for each row execute function public.minecraften_check_party_size();

-- ============ PROFILO CREATO ALLA REGISTRAZIONE ============
-- Solo se la registrazione arriva da Minecraften (metadata game = 'minecraften'),
-- cosi' gli utenti degli altri giochi del progetto non vengono toccati.
create or replace function public.minecraften_handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_name text; v_try int := 0;
begin
  if coalesce(new.raw_user_meta_data ->> 'game', '') = 'minecraften' then
    if coalesce(new.raw_user_meta_data ->> 'guest', '') = 'true' or new.is_anonymous then
      loop -- ospite: nome Guest_NNNN univoco
        v_name := 'Guest_' || (1000 + floor(random() * 9000))::int::text;
        exit when not exists (select 1 from public.minecraften_profiles where lower(username) = lower(v_name));
        v_try := v_try + 1;
        if v_try > 30 then v_name := 'Guest_' || substr(replace(new.id::text, '-', ''), 1, 8); exit; end if;
      end loop;
      insert into public.minecraften_profiles (id, username) values (new.id, v_name);
    else
      insert into public.minecraften_profiles (id, username)
      values (new.id, new.raw_user_meta_data ->> 'username');
    end if;
  end if;
  return new;
end $$;

-- elimina gli ospiti inattivi da 7 giorni (da lanciare a mano o con pg_cron)
create or replace function public.minecraften_purge_guests()
returns int language plpgsql security definer set search_path = public, auth as $$
declare n int;
begin
  with d as (
    delete from auth.users u
     where u.is_anonymous and coalesce(u.last_sign_in_at, u.created_at) < now() - interval '7 days'
       and exists (select 1 from public.minecraften_profiles p where p.id = u.id)
    returning 1)
  select count(*) into n from d;
  return n;
end $$;
revoke all on function public.minecraften_purge_guests() from public, anon, authenticated;
drop trigger if exists minecraften_on_auth_user_created on auth.users;
create trigger minecraften_on_auth_user_created after insert on auth.users
  for each row execute function public.minecraften_handle_new_user();

-- ============ SICUREZZA (RLS) ============
alter table public.minecraften_profiles enable row level security;
alter table public.minecraften_parties enable row level security;
alter table public.minecraften_party_members enable row level security;

create or replace function public.minecraften_is_member(p_party uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.minecraften_party_members
                 where party_id = p_party and user_id = auth.uid());
$$;

drop policy if exists minecraften_profiles_read on public.minecraften_profiles;
create policy minecraften_profiles_read on public.minecraften_profiles
  for select to authenticated using (true);

drop policy if exists minecraften_parties_read on public.minecraften_parties;
create policy minecraften_parties_read on public.minecraften_parties
  for select to authenticated using (public.minecraften_is_member(id));

drop policy if exists minecraften_members_read on public.minecraften_party_members;
create policy minecraften_members_read on public.minecraften_party_members
  for select to authenticated using (public.minecraften_is_member(party_id));
-- Nessuna policy di scrittura: i client scrivono solo tramite le funzioni qui sotto.

-- ============ FUNZIONI (RPC) ============
create or replace function public.minecraften_username_free(p_name text)
returns boolean language sql stable security definer set search_path = public as $$
  select not exists (select 1 from public.minecraften_profiles where lower(username) = lower(p_name));
$$;

create or replace function public.minecraften_leave_party()
returns void language plpgsql security definer set search_path = public as $$
declare v_party uuid; v_next uuid;
begin
  if auth.uid() is null then raise exception 'Devi accedere'; end if;
  select party_id into v_party from public.minecraften_party_members where user_id = auth.uid();
  if v_party is null then return; end if;
  delete from public.minecraften_party_members where user_id = auth.uid();
  select user_id into v_next from public.minecraften_party_members
    where party_id = v_party order by joined_at limit 1;
  if v_next is null then
    delete from public.minecraften_parties where id = v_party;
  else
    update public.minecraften_parties set host_id = v_next
      where id = v_party and host_id = auth.uid();
  end if;
end $$;

create or replace function public.minecraften_create_party(p_mode int default 4)
returns public.minecraften_parties language plpgsql security definer set search_path = public as $$
declare
  v_party public.minecraften_parties; v_code text; v_try int := 0;
  v_chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  if auth.uid() is null then raise exception 'Devi accedere'; end if;
  if not exists (select 1 from public.minecraften_profiles where id = auth.uid()) then
    raise exception 'Profilo Minecraften mancante: registrati da Minecraften';
  end if;
  perform public.minecraften_leave_party();
  -- pulizia dei party abbandonati da piu' di un giorno
  delete from public.minecraften_parties where created_at < now() - interval '1 day';
  loop
    v_code := '';
    for i in 1..5 loop
      v_code := v_code || substr(v_chars, 1 + floor(random() * length(v_chars))::int, 1);
    end loop;
    begin
      insert into public.minecraften_parties (code, host_id, mode)
      values (v_code, auth.uid(), greatest(1, least(4, coalesce(p_mode, 4))))
      returning * into v_party;
      exit;
    exception when unique_violation then
      v_try := v_try + 1;
      if v_try > 10 then raise; end if;
    end;
  end loop;
  insert into public.minecraften_party_members (party_id, user_id) values (v_party.id, auth.uid());
  return v_party;
end $$;

create or replace function public.minecraften_join_party(p_code text)
returns public.minecraften_parties language plpgsql security definer set search_path = public as $$
declare v_party public.minecraften_parties;
begin
  if auth.uid() is null then raise exception 'Devi accedere'; end if;
  if not exists (select 1 from public.minecraften_profiles where id = auth.uid()) then
    raise exception 'Profilo Minecraften mancante: registrati da Minecraften';
  end if;
  perform public.minecraften_leave_party();
  select * into v_party from public.minecraften_parties
    where code = upper(trim(p_code)) for update;
  if not found then raise exception 'Party non trovato'; end if;
  if v_party.status <> 'waiting' then raise exception 'La partita e'' gia'' iniziata'; end if;
  insert into public.minecraften_party_members (party_id, user_id) values (v_party.id, auth.uid());
  return v_party;
end $$;

create or replace function public.minecraften_start_party(p_party uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.minecraften_parties
     set status = 'playing', started_at = now()
   where id = p_party and host_id = auth.uid() and status = 'waiting';
  if not found then raise exception 'Solo il capo party puo'' avviare'; end if;
end $$;

create or replace function public.minecraften_record_result(p_won boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.minecraften_profiles
     set games_played = games_played + 1,
         wins = wins + case when p_won then 1 else 0 end
   where id = auth.uid();
end $$;

revoke all on function public.minecraften_username_free(text) from public;
revoke all on function public.minecraften_leave_party() from public;
revoke all on function public.minecraften_create_party(int) from public;
revoke all on function public.minecraften_join_party(text) from public;
revoke all on function public.minecraften_start_party(uuid) from public;
revoke all on function public.minecraften_record_result(boolean) from public;
revoke all on function public.minecraften_is_member(uuid) from public;
revoke all on function public.minecraften_check_party_size() from public;
revoke all on function public.minecraften_handle_new_user() from public;
grant execute on function public.minecraften_username_free(text) to anon, authenticated;
grant execute on function public.minecraften_leave_party() to authenticated;
grant execute on function public.minecraften_create_party(int) to authenticated;
grant execute on function public.minecraften_join_party(text) to authenticated;
grant execute on function public.minecraften_start_party(uuid) to authenticated;
grant execute on function public.minecraften_record_result(boolean) to authenticated;
grant execute on function public.minecraften_is_member(uuid) to authenticated;
-- Il ruolo anon (non registrato) puo' chiamare solo minecraften_username_free
revoke execute on function public.minecraften_create_party(int) from anon;
revoke execute on function public.minecraften_join_party(text) from anon;
revoke execute on function public.minecraften_leave_party() from anon;
revoke execute on function public.minecraften_start_party(uuid) from anon;
revoke execute on function public.minecraften_record_result(boolean) from anon;
revoke execute on function public.minecraften_is_member(uuid) from anon;
revoke execute on function public.minecraften_handle_new_user() from anon, authenticated;
revoke execute on function public.minecraften_check_party_size() from anon, authenticated;

-- ============ REALTIME ============
do $$ begin
  begin alter publication supabase_realtime add table public.minecraften_party_members;
  exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.minecraften_parties;
  exception when duplicate_object then null; end;
end $$;

-- Canale privato di partita: solo i membri del party possono leggere/scrivere
drop policy if exists minecraften_party_channel_read on realtime.messages;
create policy minecraften_party_channel_read on realtime.messages
  for select to authenticated using (
    realtime.topic() like 'minecraften:party:%'
    and exists (select 1 from public.minecraften_party_members m
                where m.user_id = auth.uid()
                  and realtime.topic() = 'minecraften:party:' || m.party_id::text));
drop policy if exists minecraften_party_channel_write on realtime.messages;
create policy minecraften_party_channel_write on realtime.messages
  for insert to authenticated with check (
    realtime.topic() like 'minecraften:party:%'
    and exists (select 1 from public.minecraften_party_members m
                where m.user_id = auth.uid()
                  and realtime.topic() = 'minecraften:party:' || m.party_id::text));


-- ============ PARTITA VELOCE (matchmaking pubblico) ============
alter table public.minecraften_parties add column if not exists is_public boolean not null default false;

create or replace function public.minecraften_quick_match(p_mode int default 4)
returns public.minecraften_parties language plpgsql security definer set search_path = public as $$
declare
  v_party public.minecraften_parties; v_code text; v_try int := 0; v_mode int;
  v_chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  if auth.uid() is null then raise exception 'Devi accedere'; end if;
  if not exists (select 1 from public.minecraften_profiles where id = auth.uid()) then
    raise exception 'Profilo Minecraften mancante: registrati da Minecraften';
  end if;
  v_mode := greatest(1, least(4, coalesce(p_mode, 4)));
  perform public.minecraften_leave_party();
  delete from public.minecraften_parties where created_at < now() - interval '1 day';
  select p.* into v_party from public.minecraften_parties p
   where p.is_public and p.status = 'waiting' and p.mode = v_mode
     and p.created_at > now() - interval '75 seconds'
     and (select count(*) from public.minecraften_party_members m where m.party_id = p.id) < p.max_players
   order by p.created_at
   limit 1 for update skip locked;
  if found then
    insert into public.minecraften_party_members (party_id, user_id) values (v_party.id, auth.uid());
    return v_party;
  end if;
  loop
    v_code := '';
    for i in 1..5 loop
      v_code := v_code || substr(v_chars, 1 + floor(random() * length(v_chars))::int, 1);
    end loop;
    begin
      insert into public.minecraften_parties (code, host_id, mode, is_public, fill_bots_at)
      values (v_code, auth.uid(), v_mode, true, now() + interval '25 seconds')
      returning * into v_party;
      exit;
    exception when unique_violation then
      v_try := v_try + 1;
      if v_try > 10 then raise; end if;
    end;
  end loop;
  insert into public.minecraften_party_members (party_id, user_id) values (v_party.id, auth.uid());
  return v_party;
end $$;

revoke execute on function public.minecraften_quick_match(int) from public, anon;
grant execute on function public.minecraften_quick_match(int) to authenticated;

-- ============ HARDENING (v12) ============
-- minecraften_skin_ok (definita nella migrazione statistiche/skin) con search_path fisso.
do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname = 'minecraften_skin_ok' loop
    execute format('alter function %s set search_path = public', f.sig);
  end loop;
end $$;
