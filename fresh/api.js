import {API_URL,PUBLISHABLE_KEY} from './config.js';
import {fixtureOnlyEvent} from './canonical-events.js';
const SESSION_KEY='tm_next_session';
let session=null;
try{session=JSON.parse(localStorage.getItem(SESSION_KEY)||'null')}catch{localStorage.removeItem(SESSION_KEY)}
const unauthorized=e=>[401,403].includes(e.status);
const headers=()=>({'apikey':PUBLISHABLE_KEY,...(session?.access_token?{'Authorization':'Bearer '+session.access_token}:{}),'Accept':'application/json'});
async function call(path,{method='GET',body,signal,extraHeaders={}}={}){
 const response=await fetch(API_URL+path,{method,headers:{...headers(),...extraHeaders,...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,signal,cache:'no-store'});
 const data=await response.json().catch(()=>null);
 if(!response.ok){const err=new Error(data?.message||data?.error_description||data?.error||'Richiesta non riuscita');err.status=response.status;throw err}
 return data;
}
async function refresh(){
 if(!session?.refresh_token)return false;
 try{const s=await call('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:session.refresh_token},extraHeaders:{}});
   session={...session,...s};localStorage.setItem(SESSION_KEY,JSON.stringify(session));return true;
 }catch{session=null;localStorage.removeItem(SESSION_KEY);return false}
}
let refreshPromise;
async function authorized(path,options){
 try{return await call(path,options)}
 catch(e){if(e.status!==401||!session?.refresh_token)throw e;
  refreshPromise??=refresh().finally(()=>refreshPromise=null);
  if(!await refreshPromise)throw e;
  return call(path,options)
 }
}
/** Store a club badge in team-assets. The existing staff-only storage policy checks the team folder. */
export async function uploadClubBadge(file,teamId,folder='club-logos'){
 if(!['club-logos','players'].includes(folder))throw Error('Cartella immagini non valida');
 if(!hasSession())throw Error('Accedi come membro autorizzato prima di caricare uno stemma');
 if(!['image/png','image/jpeg','image/webp'].includes(file?.type))throw Error('Formato non supportato. Usa PNG, JPG o WebP.');
 if(file.size>8*1024*1024)throw Error('Il file originale non può superare 8 MB.');
 if(!/^[0-9a-f-]{36}$/i.test(String(teamId||'')))throw Error('Identificativo squadra non valido');
 // team-assets allows image/png only. Normalise clipboard JPEG/WebP and bound dimensions.
 const bitmap=await createImageBitmap(file);
 const scale=Math.min(1,512/Math.max(bitmap.width,bitmap.height));
 const canvas=document.createElement('canvas');
 canvas.width=Math.max(1,Math.round(bitmap.width*scale));
 canvas.height=Math.max(1,Math.round(bitmap.height*scale));
 const ctx=canvas.getContext('2d');
 if(!ctx){bitmap.close?.();throw Error('Impossibile preparare lo stemma');}
 ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
 bitmap.close?.();
 const output=await new Promise((resolve,reject)=>
  canvas.toBlob(x=>x?resolve(x):reject(Error('Conversione immagine non riuscita')),'image/png'));
 if(output.size>3*1024*1024)throw Error('L’immagine PNG supera il limite previsto');
 const path=teamId+'/'+folder+'/'+crypto.randomUUID()+'.png';
 const endpoint='/storage/v1/object/team-assets/'+path;
 const send=()=>fetch(API_URL+endpoint,{method:'POST',headers:{...headers(),'Content-Type':'image/png','x-upsert':'false'},body:output});
 let response=await send();
 if(response.status===401&&await refresh())response=await send();
 if(!response.ok){
  const details=await response.json().catch(()=>null);
  throw Error(details?.message||details?.error||'Caricamento stemma non riuscito');
 }
 return API_URL+'/storage/v1/object/public/team-assets/'+path;
}
export const uploadPlayerPhoto=(file,teamId)=>uploadClubBadge(file,teamId,'players');
export const hasSession=()=>Boolean(session?.access_token);
export const userId=()=>{try{return JSON.parse(atob(session.access_token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).sub}catch{return null}};
export async function get(table,query='',signal){
 const u=new URL(API_URL+'/rest/v1/'+table);
 if(query)for(const [key,value] of new URLSearchParams(query))u.searchParams.set(key,value);
 return authorized(u.pathname+u.search,{signal});
}
async function publicGet(table,query='',signal){
 const u=new URL(API_URL+'/rest/v1/'+table);
 if(query)for(const [key,value] of new URLSearchParams(query))u.searchParams.set(key,value);
 const response=await fetch(u,{headers:{apikey:PUBLISHABLE_KEY,Accept:'application/json'},signal,cache:'no-store'});
 const data=await response.json().catch(()=>null);
 if(!response.ok){const err=new Error(data?.message||data?.error||'Richiesta pubblica non riuscita');err.status=response.status;throw err}
 return data;
}
export async function login(username,password){
 const answer=await call('/functions/v1/auth-login',{method:'POST',body:{username,password}});
 if(!answer?.ok||!answer.session)throw new Error(answer?.error||'Credenziali non valide');
 session=answer.session;localStorage.setItem(SESSION_KEY,JSON.stringify(session));
 return answer.profile||null;
}
export async function logout(){
 if(session?.access_token)await call('/auth/v1/logout',{method:'POST'}).catch(()=>{});
 session=null;localStorage.removeItem(SESSION_KEY);
}
export async function loadIdentity(){
 if(!hasSession())return {user:null,role:null,profile:null};
 const id=userId();if(!id)return {user:null,role:null,profile:null};
 const rows=await Promise.allSettled([get('app_user_roles','select=user_id,role,player_id&user_id=eq.'+id),get('profiles','select=id,display_name,username,is_active,must_change_password&id=eq.'+id).catch(()=>[])]);
 const role=rows[0].status==='fulfilled'?rows[0].value[0]||null:null;
 const profile=rows[1].status==='fulfilled'?rows[1].value[0]||null:null;
 if(profile?.is_active===false){await logout();return {user:null,role:null,profile:null,disabled:true}}
 return {user:id,role,profile};
}
export async function loadBase(){
 const query='select=id,name,short_name,logo_url,primary_color,secondary_color,accent_color,home_venue_name,logo_shape,logo_background_color,home_venue_address,home_venue_street,home_venue_city,home_venue_province,kits&limit=10';
 const [publicTeams,s,o,h,v]=await Promise.all([get('tm_public_teams',query),get('app_seasons','select=id,team_id,name,status,start_date,end_date&order=start_date.desc'),get('app_opponents','select=id,name,short_name,logo_url,primary_color,secondary_color,accent_color,logo_background_color,home_venue_name,home_venue_address,home_venue_street,home_venue_city,home_venue_province,kits'),get('app_club_season_history','select=id,team_id,opponent_id,season_start_year,tier_level,final_position,total_positions,points,max_points,matches_played,goals_for,goals_against,goal_difference&order=season_start_year.desc&limit=500'),publicGet('venues','select=id,team_id,name,address_line,city,province,country,is_opponent_venue,surface_type,width_profile,length_profile&order=name.asc&limit=500')]);
 const t=publicTeams.length?publicTeams:hasSession()?await get('teams',query):[];
 const current=s.find(x=>x.status==='active')||s[0],team=t.find(x=>x.id===current?.team_id)||t[0];
 if(!current||!team)throw Error('Squadra o stagione non configurata');
 return {team,seasons:s,opponents:o,clubHistory:h,venues:v};
}
export async function loadSeason(id,includePrivate=false,includeAdmin=false){
 const requests={
  competitions:['app_competitions','select=*&season_id=eq.'+id],
  competitionOpponents:['app_competition_opponents','select=competition_id,opponent_id&limit=1000'],
  phaseSources:['app_competition_phase_sources','select=phase_competition_id,source_competition_id,min_rank,max_rank&limit=1000'],
  phaseEntries:['app_competition_phase_entries','select=phase_competition_id,source_competition_id,team_id,opponent_id,source_rank&limit=1000'],
  fixtures:['app_competition_fixtures','select=*&season_id=eq.'+id+'&order=kickoff_at.asc&limit=1000'],
  standings:['app_competition_standings','select=*&season_id=eq.'+id],
  roster:['app_roster','select=*&season_id=eq.'+id],
  contracts:['app_roster_periods','select=id,season_id,player_id,start_date,end_date&season_id=eq.'+id+'&order=start_date.asc&limit=1000'],
  playerStats:['app_player_calculated_season','select=*&season_id=eq.'+id],
  habitual:['tm_player_habitual_shirts','select=player_id,shirt_number,occurrences,last_used&limit=1000'],
  rolePositions:['football_positions','select=id,code,label,category,sort_order,active&active=eq.true&order=sort_order.asc&limit=100'],
  roleAffinities:['app_player_role_affinities','select=player_id,position_id,affinity_pct,is_natural&limit=3000'],
  matches:['app_matches','select=*&season_id=eq.'+id],
  // Names used by tabellino/storico must also work for non-staff members and
  // during an auth refresh. Keep this query limited to columns readable safely.
  players:['players','select=id,first_name,last_name,photo_url,generic_role_manual,preferred_foot&limit=1000']
 };
 if(hasSession())requests.playerDetails=['players','select=id,team_id,height_cm,birth_date,nationality_code,created_at&limit=1000'];
 if(includePrivate)Object.assign(requests,{
  generalCompetitions:['competitions','select=id,name,season_id&limit=300'],
  competitionLinks:['tm_app_competition_links','select=app_competition_id,general_competition_id&limit=300'],
  generalSeasons:['seasons','select=id,team_id,name,start_date,end_date&order=start_date.desc'],
  injuries:['injuries','select=*&order=injury_date.desc&limit=500'],
  suspensions:['suspensions','select=*&order=issued_date.desc&limit=500'],
  priorSelections:['app_match_players','select=match_id,player_id,selection_status,started,minutes_played,tactical_slot,shirt_number,is_captain,unavailability_reason&limit=5000'],
  seasonRatings:['app_match_ratings','select=match_id,player_id,rating,created_at&limit=10000'],
  disciplinaryEvents:['app_match_events','select=match_id,fixture_id,event_type,team_side,player_id,payload&event_type=in.(yellow_card,red_card)&player_id=not.is.null&limit=5000']
 });
 if(includeAdmin)Object.assign(requests,{profiles:['profiles','select=id,username,display_name,is_active,must_change_password&limit=200'],passwordRequests:['tm_password_reset_requests','select=id,user_id,status,requested_at,reviewed_at&order=requested_at.desc&limit=200'],userRoles:['app_user_roles','select=user_id,role,player_id&limit=300']});
 const names=Object.keys(requests),arr=await Promise.allSettled(names.map(k=>get(...requests[k])));
 const output={errors:{}};
 names.forEach((n,i)=>{const x=arr[i];output[n]=x.status==='fulfilled'?x.value:[];if(x.status==='rejected')output.errors[n]=x.reason.message});
 try{
  const publicStats=await publicGet('app_player_calculated_season','select=season_id,player_id,first_name,last_name,position_group,appearances,starts,minutes,goals,assists,yellow_cards,red_cards,blue_cards,avg_rating,subentries,minutes_coverage,match_minutes,goals_for_on,goals_against_on,plus_minus_on,verified_impact_games,impact_coverage&season_id=eq.'+encodeURIComponent(id)+'&limit=1000');
  if(Array.isArray(publicStats)&&publicStats.length)output.playerStats=publicStats;
 }catch(error){}

 // Enrich player identities when private columns are available, but never let
 // a private-detail failure remove the names needed by match history/timeline.
 if(Array.isArray(output.playerDetails)){
  const details=new Map(output.playerDetails.map(p=>[p.id,p]));
  output.players=(output.players||[]).map(p=>({...p,...(details.get(p.id)||{})}));
  delete output.playerDetails;
  delete output.errors.playerDetails;
 }
 return output;
}
/** Source-separated calendar timeline. */
/** Read fixture-only events from the same physical events table as the Match Center. */
export async function loadFixtureEvents(fixtureId){
 if(!fixtureId)return [];
 const rows=await get('app_match_events',
  'select=id,fixture_id,match_id,event_type,minute,stoppage_minute,team_side,source,payload,source_raw,created_at,validation_status&fixture_id=eq.'+
  encodeURIComponent(fixtureId)+'&match_id=is.null&order=minute.asc.nullslast,created_at.asc&limit=250');
 return rows.map(fixtureOnlyEvent);
}

export async function loadMatchInfo(matchId){
 if(!matchId)return {players:[],events:[],ratings:[],ratingMeans:[],tacticalChanges:[],errors:{}};
 const params={events:['app_match_events','select=*&match_id=eq.'+matchId+'&order=minute.asc.nullslast,created_at.asc']};
 if(hasSession())Object.assign(params,{
  players:['app_match_players','select=*&match_id=eq.'+matchId],
  ratings:['app_match_ratings','select=*&match_id=eq.'+matchId],
  ratingMeans:['tm_player_recent_votes','select=player_id,avg_rating,votes,sv&match_id=eq.'+matchId],
  tacticalChanges:['app_match_tactical_changes','select=*&match_id=eq.'+matchId+'&order=minute.asc,created_at.asc']
 });
 const names=Object.keys(params),results=await Promise.allSettled(names.map(x=>get(...params[x])));
 const data={players:[],events:[],ratings:[],ratingMeans:[],tacticalChanges:[],errors:{}};
 names.forEach((k,i)=>{data[k]=results[i].status==='fulfilled'?results[i].value:[];if(results[i].status==='rejected')data.errors[k]=results[i].reason.message});
 if(!hasSession()){
  try{data.players=await publicRpc('tm_app_public_match_players',{p_match_id:matchId})||[]}
  catch(error){data.errors.players=error.message}
 }
 return data;
}

/** Match-specific staff-only overrides; Postgres RLS enforces access. */
export async function readPrematchAvailability(fixtureId){
 if(!hasSession())return {};
 const rows=await get('app_prematch_player_availability','select=player_id,fitness,arrival,max_minutes&fixture_id=eq.'+encodeURIComponent(fixtureId));
 return Object.fromEntries((rows||[]).map(x=>[String(x.player_id),{fitness:x.fitness,arrival:x.arrival,maxMinutes:x.max_minutes}]));
}
export async function savePrematchAvailability(fixtureId,playerId,settings){
 if(!hasSession())throw Error('Accesso richiesto');
 const path='/rest/v1/app_prematch_player_availability';
 const fitness=Number(settings?.fitness??100),arrival=settings?.arrival||'kickoff',maxMinutes=settings?.maxMinutes==null?null:Number(settings.maxMinutes);
 if(!Number.isInteger(fitness)||fitness<0||fitness>100||!['kickoff','halftime','late'].includes(arrival)||
   (maxMinutes!==null&&(!Number.isInteger(maxMinutes)||maxMinutes<1||maxMinutes>120)))throw Error('Disponibilità non valida');
 if(fitness===100&&arrival==='kickoff'&&maxMinutes===null){
  await authorized(path+'?fixture_id=eq.'+encodeURIComponent(fixtureId)+'&player_id=eq.'+encodeURIComponent(playerId),{method:'DELETE'});
  return;
 }
 const result=await authorized(path+'?on_conflict=fixture_id,player_id',{method:'POST',
  body:{fixture_id:fixtureId,player_id:playerId,fitness,arrival,max_minutes:maxMinutes},
  extraHeaders:{Prefer:'resolution=merge-duplicates,return=representation'}});
 if(!Array.isArray(result)||result.length!==1)throw Error('Salvataggio disponibilità non confermato');
 return result[0];
}

/** Scrittura transazionale del record ufficiale, con autorizzazione RLS server-side. */
export async function saveFixture(id,fields){
 const {home_score,away_score,status}=fields;
 if(!id||!['scheduled','live','finished'].includes(status))throw Error('Stato partita non valido');
 if(![home_score,away_score].every(x=>x===null||(Number.isInteger(x)&&x>=0&&x<=99)))throw Error('Punteggio non valido');
 if(status==='finished'&&(home_score===null||away_score===null))throw Error('Inserisci entrambi i punteggi');
 const result=await authorized('/rest/v1/app_competition_fixtures?id=eq.'+encodeURIComponent(id),{method:'PATCH',body:fields,extraHeaders:{Prefer:'return=representation'}});
 if(!Array.isArray(result)||result.length!==1)throw Error('Nessuna partita aggiornata. Controlla i permessi.');
 return result[0];
}

/** RPC server-side: autorizzazioni verificate da Supabase, non dal frontend. */
export async function publicRpc(functionName,args={}){
 if(!/^[a-z_][a-z0-9_]*$/.test(functionName))throw new Error('Funzione non valida');
 const result=await authorized('/rest/v1/rpc/'+functionName,{method:'POST',body:args});
 if(/^tm_app_(submit|match_action|confirm|reject|void|save)/.test(functionName))window.dispatchEvent(new CustomEvent('tm-calculated-source-changed'));
 if((functionName==='tm_app_review_event'&&args.p_decision==='approve')||(functionName==='tm_app_review_result'&&args.p_action==='confirm'))window.dispatchEvent(new Event('tm-ai-official-source-changed'));
 return result;
}
export async function rpc(functionName,args={}){
 if(!hasSession())throw new Error('Effettua l’accesso per modificare i dati');
 return publicRpc(functionName,args);
}
/** Mutazioni RLS su tabelle esplicitamente consentite alla console admin. */
const EDIT_TABLES=new Set(['teams','app_seasons','app_competitions','app_opponents','app_club_season_history','venues',
 'players','app_roster','app_competition_fixtures','app_matches','app_match_events','injuries','suspensions']);
export async function adminWrite(table,method,values,where={}){
 if(!EDIT_TABLES.has(table)||!['POST','PATCH'].includes(method))throw new Error('Operazione non prevista');
 if(!hasSession())throw new Error('Accesso richiesto');
 if(method==='PATCH'&&(!Object.keys(where).length||!where.id))throw new Error('ID mancante');
 const q=new URLSearchParams();
 for(const [k,v] of Object.entries(where))q.set(k,'eq.'+String(v));
 const path='/rest/v1/'+table+(q.size?'?'+q.toString():'');
 const result=await authorized(path,{method,body:values,extraHeaders:{Prefer:'return=representation'}});
 if(['app_match_events','app_match_players','app_matches','app_competition_fixtures'].includes(table))window.dispatchEvent(new CustomEvent('tm-calculated-source-changed'));
 return result;
}

/** Edge action: admin auth validated by the deployed server function. */
export async function runCsiCheck(fixture_id){
 if(!hasSession())throw new Error('Accesso richiesto');
 if(!/^[0-9a-f-]{36}$/i.test(String(fixture_id||'')))throw new Error('Partita non valida');
 const response=await authorized('/functions/v1/csi-match-parser',{method:'POST',body:{fixture_id}});
 if(!response?.ok)throw new Error(response?.error||'Controllo CSI non riuscito');
 return response;
}

export async function reviewPasswordRequest(request_id,decision){
 if(!hasSession())throw new Error('Accesso richiesto');
 if(!['resolve','reject'].includes(decision))throw new Error('Decisione non valida');
 const response=await authorized('/functions/v1/tm-password-admin',
  {method:'POST',body:{request_id,decision}});
 if(!response?.ok)throw new Error(response?.error||'Richiesta non gestita');
 return response;
}


/** Endpoints for password self-service; user enumeration is prevented server-side. */
export async function requestPassword(username){
 const normalized=String(username??'').trim().toLowerCase();
 if(!/^[a-z0-9._-]{3,32}$/.test(normalized))throw Error('Username non valido');
 return call('/functions/v1/tm-password-request',{method:'POST',body:{username:normalized}});
}
export async function changePassword(password){
 if(!hasSession())throw Error('Accesso richiesto');
 if(typeof password!=='string'||password.length<10||password.length>128)throw Error('Password: da 10 a 128 caratteri');
 const response=await authorized('/functions/v1/tm-password-change',{method:'POST',body:{password}});
 if(!response?.ok)throw Error(response?.error||'Password non modificata');
 return response;
}

/** Mark own notification read; recipient filter + RLS bind the mutation. */
export async function markNotificationRead(id,user){
 if(!hasSession())throw Error('Accesso richiesto');
 if(!/^[0-9a-f-]{36}$/i.test(String(id))||!/^[0-9a-f-]{36}$/i.test(String(user)))
  throw Error('Notifica o destinatario non valido');
 const rows=await authorized('/rest/v1/team_notifications?id=eq.'+encodeURIComponent(id)+
  '&recipient_profile_id=eq.'+encodeURIComponent(user),{
   method:'PATCH',body:{read_at:new Date().toISOString()},extraHeaders:{Prefer:'return=representation'}
 });
 if(!Array.isArray(rows)||rows.length!==1)throw Error('Notifica non aggiornata');
 return rows[0];
}

/** Authenticated AI analyst. Provider key stays in Supabase Edge Function secrets. */
export async function askPrematchAI(question,context){
 if(!hasSession())throw Error('Accedi per usare l’analista AI');
 return authorized('/functions/v1/tm-ai-analyst',{method:'POST',body:{question,context}});
}

/** Read cached report without an AI request, or regenerate after an official sports mutation. */
export async function prematchAIReport(fixtureId,mode='read',context=null,fingerprint=''){
 if(!hasSession())return null;
 return authorized('/functions/v1/tm-ai-analyst',{method:'POST',body:{fixtureId,mode,context,fingerprint}});
}

/** Mark a completed bulk callup import as the official list for AI cache revisions. */
export async function publishOfficialCallups(matchId){
 if(!hasSession())throw Error('Accesso richiesto');
 const id=userId();if(!id)throw Error('Sessione non valida');
 const rows=await authorized('/rest/v1/tm_ai_callup_publications?on_conflict=match_id',{
  method:'POST',body:{match_id:matchId,published_by:id,published_at:new Date().toISOString()},
  extraHeaders:{Prefer:'resolution=merge-duplicates,return=representation'}
 });
 if(!Array.isArray(rows)||rows.length!==1)throw Error('Pubblicazione convocazioni non confermata');
 return rows[0];
}

/** Coach AI report: server validates staff membership, candidates and history. */
export async function coachLineupAI(fixtureId,mode='read',payload=null,fingerprint=null,force=false){
 if(!hasSession())throw Error('Accesso staff richiesto');
 return authorized('/functions/v1/tm-coach-lineup',{method:'POST',body:{fixtureId,mode,payload,fingerprint,force}});
}

/** Read or generate a persisted post-match Gemini report. */
export async function postmatchAIReport(fixtureId,mode='read',force=false){
 if(!hasSession())throw Error('Accesso richiesto');
 return authorized('/functions/v1/tm-ai-postmatch',{method:'POST',body:{fixtureId,mode,force}});
}

/** Read a document transiently; no upload to Storage. */
export async function readCallupSheet(matchId,file){
 if(!hasSession())throw Error('Accesso richiesto');
 if(typeof file==='string'){const text=file.trim();if(!text||text.length>40000)throw Error('Incolla una distinta di massimo 40.000 caratteri');return authorized('/functions/v1/tm-callup-sheet',{method:'POST',body:{matchId,text}})}
 const mime=file?.type||(/\.pdf$/i.test(file?.name||'')?'application/pdf':/\.png$/i.test(file?.name||'')?'image/png':/\.webp$/i.test(file?.name||'')?'image/webp':/\.jpe?g$/i.test(file?.name||'')?'image/jpeg':'');
 if(!['application/pdf','image/jpeg','image/png','image/webp'].includes(mime))throw Error('Usa un PDF, JPG, PNG o WebP');
 if(!file.size||file.size>5*1024*1024)throw Error('Dimensione massima 5 MB');
 const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=()=>reject(Error('File non leggibile'));reader.readAsDataURL(file)});
 return authorized('/functions/v1/tm-callup-sheet',{method:'POST',body:{matchId,mime,data}});
}
