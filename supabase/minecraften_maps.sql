-- Minecraften - migrazione mappe e votazione.
-- Eseguire dopo supabase/minecraften.sql.

create table if not exists public.minecraften_map_votes (
  party_id uuid not null references public.minecraften_parties(id) on delete cascade,
  user_id uuid not null references public.minecraften_profiles(id) on delete cascade,
  map_id text not null check (map_id in ('vulcano','ghiacciaio','deserto','foresta')),
  voted_at timestamptz not null default now(),
  primary key (party_id, user_id)
);

alter table public.minecraften_map_votes enable row level security;
drop policy if exists minecraften_map_votes_read on public.minecraften_map_votes;
create policy minecraften_map_votes_read on public.minecraften_map_votes for select to authenticated using (public.minecraften_is_member(party_id));

create or replace function public.minecraften_vote_map(p_party uuid, p_map text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_result jsonb;
begin
  if auth.uid() is null then raise exception 'Devi accedere'; end if;
  if p_map not in ('vulcano','ghiacciaio','deserto','foresta') then raise exception 'Mappa non valida'; end if;
  if not exists (select 1 from public.minecraften_party_members where party_id = p_party and user_id = auth.uid()) then raise exception 'Non fai parte di questo party'; end if;
  if exists (select 1 from public.minecraften_parties where id = p_party and status <> 'waiting') then raise exception 'La votazione è terminata'; end if;
  insert into public.minecraften_map_votes (party_id, user_id, map_id) values (p_party, auth.uid(), p_map)
    on conflict (party_id, user_id) do update set map_id = excluded.map_id, voted_at = now();
  select coalesce(jsonb_object_agg(map_id, total), '{}'::jsonb) into v_result
    from (select map_id, count(*)::int as total from public.minecraften_map_votes where party_id = p_party group by map_id) s;
  return v_result;
end $$;

revoke all on function public.minecraften_vote_map(uuid,text) from public;
grant execute on function public.minecraften_vote_map(uuid,text) to authenticated;
grant select on public.minecraften_map_votes to authenticated;
