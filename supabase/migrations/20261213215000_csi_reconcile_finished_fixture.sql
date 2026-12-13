CREATE OR REPLACE FUNCTION private.tm_csi_finalize_fixture_after_review()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
 v_fixture uuid; v_snapshot public.app_match_source_snapshots%rowtype;
 v_match public.app_matches%rowtype;
 v_final text; v_score text[]; v_home integer; v_away integer;
 v_goals_home integer; v_goals_away integer;
begin
 if new.review_decision is null or new.review_decision is not distinct from old.review_decision then return new; end if;
 select s.fixture_id into v_fixture from public.app_match_source_snapshots s
 where s.id=new.snapshot_id and s.source='csi';
 if v_fixture is null then return new; end if;
 if not exists(select 1 from public.app_competition_fixtures f
 where f.id=v_fixture and (f.status='scheduled' and f.home_score is null and f.away_score is null or f.status='finished' and not coalesce(f.manual_result_override,false) and not exists(select 1 from public.app_matches m where m.fixture_id=f.id))
 and not coalesce(f.is_test,false)) then return new; end if;
 select * into v_match from public.app_matches where fixture_id=v_fixture limit 1;
 if v_match.id is not null and v_match.status<>'scheduled' then return new; end if;
 select * into v_snapshot from public.app_match_source_snapshots s
 where s.fixture_id=v_fixture and s.source='csi'
 order by s.fetched_at desc,s.id desc limit 1;
 if v_snapshot.id is distinct from new.snapshot_id then return new; end if;
 if exists(select 1 from public.app_match_source_events se
 where se.snapshot_id=v_snapshot.id and se.review_decision is null) then return new; end if;
 if exists(select 1 from public.app_match_events e where e.fixture_id=v_fixture
 and e.validation_status in ('proposed','disputed','community_confirmed')) then return new; end if;
 select e.payload->>'label' into v_final from public.app_match_events e
 where e.fixture_id=v_fixture and e.event_type='period_end'
 and e.validation_status='official' and e.payload->>'period'='second_half'
 order by e.created_at desc limit 1;
 if v_final is null then
  select p->>'label' into v_final
  from jsonb_array_elements(case when jsonb_typeof(v_snapshot.raw_payload->'periods')='array'
    then v_snapshot.raw_payload->'periods' else '[]'::jsonb end) p
  where p->>'period'='2' order by p->>'label' desc limit 1;
 end if;
 v_score:=regexp_match(coalesce(v_final,''),'^Fine[[:space:]]+([0-9]+)[[:space:]]*-[[:space:]]*([0-9]+)[[:space:]]*$','i');
 if v_score is null then return new; end if;
 v_home:=v_score[1]::integer; v_away:=v_score[2]::integer;
 if (v_snapshot.raw_payload->'home'->>'score')::integer is distinct from v_home or
    (v_snapshot.raw_payload->'away'->>'score')::integer is distinct from v_away
 then return new; end if;
 select count(*) filter(where
 (e.event_type='own_goal' and ((v_match.id is null and e.team_side='away')
  or (v_match.home_away='home' and e.team_side='opponent')
  or (v_match.home_away='away' and e.team_side='team')))
 or (e.event_type<>'own_goal' and ((v_match.id is null and e.team_side='home')
  or (v_match.home_away='home' and e.team_side='team')
  or (v_match.home_away='away' and e.team_side='opponent')))),
 count(*) filter(where
 (e.event_type='own_goal' and ((v_match.id is null and e.team_side='home')
  or (v_match.home_away='home' and e.team_side='team')
  or (v_match.home_away='away' and e.team_side='opponent')))
 or (e.event_type<>'own_goal' and ((v_match.id is null and e.team_side='away')
  or (v_match.home_away='home' and e.team_side='opponent')
  or (v_match.home_away='away' and e.team_side='team'))))
 into v_goals_home,v_goals_away from public.app_match_events e
 where e.fixture_id=v_fixture and e.validation_status='official'
 and e.event_type in ('goal','own_goal','penalty_scored');
 if v_goals_home<>v_home or v_goals_away<>v_away then return new; end if;
 update public.app_competition_fixtures set home_score=v_home,away_score=v_away,status='finished'
 where id=v_fixture and (status='scheduled' and home_score is null and away_score is null or status='finished' and not coalesce(manual_result_override,false) and v_match.id is null);
 if v_match.id is not null then
  update public.app_matches set status='finished' where id=v_match.id and status='scheduled';
 end if;
 return new;
end
$function$
;

update public.app_competition_fixtures f set home_score=1,away_score=1 where f.id='b629e4a3-17e0-4cf6-9769-991815a8a60d' and f.status='finished' and f.home_score=0 and f.away_score=0 and not coalesce(f.manual_result_override,false) and not exists(select 1 from public.app_matches m where m.fixture_id=f.id) and exists(select 1 from public.app_match_source_snapshots s where s.id='27718257-8b90-42c3-9078-9168d6694f0e' and s.fixture_id=f.id and s.home_score=1 and s.away_score=1) and not exists(select 1 from public.app_match_source_events e where e.snapshot_id='27718257-8b90-42c3-9078-9168d6694f0e' and e.review_decision is distinct from 'use_csi') and (select count(*) from public.app_match_events e where e.fixture_id=f.id and e.event_type='goal' and e.team_side='home' and e.validation_status='official')=1 and (select count(*) from public.app_match_events e where e.fixture_id=f.id and e.event_type='goal' and e.team_side='away' and e.validation_status='official')=1;
