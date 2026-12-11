CREATE OR REPLACE FUNCTION public.tm_app_save_callups(p_match_id uuid, p_rows jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare m public.app_matches%rowtype; item jsonb; pid uuid; st text; why text; affected integer:=0;
begin
 if auth.uid() is null or not exists (select 1 from public.app_user_roles ur join public.profiles pr on pr.id=ur.user_id where ur.user_id=auth.uid() and pr.is_active is true and ur.role in ('admin','manager','coach','player')) then raise exception 'Accesso non autorizzato'; end if;
 select * into m from public.app_matches where id=p_match_id for update;
 if not found then raise exception 'Partita inesistente'; end if;
 if jsonb_typeof(p_rows)<>'array' or jsonb_array_length(p_rows)>100 then raise exception 'Convocazioni non valide'; end if;
 if (select count(*) from jsonb_array_elements(p_rows)) <>
    (select count(distinct x->>'player_id') from jsonb_array_elements(p_rows) x) then raise exception 'Giocatori duplicati'; end if;
 if exists(select 1 from jsonb_array_elements(p_rows) x where x ? 'shirt_number') then
 if m.status not in ('scheduled','finished') then raise exception 'Importazione non consentita durante la partita'; end if;
 if not exists(select 1 from public.app_seasons s join public.team_members t on t.team_id=s.team_id where s.id=m.season_id and t.profile_id=auth.uid() and t.is_active) and not exists(select 1 from public.platform_user_roles where profile_id=auth.uid() and active and role_code='platform_super_admin') then raise exception 'Accesso alla squadra non autorizzato'; end if;
 if exists(select 1 from jsonb_array_elements(p_rows) x join public.app_match_players mp on mp.match_id=p_match_id and mp.player_id=(x->>'player_id')::uuid where x ? 'shirt_number' and mp.shirt_number is not null and mp.shirt_number::text<>x->>'shirt_number' and (mp.started or mp.selection_status in ('starter','bench') or coalesce(mp.minutes_played,0)>0 or exists(select 1 from public.app_match_events ev where ev.match_id=p_match_id and (ev.player_id=mp.player_id or ev.secondary_player_id=mp.player_id)))) then raise exception 'Numero maglia diverso per giocatore già schierato o con eventi: rettificare la formazione prima di importare'; end if;
 if exists(select 1 from jsonb_array_elements(p_rows) x where x ? 'shirt_number' and (x->>'selection_status'<>'available' or coalesce(x->>'shirt_number','') !~ '^[1-9][0-9]?$')) then raise exception 'Numero maglia non valido'; end if;
 if exists(select 1 from jsonb_array_elements(p_rows) x where x ? 'shirt_number' group by x->>'shirt_number' having count(*)>1) then raise exception 'Numeri maglia duplicati'; end if;
 end if;
 for item in select value from jsonb_array_elements(p_rows) loop
  pid:=(item->>'player_id')::uuid;
  st:=item->>'selection_status';
  why:=nullif(item->>'unavailability_reason','');
  if st not in ('available','absent') then raise exception 'Stato convocazione non valido'; end if;
  if st='absent' then
   if why is null then why:='technical_choice'; end if;
   if why not in ('injury','suspension','personal','illness','technical_choice') then raise exception 'Motivo indisponibilità non valido'; end if;
  else why:=null; end if;
  if not exists(select 1 from public.app_roster ro join public.players p on p.id=ro.player_id join public.app_seasons s on s.id=ro.season_id where ro.player_id=pid and ro.season_id=m.season_id and (ro.active is distinct from false OR exists(select 1 from public.app_roster_periods rp where rp.season_id=m.season_id and rp.player_id=pid and (m.kickoff_at at time zone 'Europe/Rome')::date between rp.start_date and rp.end_date)) and p.team_id=s.team_id) then
   raise exception 'Giocatore non in rosa: %',pid;
  end if;
  if st='absent' and exists(select 1 from public.app_match_players mp where mp.match_id=p_match_id and mp.player_id=pid and (mp.started or mp.selection_status in ('starter','bench') or coalesce(mp.minutes_played,0)>0)) then
   raise exception 'Giocatore già schierato: %',pid;
  end if;
  if st='absent' and exists(select 1 from public.app_match_events ev where ev.match_id=p_match_id and (ev.player_id=pid or ev.secondary_player_id=pid)) then
   raise exception 'Giocatore con eventi registrati: %',pid;
  end if;
  insert into public.app_match_players(match_id,player_id,selection_status,started,unavailability_reason)
  values(p_match_id,pid,st,false,why)
  on conflict(match_id,player_id) do update
   set selection_status=case when public.app_match_players.selection_status in ('starter','bench') or public.app_match_players.started or coalesce(public.app_match_players.minutes_played,0)>0 then public.app_match_players.selection_status else excluded.selection_status end,
       unavailability_reason=case when public.app_match_players.selection_status in ('starter','bench') or public.app_match_players.started or coalesce(public.app_match_players.minutes_played,0)>0 then public.app_match_players.unavailability_reason else excluded.unavailability_reason end;
  if item ? 'shirt_number' then
   update public.app_match_players set shirt_number=(item->>'shirt_number')::integer where match_id=p_match_id and player_id=pid;
  end if;
  affected:=affected+1;
 end loop;
 return affected;
end $function$
