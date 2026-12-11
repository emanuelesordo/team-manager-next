import {nextStatSlide,nearestStatSlide,statSlideOffset} from './stats-carousel.js?v=20261029carouselfix1';
import {loadBase,loadSeason,loadIdentity,loadMatchInfo,login,logout,hasSession,get,adminWrite,rpc,publicRpc,uploadPlayerPhoto,readPrematchAvailability as fetchPrematchAvailability,savePrematchAvailability,prematchAIReport,coachLineupAI} from './api.js?prematch=20261106coach1';
import {matchRoute,parseMatchRoute} from './match-route.js';
import {normalized,involvesTeam,isFinished,isLive,hasScore,scoreOf,summary,rankRows,fixtureToMatch,roleName,matchMinutes} from './domain.js?clubs=20261005testisolated';
import {CAROUSEL_INTERVAL,LOCALE,TIME_ZONE} from './config.js?home=20261004';
import {monthIndex,renderMonthCalendar,opponentAdjustedResults,renderPointsTrend} from './home-dashboard.js';
import {clubPage,personalPanel} from './ui-extensions.js?clubs=20261003id';
import {votesPanel,saveVote,deleteVote} from './votes.js?ratings=20261006picker4';
import {matchMvpAwards,describePlayerSeason} from './player-mvp.js';
import {adminPage,staffMatchPanel,isStaff,staffClick,staffSelect,staffSubmit,staffLogoEvent,startStaffClock,openNewPlayer,persistCallupChange,persistLineupSnapshot,matchLineup,staffMatchSection,loadCsiReview,mayEditCallups,handleRosterSpreadsheetFile,mountRosterRoleMatrix} from './staff-ui.js?v=20261211sheet4';
import {overviewLineup} from './match-overview.js?lineup=20261005eventicons-v4';
import {collectionForClub,shirtSvg} from './kit-editor.js';
import {installCalendarImport} from './calendar-import.js';
import {installLineupPitch,paintLineupPitch,paintCallups} from './lineup-pitch.js?lineup=numeric-order';
import {projectionContainer,updateProjection} from './projection-ui.js?history=20261012prematch1';
import {profilePanel,installAccountUI,maybeRequirePasswordChange} from './account-ui.js';
import {eventDetailStatisticsPanel,eventAnalyticsPlaceholder,renderEventAnalytics,fixtureEventsPanel} from './analytics-ui.js?stats=20261029carouselrates4';
import {reconcilePlayerSeasonFacts} from './player-season-facts.js';
import {cumulativeEventMinute,displayEventMinute,cumulativeMinuteFromPeriod,periodRelativeMinute,timelinePeriodFromMinute} from './match-minutes.js?live=20261026periodend1';
import {loadFixtureEvents} from './api.js?callups=20261004v2';
import {eventAdvancedMarkup,eventBaseMotivationMarkup,readEventAdvanced,mergeEventAdvanced} from './event-details.js';

import {matchScorerRows,renderMatchScorers} from './match-scorers.js?live=20261012genericgoal1';
import {matchPlayerLabel} from './match-player-label.js';
import {fixtureVenueDetails} from './venue-format.js?revision=20261003stadium';
import {ratingTimeline} from './rating-timeline.js';
import {playerTrendPanel,hydratePlayerTrend} from './player-trend.js';
import {renderPlayerIntelligence,initPlayerIntelligence} from './player-intelligence.js?v=20261029editorial2';
import {playerNavigation} from './player-navigation.js?v=20261016playernav1';
import {installRoleAffinityEditor} from './player-role-heatmap.js?v=20261016roles1';
import {hydratePlayerOverviewRatings} from './player-infographic-overview.js?v=20261029editorial2';
import {tacticalHistory} from './tactics.js';
import {installNotifications,syncNotificationBell,resetNotifications} from './notifications.js';
import {installCallupMessageImport} from './callup-import-ui.js?v=20261211sheet4';
import {weightedTeamRating} from './team-rating.js?facts=20261014peruzzo1';
import {predictMatch,predictionSignature} from './pre-match-prediction.js?v=20261014peruzzo1';
import {preMatchPredictionContainer,renderPreMatchPrediction} from './pre-match-prediction-ui.js?v=20261013intelligence1';
import {renderSimulatedTimeline} from './pre-match-simulation.js?v=20261019tacticalfit1';
import {saveTimelinePoster} from './pre-match-poster.js?v=20261019minutes2';
import {buildHypotheticalLineup,renderLineupComparison} from './pre-match-lineup.js?v=20261019story1';
import {mountCoachAI} from './coach-ai-lineup.js?v=20261203fallback1';
import {postmatchAIContainer,installPostmatchAI} from './postmatch-ai.js?v=20261108';

const $=s=>document.querySelector(s);
const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeUrl=u=>{try{const x=new URL(String(u));return ['https:','http:'].includes(x.protocol)?E(x.href):''}catch{return ''}};
const date=v=>v?new Intl.DateTimeFormat(LOCALE,{day:'2-digit',month:'short',timeZone:TIME_ZONE}).format(new Date(v)):'—';
const shortDate=v=>v?new Intl.DateTimeFormat(LOCALE,{day:'2-digit',month:'2-digit',year:'2-digit',timeZone:TIME_ZONE}).format(new Date(v)):'—';
const weekday=v=>v?new Intl.DateTimeFormat(LOCALE,{weekday:'long',day:'numeric',month:'long',timeZone:TIME_ZONE}).format(new Date(v)):'Data da definire';
const time=v=>v?new Intl.DateTimeFormat(LOCALE,{hour:'2-digit',minute:'2-digit',timeZone:TIME_ZONE}).format(new Date(v)):'—';
const ico=(n,size=20)=>{const paths={
 home:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',
 trophy:'<path d="M8 3h8v7a4 4 0 0 1-8 0zM8 5H4v3a4 4 0 0 0 4 4m8-7h4v3a4 4 0 0 1-4 4M12 14v5m-4 2h8"/>',
 users:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2zM17 5a3 3 0 0 1 0 6m1 4a5 5 0 0 1 3 5"/>',
 chart:'<path d="M4 20V10m5 10V5m5 15v-8m5 8V8M2 21h20"/>',
 chevron:'<path d="m9 18 6-6-6-6"/>',back:'<path d="m15 18-6-6 6-6"/>',
 search:'<circle cx="11" cy="11" r="7"/><path d="m16 16 5 5"/>',
 settings:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2"/>',
 user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
 moon:'<path d="M20 14a8 8 0 0 1-10-10A8 8 0 1 0 20 14z"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19"/>',
 menu:'<path d="M4 7h16M4 12h16M4 17h16"/>',close:'<path d="M5 5l14 14M19 5 5 19"/>',
 arrow:'<path d="M4 12h16m-7-7 7 7-7 7"/>',pin:'<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0z"/><circle cx="12" cy="10" r="2"/>',
 refresh:'<path d="M20 7V3l-3 3a8 8 0 1 0 3 9M20 3v5h-5"/>',
 bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21a2 2 0 0 0 4 0"/>',
 camera:'<rect x="3" y="6" width="18" height="14" rx="2"/><circle cx="12" cy="13" r="3.5"/><path d="M8 6l1.5-2h5L16 6"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 spark:'<path d="m2 16 6-6 4 3 9-9m-6 0h6v6"/>'
 };return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[n]||paths.home}</svg>`};
const nav=[['home','home','Home'],['competitions','trophy','Tornei'],['calendar','calendar','Calendario'],['roster','users','Rosa'],['stats','chart','Numeri']];
const state={page:'home',base:null,data:null,season:null,comp:null,match:null,matchOrigin:null,matchTab:'overview',scoreEditing:false,matchData:null,timelineEditor:null,player:null,slide:0,homeMonth:null,filter:'all',mineOnly:false,standingsView:'official',role:'all',q:'',rosterSort:'name',rosterDesc:false,theme:localStorage.getItem('tm_next_theme')==='ice'?'ice':'night',fixtureEvents:[],overlay:null,identity:{user:null,role:null,profile:null},loading:true,loadId:0};
let carouselTimer=null,refreshTimer=null,toastTimer=null,livePollTimer=null,pollBusy=false;
let verifiedEventCache=null,analyticsBusy=false;
let calculatedRefreshHandle=null,calculatedRefreshBusy=false;
window.addEventListener('tm-calculated-source-changed',()=>{
 clearTimeout(calculatedRefreshHandle);
 calculatedRefreshHandle=setTimeout(async()=>{
  if(!state.season||!state.data||calculatedRefreshBusy)return;
  calculatedRefreshBusy=true;
  try{
   const id=encodeURIComponent(state.season);
   const [stats,details]=await Promise.all([
    get('app_player_calculated_season','select=*&season_id=eq.'+id+'&limit=1000'),
    get('app_match_player_calculated','select=match_id,player_id,appeared,started,subentered,minutes,goals_for_on,goals_against_on,plus_minus,score_coverage&season_id=eq.'+id+'&limit=5000')
   ]);
   state.data.playerStats=stats;
   state.data.calculatedPlayers=details;
   const [comparisons,goalImpacts,ratings,comebacks]=await Promise.all([
    get('app_player_numeri','select=*&season_id=eq.'+id+'&limit=1000'),
    get('app_player_goal_impact','select=*&season_id=eq.'+id+'&limit=1000'),
    get('app_player_rating_insights','select=*&season_id=eq.'+id+'&limit=1000'),
    get('app_player_comeback_leads','select=*&season_id=eq.'+id+'&limit=1000')
   ]);
   if(state.season!==decodeURIComponent(id))return;
   state.data.playerComparisons=comparisons;
   const comebackMap=new Map(comebacks.map(r=>[String(r.player_id),r.comeback_go_ahead_goals]));
   state.data.goalImpacts=goalImpacts.map(r=>({...r,comeback_go_ahead_goals:comebackMap.get(String(r.player_id))??0}));
   state.data.ratingInsights=ratings;
   state.data.matchFlows=await get('app_match_flow_numbers','select=*&season_id=eq.'+id+'&limit=1000').catch(()=>state.data.matchFlows||[]);
   state.data.flowPhases=await get('app_match_flow_phases','select=*&season_id=eq.'+id+'&limit=1000').catch(()=>state.data.flowPhases||[]);
   state.data.flowEventContexts=await get('app_match_flow_event_context','select=*&season_id=eq.'+id+'&limit=3000').catch(()=>state.data.flowEventContexts||[]);
   state.data.opponentFlows=await get('app_fixture_tournament_flow','select=*&season_id=eq.'+id+'&limit=2000').catch(()=>state.data.opponentFlows||[]);
   state.data.teamComparisons=await get('app_tournament_team_flow','select=*&season_id=eq.'+id+'&limit=1000').catch(()=>state.data.teamComparisons||[]);
   if(state.page==='player'||state.page==='roster'||state.page==='stats')render();
  }catch(error){console.warn('Aggiornamento statistiche in attesa:',error.message)}
  finally{calculatedRefreshBusy=false}
 },350);
});
let predictionEventCache=null,predictionBusy=false,pastPredictionBusy=false,projectionBusy=false;
window.addEventListener('tm-ai-official-source-changed',()=>{predictionEventCache=null});
async function pollLive(){
 if(pollBusy||document.hidden||state.loading||!state.season||state.overlay||state.page==='admin'||state.page==='match'&&state.matchTab==='staff')return;
 pollBusy=true;const currentSeason=state.season;
 try{
  const updated=await get('app_competition_fixtures','select=*&season_id=eq.'+encodeURIComponent(currentSeason)+'&order=kickoff_at.asc&limit=1000');
  if(currentSeason!==state.season)return;
  const old=state.data?.fixtures||[];
  let changed=updated.length!==old.length||updated.some((f,i)=>f.id!==old[i]?.id||f.status!==old[i]?.status||f.home_score!==old[i]?.home_score||f.away_score!==old[i]?.away_score);
  if(changed)state.data.fixtures=updated;

  if(state.page==='match'&&state.match){
   const operational=resolveMatch().operational;
   if(operational?.id){
    const matchRows=await get('app_matches','select=*&id=eq.'+encodeURIComponent(operational.id));
    if(matchRows.length){
     const freshMatch=matchRows[0],index=(state.data?.matches||[]).findIndex(x=>x.id===freshMatch.id);
     const prior=index>=0?state.data.matches[index]:null;
     const matchChanged=!prior||JSON.stringify(freshMatch)!==JSON.stringify(prior);
     if(index>=0)state.data.matches[index]=freshMatch;else state.data.matches.push(freshMatch);
     changed=changed||matchChanged;
    }
    const changes=await loadMatchInfo(operational.id);
    const present=state.matchData||{};
    const infoChanged=JSON.stringify(changes)!==JSON.stringify(present);
    if(infoChanged){state.matchData=changes;changed=true}
   }
  }
  if(changed&&!document.querySelector('.live-event-sheet'))render();
 }catch(err){console.warn('Consultazione LIVE temporaneamente non sincronizzata:',err.message)}
 finally{pollBusy=false}
}
function manageLivePolling(){
 clearInterval(livePollTimer);livePollTimer=null;
 if(state.loading||!state.data||!state.season)return;
 if(state.page!=='match'&&!fixtures().some(f=>isLive(f)))return;
 livePollTimer=setInterval(pollLive,30000);
}
function comps(){return [...(state.data?.competitions||[])].filter(c=>c?.phase_rules?.system_private_test!==true).sort((a,b)=>
 Number(a.tier_level??999)-Number(b.tier_level??999)||
 Number(Boolean(a.parent_competition_id))-Number(Boolean(b.parent_competition_id))||
 String(a.name).localeCompare(String(b.name),'it'))}
function competitionLabel(c){return (c.tier_level!=null?c.tier_level+' · ':'')+
 (c.parent_competition_id?'↳ ':'')+c.name+(c.group_code?' · Girone '+c.group_code:'')}
function fixtures(){return(state.data?.fixtures||[])}
function realFixtures(){return fixtures().filter(f=>!f.is_test)}
function team(){return state.base?.team||{name:'Team Manager'}}
function fixtureHomeClub(f){return f?.home_team_id===team()?.id?team():(state.base?.opponents||[]).find(o=>o.id===f?.home_opponent_id)||null}
function ownFixtures(){return fixtures().filter(f=>involvesTeam(f,team())).sort((a,b)=>new Date(a.kickoff_at)-new Date(b.kickoff_at))}
function liveFixture(){return ownFixtures().find(f=>!f.is_test&&isLive(f))||null}
function next(){const n=Date.now();return ownFixtures().filter(f=>!f.is_test).filter(f=>isLive(f)||(!isFinished(f)&&new Date(f.kickoff_at).getTime()>=n-3600000)).sort((a,b)=>Number(isLive(b))-Number(isLive(a))||new Date(a.kickoff_at)-new Date(b.kickoff_at))[0]||null}
function previous(){return [...ownFixtures()].filter(f=>!f.is_test&&isFinished(f)).sort((a,b)=>new Date(b.kickoff_at)-new Date(a.kickoff_at))[0]||null}
function competition(id){return (state.data?.competitions||[]).find(c=>c.id===id)}
function currentComp(){return competition(state.comp)||comps()[0]}
function currentClubName(fallback,ref=null){
 const own=team();
 if(ref?.team_id!=null&&String(ref.team_id)===String(own?.id))return own.name||fallback;
 if(ref?.opponent_id!=null){
  const opponent=(state.base?.opponents||[]).find(o=>String(o.id)===String(ref.opponent_id));
  return opponent?.name||fallback;
 }
 return fallback;
}
function club(n,sz='md',ref=null){const o=ref?.team_id? (ref.team_id===team()?.id?team():null):ref?.opponent_id?(state.base?.opponents||[]).find(o=>o.id===ref.opponent_id):null;const img=safeUrl(o?.logo_url);const bg=/^#[0-9a-f]{6}$/i.test(o?.logo_background_color||'')?o.logo_background_color:'';return `<span class="crest ${sz}"${bg?` style="background-color:${E(bg)}"`:''}>${img?`<img alt="" src="${img}" loading="lazy" decoding="async">`:`<span>${E(String(n||'?').slice(0,2)).toUpperCase()}</span>`}</span>`}
function status(f){return isLive(f)?'<span class="status live"><i></i>LIVE</span>':isFinished(f)?'<span class="status end">Terminata</span>':'<span class="status upcoming">In programma</span>'}
function score(f){return hasScore(f)?`${E(f.home_score)} <span>–</span> ${E(f.away_score)}`:'<span class="vs">VS</span>'}
function heading(){return ''}
function topbarPage(){
 const pages={home:['HOME',team()?.name||'Home'],competitions:['TORNEI','Competizioni'],
 calendar:['CALENDARIO','Calendario'],roster:['ROSA','La rosa'],stats:['NUMERI','Statistiche'],
 match:['PARTITA','Match Center'],player:['GIOCATORE',matchPlayerLabel((state.data?.players||[]).find(x=>x.id===state.player))],
 club:['IL CLUB','Squadra e avversarie'],admin:['GESTIONALE','Amministrazione'],account:['ACCOUNT','Area personale']};
 return pages[state.page]||['TEAM MANAGER','Home'];
}
function matchOriginForOpen(element,fixture){
 if(state.page==='competitions')return {kind:'competition',page:'competitions',competitionId:fixture?.competition_id||state.comp||null};
 if(state.page==='calendar')return {kind:'team',page:'calendar',calendarCompetitionId:state.comp||null};
 if(state.page==='home'){
  const homeSection=element?.closest?.('.hero-panel,[data-home-hero]')?'carousel':
   element?.closest?.('.home-right-calendar,[data-home-calendar]')?'calendar':'carousel';
  return {kind:'team',page:'home',homeSection};
 }
 if(fixture&&involvesTeam(fixture,team()))return {kind:'team',page:state.page==='match'?'calendar':state.page};
 return {kind:'competition',page:'competitions',competitionId:fixture?.competition_id||null};
}
function matchNavigationFixtures(){
 const current=fixtures().find(f=>String(f.id)===String(state.match));
 const origin=state.matchOrigin;
 let rows;
 if(origin?.kind==='competition'){
  const compId=origin.competitionId||current?.competition_id;
  rows=realFixtures().filter(f=>String(f.competition_id)===String(compId));
 }else if(origin?.kind==='team'){
  rows=ownFixtures().filter(f=>!f.is_test);
 }else if(current&&involvesTeam(current,team())){
  rows=ownFixtures().filter(f=>!f.is_test);
 }else{
  rows=realFixtures().filter(f=>String(f.competition_id)===String(current?.competition_id));
 }
 return rows.sort((a,b)=>new Date(a.kickoff_at)-new Date(b.kickoff_at)||String(a.id).localeCompare(String(b.id)));
}
function matchNavigationState(){
 const rows=matchNavigationFixtures(),index=rows.findIndex(f=>String(f.id)===String(state.match));
 return {previous:index>0?rows[index-1]:null,next:index>=0&&index<rows.length-1?rows[index+1]:null};
}
function matchTopbarNavigation(){
 const nav=matchNavigationState();
 return '<div class="topbar-page match-topbar-page">'+
  '<button type="button" class="match-topbar-back" data-match-back>'+ico('back',18)+'<span>Torna indietro</span></button>'+
  '<div class="match-topbar-arrows" role="group" aria-label="Scorri le partite">'+
   '<button type="button" class="match-topbar-step" data-match-nav="-1" aria-label="Partita precedente" '+(nav.previous?'':'disabled')+'>'+ico('back',18)+'</button>'+
   '<button type="button" class="match-topbar-step" data-match-nav="1" aria-label="Partita successiva" '+(nav.next?'':'disabled')+'>'+ico('chevron',18)+'</button>'+
  '</div></div>';
}
function playerTopbarNavigation(){
 const nav=playerNavigation(state.data?.players||[],state.data?.roster||[],state.player);
 return '<div class="topbar-page match-topbar-page player-topbar-page">'+
  '<button type="button" class="match-topbar-back" data-player-back aria-label="Torna alla rosa">'+ico('back',18)+'<span>Torna alla rosa</span></button>'+
  '<div class="match-topbar-arrows" role="group" aria-label="Scorri i giocatori">'+
   '<button type="button" class="match-topbar-step" data-player-nav="-1" aria-label="Giocatore precedente" '+(nav.previous?'':'disabled')+'>'+ico('back',18)+'</button>'+
   '<button type="button" class="match-topbar-step" data-player-nav="1" aria-label="Giocatore successivo" '+(nav.next?'':'disabled')+'>'+ico('chevron',18)+'</button>'+
  '</div></div>';
}
function header(){
 const pageBlock=state.page==='match'?matchTopbarNavigation():state.page==='player'&&state.player?playerTopbarNavigation():
  '<div class="topbar-page"><span class="topbar-kicker">'+E(topbarPage()[0])+'</span><h1>'+E(topbarPage()[1])+'</h1></div>';
 return `<header class="topbar"><div class="mobile-symbol">${club(team().name,'tiny',{team_id:team().id})}</div>${pageBlock}<div class="top-actions"><span class="connection-pill"><i></i> Dati sincronizzati</span><button type="button" class="icon-btn theme-btn" data-action="theme" aria-label="Cambia aspetto">${ico(state.theme==='night'?'sun':'moon')}</button><button type="button" class="icon-btn" data-action="reload" aria-label="Aggiorna dati">${ico('refresh')}</button>${hasSession()?`<button type="button" class="icon-btn bell-btn" data-notifications-open aria-label="Notifiche">${ico("bell")}<span class="notification-count" hidden data-notification-badge></span></button>`:""}<button type="button" class="icon-btn user-btn" data-action="account" aria-label="Area personale">${ico('user')}</button><button type="button" class="icon-btn mobile-more" data-action="menu" aria-label="Apri menu">${ico('menu')}</button></div></header>`
}
function currentMatchIsLive(){
 if(state.page!=='match'||!state.match)return false;
 const {fixture,operational}=resolveMatch();
 const live=liveFixture();
 return Boolean(
  fixture&&(
   isLive(fixture)||
   operational?.status==='live'||
   (live&&String(live.id)===String(fixture.id))
  )
 );
}
function liveScoreHeader(){
 const f=liveFixture();if(!f||currentMatchIsLive())return '';
 return `<button type="button" class="global-live-score" data-match="${E(f.id)}" aria-label="Apri partita live: ${E(f.home_team)} ${E(f.home_score??0)} a ${E(f.away_score??0)} ${E(f.away_team)}">
  <span class="global-live-label"><i></i> LIVE</span>
  <span class="global-live-club global-live-home">${club(f.home_team,'tiny',{team_id:f.home_team_id,opponent_id:f.home_opponent_id})}<strong>${E(f.home_team)}</strong></span>
  <b class="global-live-result">${hasScore(f)?E(f.home_score)+'–'+E(f.away_score):'0–0'}</b>
  <span class="global-live-club global-live-away"><strong>${E(f.away_team)}</strong>${club(f.away_team,'tiny',{team_id:f.away_team_id,opponent_id:f.away_opponent_id})}</span>
 </button>`;
}
function sidebar(){return `<aside class="sidebar"><button class="identity-brand" data-page="home">${club(team().name,'brand',{team_id:team().id})}<span><b>TEAM MANAGER</b><small>THE FOOTBALL EXPERIENCE</small></span></button><div class="sidebar-scroll"><div class="side-label">IL TUO SPAZIO</div><nav class="side-nav">${nav.map(([id,ic,label])=>`<button type="button" class="side-item ${state.page===id?'selected':''}" data-page="${id}">${ico(ic,20)}<span>${label}</span>${state.page===id?`<i class="side-dot"></i>`:''}</button>`).join('')}</nav><div class="side-label">IL CLUB</div><nav class="side-nav"><button type="button" class="side-item ${state.page==='club'?'selected':''}" data-page="club">${ico('settings',20)}<span>Squadra e avversarie</span></button></nav>${isStaff(staffContext())?`<div class="side-label">GESTIONALE</div><nav class="side-nav"><button class="side-item ${state.page==='admin'?'selected':''}" data-page="admin">${ico('settings',20)}<span>Amministrazione</span></button></nav>`:''}</div><div class="sidebar-bottom"><div class="side-label">STAGIONE</div><label class="season-box"><span>${ico('calendar',17)} Stagione sportiva</span><select aria-label="Seleziona stagione" data-season>${state.base.seasons.map(s=>`<option value="${E(s.id)}" ${state.season===s.id?'selected':''}>${E(s.name)}</option>`).join('')}</select></label><button class="account-card" data-action="account">${ico('user')}<span><b>${E(state.identity.profile?.display_name||'Visitatore')}</b><small>${hasSession()?'Account collegato':'Accesso facoltativo'}</small></span>${ico('chevron',15)}</button></div></aside>`}
function mobileNav(){return `<nav class="mobile-nav" aria-label="Navigazione principale">${nav.map(([id,ic,label])=>`<button type="button" data-page="${id}" class="${state.page===id?'active':''}" aria-label="${label}">${ico(ic,21)}<span>${label}</span></button>`).join('')}</nav>`}
function panelTitle(title,action,label='Vedi tutto'){return `<div class="panel-heading"><h2>${E(title)}</h2>${action?`<button class="plain-link" data-page="${action}">${label} ${ico('chevron',15)}</button>`:''}</div>`}
function scorecard(f,compact=false){if(!f)return '<div class="empty">Nessun incontro disponibile.</div>';
 return `<button class="scorecard ${compact?'compact':''} ${f.is_test?'is-test':''}" data-match="${E(f.id)}"><div class="scorecard-top">${status(f)}${f.is_test?'<span class="test-badge">TEST PRIVATO</span>':''}<span>${E(competition(f.competition_id)?.name||'Partita')} · ${f.round_no!=null?'Giornata '+E(f.round_no):'Calendario'}</span></div><div class="scorecard-main"><div class="scoreclub">${club(f.home_team,compact?'sm':'lg',{team_id:f.home_team_id,opponent_id:f.home_opponent_id})}<strong>${E(f.home_team)}</strong></div><div class="scorecentre"><b>${score(f)}</b><small>${date(f.kickoff_at)} · ${time(f.kickoff_at)}</small></div><div class="scoreclub">${club(f.away_team,compact?'sm':'lg',{team_id:f.away_team_id,opponent_id:f.away_opponent_id})}<strong>${E(f.away_team)}</strong></div></div><div class="scorecard-foot">${ico('pin',14)} <span>${E(fixtureVenueDetails(f,fixtureHomeClub(f)).name||'Campo da definire')}</span><span class="match-cta">Dettagli ${ico('chevron',15)}</span></div></button>`
}
function fixtureRow(f,short=false){
 const editableTournamentTime=short&&state.identity?.role?.role==='admin'&&!hasScore(f);
 return `<button class="fixture-row ${f.is_test?'is-test':''}" data-match="${E(f.id)}"><span class="fixture-date"><b>${date(f.kickoff_at).split(' ')[0]}</b><small>${date(f.kickoff_at).split(' ').slice(1).join(' ')}</small></span><div class="fixture-main"><div class="fixture-clubs">${club(f.home_team,'tiny',{team_id:f.home_team_id,opponent_id:f.home_opponent_id})}<strong>${E(currentClubName(f.home_team,{team_id:f.home_team_id,opponent_id:f.home_opponent_id}))}</strong><span class="fixture-separator">—</span><strong>${E(currentClubName(f.away_team,{team_id:f.away_team_id,opponent_id:f.away_opponent_id}))}</strong>${club(f.away_team,'tiny',{team_id:f.away_team_id,opponent_id:f.away_opponent_id})}</div>${short?'':`<small>${E(competition(f.competition_id)?.name||'Partita')} ${f.round_no!=null?' · G'+E(f.round_no):''} · ${E(fixtureVenueDetails(f,fixtureHomeClub(f)).name||'Campo da definire')}</small>`}</div>${f.is_test?'<span class="test-badge">TEST</span>':''}<span class="fixture-result ${hasScore(f)?'played':''}${editableTournamentTime?' editable-time':''}" ${editableTournamentTime?'data-tournament-score="'+E(f.id)+'" title="Inserisci risultato finale"':''}>${hasScore(f)?E(f.home_score)+'–'+E(f.away_score):time(f.kickoff_at)}</span>${ico('chevron',15)}</button>`
}
function standings(comp,limit=0){
 const all=rankRows((state.data?.standings||[]).filter(x=>x.competition_id===comp?.id),comp,fixtures());const rows=limit?all.slice(0,limit):all;
 if(!rows.length)return '<div class="empty">Classifica non disponibile per questa competizione.</div>';
 return `<div class="table-scroller"><table class="standing-table"><thead><tr><th>#</th><th>Squadra</th><th>G</th><th>V</th><th>N</th><th>P</th><th>GF</th><th>GS</th><th>DR</th><th>Pt</th></tr></thead><tbody>${rows.map((r,i)=>`<tr class="${r.team_id===team()?.id?'ours':''}"><td>${i+1}</td><td><span class="standing-team">${club(r.team,'tiny',{team_id:r.team_id,opponent_id:r.opponent_id})}<span>${E(currentClubName(r.team,{team_id:r.team_id,opponent_id:r.opponent_id}))}</span></span></td><td>${r.played??'—'}</td><td>${r.won??'—'}</td><td>${r.drawn??'—'}</td><td>${r.lost??'—'}</td><td>${r.goals_for??'—'}</td><td>${r.goals_against??'—'}</td><td>${r.goal_difference??'—'}</td><td class="points">${r.points??'—'}</td></tr>`).join('')}</tbody></table></div>`
}
function carouselFixtures(){const a=[previous(),next()].filter(Boolean);return a.filter((f,i)=>a.findIndex(x=>x.id===f.id)===i)}
const teamRatingCache=new Map();
function weightedScoreLevel(score){
 return score>=9?'elite':score>=8?'high':score>=7?'above':score>=6?'even':score>=5?'below':'low';
}
function weightedScoreBadge(matchId){
 if(!matchId)return '';
 const value=teamRatingCache.get(String(matchId));
 const visible=Number.isFinite(value);
 return '<span class="team-weighted-score '+(visible?'score-'+weightedScoreLevel(value):'')+'" data-team-weighted-match="'+E(matchId)+'" title="Rating medio squadra ponderato sui minuti effettivamente giocati"'+(visible?'':' hidden')+'>'+
  (visible?E(value.toFixed(2).replace('.',',')):'')+'</span>';
}
function paintTeamWeightedRatings(){
 document.querySelectorAll('[data-team-weighted-match]').forEach(el=>{
  const value=teamRatingCache.get(String(el.dataset.teamWeightedMatch));
  const visible=Number.isFinite(value);
  el.hidden=!visible;
  el.className='team-weighted-score'+(visible?' score-'+weightedScoreLevel(value):'');
  if(visible)el.textContent=value.toFixed(2).replace('.',',');
 });
}
async function publicWeightedRating(matchId){
 try{
  const value=await publicRpc('tm_app_public_weighted_rating',{p_match_id:matchId});
  const n=Number(value);
  return Number.isFinite(n)?n:null;
 }catch{return null}
}
async function hydrateHomeTeamRatings(){
 if(state.page!=='home'||state.loading)return;
 const targets=carouselFixtures().filter(isFinished).map(f=>({f,m:(state.data?.matches||[]).find(x=>x.fixture_id===f.id)})).filter(x=>x.m?.id);
 await Promise.all(targets.map(async({m})=>{
  const value=await publicWeightedRating(m.id);
  teamRatingCache.set(String(m.id),value);
 }));
 if(state.page==='home')paintTeamWeightedRatings();
}
async function hydrateMatchTeamRating(){
 if(state.page!=='match'||state.loading)return;
 const m=resolveMatch().operational;
 if(!m?.id)return;
 const value=await publicWeightedRating(m.id);
 teamRatingCache.set(String(m.id),value);
 if(state.page==='match'&&resolveMatch().operational?.id===m.id)paintTeamWeightedRatings();
}
function fixtureWeightedBadge(f){
 const m=(state.data?.matches||[]).find(x=>x.fixture_id===f?.id);
 return m?weightedScoreBadge(m.id):'';
}
function teamNameWithWeighted(name){
 return '<span class="team-name-rating"><strong>'+E(name)+'</strong></span>';
}
function teamCrestWithWeighted(name,size,ref,badge='',side='home'){
 return '<span class="team-crest-rating team-crest-rating-'+side+'">'+
  (side==='home'?badge:'')+
  club(name,size,ref)+
  (side==='away'?badge:'')+
  '</span>';
}
function hero(){
 const slides=carouselFixtures();if(!slides.length)return '<div class="hero-panel"><div class="empty light">Non ci sono ancora partite in calendario.</div></div>';
 state.slide=Math.min(state.slide,slides.length-1);const f=slides[state.slide];
 const weighted=fixtureWeightedBadge(f);
 const homeBadge=f.home_team_id===team()?.id?weighted:'',awayBadge=f.away_team_id===team()?.id?weighted:'';
 return `<section class="hero-panel"><div class="hero-bg"></div><div class="hero-content"><p>${E(competition(f.competition_id)?.name||'Competizione')} ${f.round_no!=null?'· Giornata '+E(f.round_no):''}</p><div class="hero-score"><div class="hero-club">${teamCrestWithWeighted(f.home_team,'xl',{team_id:f.home_team_id,opponent_id:f.home_opponent_id},homeBadge,'home')}${teamNameWithWeighted(f.home_team)}</div><div class="hero-mid"><span class="hero-live">${status(f)}</span><b>${score(f)}</b><small>${date(f.kickoff_at)} · ${time(f.kickoff_at)}</small></div><div class="hero-club">${teamCrestWithWeighted(f.away_team,'xl',{team_id:f.away_team_id,opponent_id:f.away_opponent_id},awayBadge,'away')}${teamNameWithWeighted(f.away_team)}</div></div><div class="hero-bottom"><div class="dots">${slides.map((_,i)=>`<button data-slide="${i}" class="${i===state.slide?'on':''}" aria-label="Mostra partita ${i+1}"></button>`).join('')}</div><div class="hero-arrows"><button data-action="prevslide" aria-label="Precedente">${ico('back',17)}</button><button data-action="nextslide" aria-label="Successiva">${ico('chevron',17)}</button></div><button class="primary-btn" data-match="${E(f.id)}">Dettagli match ${ico('arrow',17)}</button></div></div></section>`;
}

const ratingsHomeCache=new Map();
const teamTimelineCache=new Map();
function timelineOpponent(row){
 const fixture=(state.data?.fixtures||[]).find(f=>String(f.id)===String(row.match_id)||String((state.data?.matches||[]).find(m=>String(m.id)===String(row.match_id))?.fixture_id)===String(f.id));
 const opp=fixture?(fixture.home_team_id===team()?.id?{id:fixture.away_opponent_id,name:fixture.away_team}:{id:fixture.home_opponent_id,name:fixture.home_team}):null;
 const clubInfo=(state.base?.opponents||[]).find(o=>String(o.id)===String(opp?.id))||
  (state.base?.opponents||[]).find(o=>String(o.name).toLowerCase()===String(row.opponent||'').toLowerCase());
 return {opponent:opp?.name||row.opponent,logo:safeUrl(clubInfo?.logo_url)||null};
}
function monthOnHome(){return Number.isInteger(state.homeMonth)?state.homeMonth:monthIndex(new Date(),TIME_ZONE)}
function monthMarkup(){return renderMonthCalendar(ownFixtures(),team().id,monthOnHome(),club,'<button class="home-plain-link month-nav-detail" data-page="calendar">Dettagli '+ico('arrow',14)+'</button>')}
function homeCompetition(){return competition(next()?.competition_id||previous()?.competition_id)||currentComp()}
function homeRankings(c){
 const ranked=rankRows((state.data?.standings||[]).filter(x=>x.competition_id===c?.id),c,fixtures());
 if(!ranked.length)return '<p class="empty">Nessuna classifica disponibile.</p>';
 const ourPlace=ranked.findIndex(x=>x.team_id===team()?.id);
 const start=ranked.length<=7?0:Math.max(0,Math.min(ranked.length-7,ourPlace<0?0:ourPlace-3));
 return '<div class="home-rankings">'+ranked.slice(start,start+7).map((x,i)=>
  '<div class="home-rank'+(x.team_id===team()?.id?' ours':'')+'"><span>'+Number(start+i+1)+'</span>'+
  club(x.team,'tiny',{team_id:x.team_id,opponent_id:x.opponent_id})+
  '<b>'+E(x.team)+'</b><small>'+E(x.played??0)+' G</small><strong>'+E(x.points??0)+'</strong></div>').join('')+'</div>';
}
function home(){
 const comp=homeCompetition(),playerId=state.identity?.role?.player_id;
 const associated=(state.data?.players||[]).some(p=>p.id===playerId);
 const comparisons=opponentAdjustedResults(realFixtures().filter(f=>f.competition_id===comp?.id),team()?.id,5);
 return '<div class="home-feature"><div class="feature-primary"><div data-home-hero>'+hero()+'</div>'+
 '<div class="home-analytics-grid">'+(associated?'<section class="glass panel home-player-section">'+
 '<div class="home-panel-head"><h2>Il mio giocatore</h2></div>'+
 personalPanel(state.identity,state.data,E,ico)+
 '<h3 class="home-chart-title">Rating delle ultime partite</h3><div class="home-player-rating" data-home-ratings="'+E(playerId)+'">'+
 '<p class="muted small">Caricamento valutazioni…</p></div></section>':'')+
 '<section class="glass panel home-expectation-section"><div class="home-panel-head"><h2>Risultati e aspettative</h2></div>'+
 '<p class="home-competition-name">'+E(comp?.name||'Competizione')+'</p><div data-home-team-rating-timeline><p class="muted small">Caricamento rating squadra…</p></div>'+
 renderPointsTrend(comparisons)+'</section></div></div>'+ '<aside class="home-side-stack">'+
 '<section class="glass panel home-month-section"><div class="home-right-calendar">'+monthMarkup()+'</div></section>'+
 '<section class="glass panel home-standing-section"><div class="home-panel-head"><h2>Classifica</h2>'+
 '<button class="home-plain-link" data-page="competitions">'+ico('arrow',15)+'</button></div>'+
 '<p class="home-competition-name">'+E(comp?.name||'Competizione')+'</p>'+homeRankings(comp)+'</section></aside></div>';

}
async function hydrateHomeTeamTimeline(){
 const el=document.querySelector('[data-home-team-rating-timeline]');
 if(!el||state.page!=='home')return;
 const selected=state.season,key=String(selected);
 if(teamTimelineCache.has(key)){el.innerHTML=ratingTimeline(teamTimelineCache.get(key),{title:'Rating medio squadra'});return}
 const matches=(state.data?.matches||[]).filter(m=>!m.is_test);
 const fixtures=(state.data?.fixtures||[]).filter(f=>f.status==='finished'&&!f.is_test&&f.kickoff_at&&matches.some(m=>m.fixture_id===f.id))
  .sort((a,b)=>Date.parse(b.kickoff_at)-Date.parse(a.kickoff_at)).slice(0,5).reverse();
 if(!fixtures.length){el.innerHTML='<p class="empty">Nessuna gara conclusa.</p>';return}
 const rows=await Promise.all(fixtures.map(async f=>{
  const match=matches.find(m=>m.fixture_id===f.id);
  let value=null;
  try{value=await publicWeightedRating(match.id)}catch(_){}
  return {match_id:match.id,kickoff_at:f.kickoff_at,rating:value,...timelineOpponent({match_id:match.id})};
 }));
 if(selected!==state.season)return;
 teamTimelineCache.set(key,rows);
 const current=document.querySelector('[data-home-team-rating-timeline]');
 if(current)current.innerHTML=ratingTimeline(rows,{title:'Rating medio squadra'});
}
async function hydrateHomeRatings(){
 const id=state.identity?.role?.player_id,box=document.querySelector('[data-home-ratings]');
 if(!id||!box||state.loading||state.page!=='home')return;
 const key=state.season+'|'+id;
 if(ratingsHomeCache.has(key)){box.innerHTML=ratingTimeline(ratingsHomeCache.get(key).map(r=>({...r,rating:r.avg_rating,...timelineOpponent(r)})),{title:'Rating giocatore'});return}
 if(box.dataset.loading==='true')return;
 box.dataset.loading='true';
 try{
  const q='select=season_id,match_id,kickoff_at,player_id,opponent,avg_rating,votes,sv&season_id=eq.'+
   encodeURIComponent(state.season)+'&player_id=eq.'+encodeURIComponent(id)+'&order=kickoff_at.desc&limit=5';
  const rows=await get('tm_player_recent_votes',q);
  ratingsHomeCache.set(key,rows);
  const el=document.querySelector('[data-home-ratings="'+id+'"]');
  if(el&&state.season+'|'+state.identity?.role?.player_id===key)el.innerHTML=ratingTimeline(rows.map(r=>({...r,rating:r.avg_rating,...timelineOpponent(r)})),{title:'Rating giocatore'});
 }catch(err){const el=document.querySelector('[data-home-ratings="'+id+'"]');if(el)el.textContent='Valutazioni non disponibili: '+err.message}
 finally{const el=document.querySelector('[data-home-ratings="'+id+'"]');if(el)el.dataset.loading='false'}
}

function competitions(){
 const c=currentComp(),all=fixtures().filter(f=>f.competition_id===c?.id);
 const rounds=[...new Set(all.map(f=>f.round_no).filter(x=>x!=null))].sort((a,b)=>a-b),shown=state.mineOnly?all.filter(f=>involvesTeam(f,team())):all;
 const completedRounds=rounds.filter(no=>all.filter(f=>f.round_no===no).every(isFinished));
 const lastCompletedRound=completedRounds.length?completedRounds[completedRounds.length-1]:null;
 const nextRound=rounds.find(no=>no>Number(lastCompletedRound??-Infinity)&&all.some(f=>f.round_no===no&&!isFinished(f)))??null;
 const focusRound=lastCompletedRound??nextRound??rounds[0];
 const followingRound=nextRound!==focusRound?nextRound:null;
 const parent=c?.parent_competition_id?competition(c.parent_competition_id):null;
 const phaseInfo=c?.parent_competition_id?'<div class="phase-trail"><span>'+E(parent?.name||'Competizione madre')+
  '</span><span>›</span><strong>'+E(c.name)+'</strong>'+
  '<small>Fase autonoma · tutti partono da 0 · nessun risultato ereditato</small></div>':
  (c?.group_code?'<div class="phase-trail"><strong>Regular Season · Girone '+E(c.group_code)+
  '</strong><small>Livello '+E(c.tier_level??'—')+
  ' · Le fasi successive hanno classifiche separate</small></div>':'');
 return `${heading('IL CAMPIONATO','Competizioni','Classifiche e incontri ufficiali, giornata per giornata.')}${phaseInfo}<div class="filters"><div class="segmented">${comps().map(x=>`<button data-comp="${E(x.id)}" class="${c?.id===x.id?'active':''}">${E(competitionLabel(x))}</button>`).join('')}</div><label class="toggle"><input type="checkbox" data-mine ${state.mineOnly?'checked':''}><span>Solo ${E(team().short_name||'la squadra')}</span></label></div><div class="competition-grid"><section class="glass panel comp-stand"><div class="comp-standing-header"><h2>${state.standingsView==='projected'?'Classifica proiettata':'Classifica completa'}</h2><div class="comp-view-toggle" role="group" aria-label="Vista classifica"><button type="button" data-standing-view="official" class="${state.standingsView==='official'?'active':''}" aria-pressed="${state.standingsView==='official'}">Attuale</button><button type="button" data-standing-view="projected" class="${state.standingsView==='projected'?'active':''}" aria-pressed="${state.standingsView==='projected'}">Proiezione</button></div></div>${state.standingsView==='projected'?projectionContainer(c):`${standings(c)}<p class="subnote">La classifica ufficiale usa i punti configurati per la competizione. Gli spareggi seguono il regolamento.</p>`}</section><section class="glass panel comp-rounds">${panelTitle('Calendario del torneo')}<div class="comp-rounds-scroll" data-rounds-scroll>${rounds.length?rounds.map(no=>`<div class="round-block" data-round="${E(no)}" ${no===focusRound?'data-round-focus="true"':''} ${no===followingRound?'data-round-next="true"':''}><div class="round-heading">GIORNATA ${no}<span>${shown.filter(x=>x.round_no===no).length} partite</span></div>${shown.filter(x=>x.round_no===no).map(x=>fixtureRow(x,true)).join('')||'<div class="empty small">Nessuna partita della squadra in questa giornata.</div>'}</div>`).join(''):shown.map(x=>fixtureRow(x,true)).join('')||'<div class="empty">Nessun incontro registrato.</div>'}</div></section></div>`;
}
function calendar(){
 const rows=ownFixtures().filter(f=>!state.comp||f.competition_id===state.comp);
 const grouped={};for(const f of rows){const key=new Intl.DateTimeFormat(LOCALE,{month:'long',year:'numeric',timeZone:TIME_ZONE}).format(new Date(f.kickoff_at));(grouped[key]??=[]).push(f)}
 const canCreate=isStaff(staffContext());
 return `${heading('MATCH SCHEDULE','Calendario','Le gare della squadra, dalle prossime date ai risultati passati.')}<div class="filters calendar-toolbar"><select aria-label="Competizione" class="filter-select calendar-comp-filter" data-comp-select><option value="">Tutte le competizioni</option>${comps().map(c=>`<option value="${E(c.id)}" ${state.comp===c.id?'selected':''}>${E(competitionLabel(c))}</option>`).join('')}</select>${canCreate?'<button type="button" class="roster-add calendar-new" data-calendar-new>+ Nuovo</button>':''}</div><div class="calendar-groups">${Object.entries(grouped).map(([month,a])=>`<section class="glass panel month-card"><div class="month-heading"><h2>${E(month)}</h2><span>${a.length} ${a.length===1?'gara':'gare'}</span></div><div class="fixture-list">${a.map(f=>fixtureRow(f)).join('')}</div></section>`).join('')||'<div class="glass panel empty">Nessuna partita per questa competizione.</div>'}</div>`
}
function roster(){
 const roster=(state.data?.roster||[]),all=state.data?.players||[],stats=state.data?.playerStats||[];
 const items=roster.map(r=>{const p=all.find(p=>p.id===r.player_id);return p?{...p,roster:r,stats:stats.find(s=>s.player_id===p.id)||{}}:null}).filter(Boolean).filter(p=>state.role==='all'||roleName(p.generic_role_manual||p.stats?.position_group)===state.role);
 const columns=[['shirt','#'],['name','Giocatore'],['role','Ruolo'],['age','Età'],['appearances','Pres.'],['minutes','Min.'],['goals','Gol'],['avg_rating','Rating'],['status','Stato']];
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Rome',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const age=p=>{if(!p.birth_date)return null;const [y,m,d]=p.birth_date.slice(0,10).split('-').map(Number),[Y,M,D]=today.split('-').map(Number);return y&&m&&d?Y-y-(M<m||M===m&&D<d?1:0):null};
 const active=p=>{const ranges=(state.data?.contracts||[]).filter(c=>c.season_id===state.season&&c.player_id===p.id);return p.roster.active!==false&&(!ranges.length||ranges.some(c=>c.start_date<=today&&today<=c.end_date))};
 const val=(p,key)=>key==='name'?(p.last_name||'')+' '+(p.first_name||''):key==='role'?roleName(p.generic_role_manual||p.stats?.position_group):key==='shirt'?(state.data?.habitual||[]).find(h=>h.player_id===p.id)?.shirt_number??p.roster.shirt_number:key==='age'?age(p):key==='status'?(active(p)?1:0):key==='avg_rating'?p.stats?.avg_rating:p.stats?.[key];
 items.sort((a,b)=>{const x=val(a,state.rosterSort),y=val(b,state.rosterSort),nx=Number(x),ny=Number(y);const blank=v=>v==null||String(v).trim()===''||String(v).trim()==='—'||String(v).trim()==='-';if(blank(x)!==blank(y))return blank(x)?1:-1;const numeric=state.rosterSort!=='name'&&state.rosterSort!=='role';const result=numeric?(blank(x)?0:Number.isFinite(nx)?nx:0)-(blank(y)?0:Number.isFinite(ny)?ny:0):String(x??'').localeCompare(String(y??''),'it',{sensitivity:'base',numeric:true});return (state.rosterDesc?-result:result)||(a.last_name||'').localeCompare(b.last_name||'','it')});
 const query=normalized(state.q);const shown=items.filter(p=>normalized((p.first_name||'')+' '+(p.last_name||'')).includes(query));
 const number=v=>v==null?'—':E(v);
 const table=`<div class="table-scroller roster-table-wrap"><table class="standing-table roster-table"><thead><tr>${columns.map(([key,label])=>`<th><button type="button" data-roster-sort="${key}" aria-label="Ordina per ${label}" aria-sort="${state.rosterSort===key?(state.rosterDesc?'descending':'ascending'):'none'}">${label} ${state.rosterSort===key?(state.rosterDesc?'↓':'↑'):''}</button></th>`).join('')}</tr></thead><tbody>${shown.map(p=>`<tr data-search-name="${E(normalized((p.first_name||'')+' '+(p.last_name||'')))}"><td>${number(val(p,'shirt'))}</td><td><button type="button" class="roster-player-link roster-player-identity" data-player="${E(p.id)}"><span class="roster-avatar">${safeUrl(p.photo_url)?`<img src="${safeUrl(p.photo_url)}" alt="" loading="lazy">`:`<span>${E((p.first_name||'?')[0])}${E((p.last_name||'?')[0])}</span>`}</span><strong>${E((p.last_name||'')+' '+(p.first_name||''))}</strong></button></td><td>${E(roleName(p.generic_role_manual||p.stats?.position_group))}</td><td>${number(age(p))}</td><td>${number(p.stats?.appearances)}</td><td>${number(p.stats?.minutes)}</td><td>${number(p.stats?.goals)}</td><td>${p.stats?.avg_rating!=null?Number(p.stats.avg_rating).toFixed(1):'—'}</td><td><span class="roster-status-dot ${active(p)?'active':'inactive'}" title="${active(p)?'In rosa oggi':'Non attivo oggi'}" aria-label="${active(p)?'In rosa oggi':'Non attivo oggi'}"></span></td></tr>`).join('')}</tbody></table></div>`;
 return `${heading('I PROTAGONISTI','La rosa','Giocatori della stagione selezionata, con dati collegati al profilo originale.')}<div class="filters roster-filters"><div class="segmented">${[['all','Tutti'],['P','Portieri'],['D','Difensori'],['C','Centrocampisti'],['A','Attaccanti']].map(([k,l])=>`<button data-role="${k}" class="${state.role===k?'active':''}">${l}</button>`).join('')}</div><div class="roster-tools"><label class="local-search">${ico('search',18)}<input id="player-search" placeholder="Cerca giocatore" value="${E(state.q)}" aria-label="Cerca giocatore"></label>${isStaff(staffContext())?'<button class="roster-add" type="button" data-roster-new>+ Nuovo</button>':''}</div></div>${table}${shown.length===0?'<p class="muted small" id="roster-empty">Nessun giocatore corrisponde ai filtri.</p>':''}`;
}
function playerCard(p){const s=p.stats||{};const name=(p.first_name||'')+' '+(p.last_name||'');return `<button class="player-card glass" data-player="${E(p.id)}" data-search-name="${E(normalized(name))}"><div class="player-image">${safeUrl(p.photo_url)?`<img src="${safeUrl(p.photo_url)}" alt="" loading="lazy">`:`<span>${E((p.first_name||'?')[0])}${E((p.last_name||'?')[0])}</span>`}<b>${E(state.data?.habitual?.find(x=>x.player_id===p.id)?.shirt_number??p.roster.shirt_number??'·')}</b></div><div class="player-info"><span class="eyebrow">${E(roleName(p.generic_role_manual||s.position_group))} · ${E(p.generic_role_manual||s.position_group||'Giocatore')}</span><h3>${E(name)}</h3><div class="player-metrics"><span>${s.appearances??'—'} <small>pres.</small></span><span>${s.goals??'—'} <small>gol</small></span><span>${s.avg_rating!=null?Number(s.avg_rating).toFixed(1):'—'} <small>voto</small></span></div></div>${ico('chevron',16)}</button>`}
function player(){
 const p=state.data?.players.find(x=>x.id===state.player);if(!p)return'<section class="empty">Giocatore non disponibile.</section>';
 const r=state.data.roster.find(x=>x.player_id===p.id),s=state.data.playerStats.find(x=>x.player_id===p.id)||{};
 const name=(p.first_name||'')+' '+(p.last_name||'');
 const mvpCount=state.data?.mvp?.counts?.get(String(p.id))||0;
 const seasonDescription=describePlayerSeason(s,mvpCount);
 const age=p.birth_date&&/^\d{4}-\d{2}-\d{2}$/.test(String(p.birth_date).slice(0,10))?(()=>{
  const d=new Date(String(p.birth_date).slice(0,10)+'T12:00:00Z'),now=new Date();
  return now.getUTCFullYear()-d.getUTCFullYear()-(now.getUTCMonth()<d.getUTCMonth()||now.getUTCMonth()===d.getUTCMonth()&&now.getUTCDate()<d.getUTCDate()?1:0);
 })():null;
 const habitual=state.data?.habitual?.find(x=>x.player_id===p.id);
 return `<section class="glass player-detail player-infographic"><div class="player-detail-cover"><div class="big-player-avatar">${isStaff(staffContext())?`<button type="button" class="player-photo-trigger" data-player-photo-open="${E(p.id)}" aria-label="Carica la foto di ${E(name)}" title="Carica o cambia la foto del giocatore">`:''}${safeUrl(p.photo_url)?`<img src="${safeUrl(p.photo_url)}" alt="">`:`<span>${E((p.first_name||'?')[0])}${E((p.last_name||'?')[0])}</span>`}${isStaff(staffContext())?'<span class="player-photo-hint">'+ico('camera',24)+'<strong>Carica foto</strong><small>Clicca per cambiare immagine</small></span></button>':''}</div>${isStaff(staffContext())?`<input type="file" data-player-photo-input="${E(p.id)}" accept="image/png,image/jpeg,image/webp" hidden>`:''}<div class="player-cover-identity"><p class="eyebrow">GIOCATORI · ${E(roleName(p.generic_role_manual||s.position_group))}</p><h1>${E(name)} ${r?.shirt_number!=null?`<span class="player-cover-number">${E(r.shirt_number)}</span>`:''}</h1><p>${E(p.generic_role_manual||s.position_group||'Ruolo non specificato')} · ${habitual?.shirt_number!=null?'Maglia abituale #'+E(habitual.shirt_number):'Numero non disponibile'}</p><div class="player-identity-details"><span>Piede <b>${E(p.preferred_foot||'—')}</b></span><span>Età <b>${age===null?'—':E(age)+' anni'}</b></span><span>Altezza <b>${p.height_cm?E(p.height_cm)+' cm':'—'}</b></span><span>Nazionalità <b>${E(p.nationality_code||'—')}</b></span></div></div><div class="detail-kpis">${[['appearances','Presenze'],['minutes','Minuti'],['goals','Gol'],['assists','Assist'],['starts','Titolare'],['subentries','Subentrato'],['yellow_cards','Ammonizioni'],['red_cards','Espulsioni'],['avg_rating','Rating medio'],['mvp','MVP']].map(([k,l])=>`<div class="player-kpi"><small>${ico(({appearances:'users',minutes:'clock',goals:'trophy',assists:'spark',starts:'user',subentries:'refresh',yellow_cards:'bell',red_cards:'bell',avg_rating:'chart'})[k],15)}${l}</small><b>${k==='mvp'?mvpCount:s[k]!=null?(k==='avg_rating'?Number(s[k]).toFixed(2):E(s[k])):'—'}</b></div>`).join('')}</div></div><p class="player-season-summary">${E(seasonDescription)}</p></section>${renderPlayerIntelligence(p.id,{fixtures:state.data?.fixtures||[],matches:state.data?.matches||[],events:verifiedEventCache?.season===state.season?verifiedEventCache.events:[],matchPlayers:verifiedEventCache?.season===state.season?verifiedEventCache.matchPlayers:[],competitions:state.data?.competitions||[],team:team(),stats:s,goalImpact:state.data?.goalImpacts?.find(x=>x.player_id===p.id)||null,ratingInsights:state.data?.ratingInsights?.find(x=>x.player_id===p.id)||null,calculatedPlayers:state.data?.calculatedPlayers||[],eventsLoaded:verifiedEventCache?.season===state.season&&verifiedEventCache?.complete===true,playersLoaded:verifiedEventCache?.season===state.season&&verifiedEventCache?.complete===true,rolePositions:state.data?.rolePositions||[],roleAffinities:state.data?.roleAffinities||[],eventDetailsHtml:eventDetailStatisticsPanel(verifiedEventCache?.season===state.season?verifiedEventCache.events:[],{playerId:p.id,side:'team'})})}`
}
function stats(){
 return `${heading('DATA & PERFORMANCE','Statistiche','Numeri stagionali ricostruiti da risultati, tabellini ed eventi registrati.')}${eventAnalyticsPlaceholder()}`;
}
function resolveMatch(){const f=fixtures().find(x=>x.id===state.match);const exact=state.data?.matches?.find(m=>m.fixture_id===f?.id);return {fixture:f,operational:f?(exact||fixtureToMatch(f,state.data?.matches||[],state.base.opponents,team())):null}}
function staffContext(){return {state,heading,resolveMatch,loadMatchInfo,involvesTeam,render,toast,reloadAll,refreshLive,logoutUser}}
function admin(){return adminPage(staffContext())}
function matchEventTimeline(events,fixture,playerName,ourTeam,competitionSettings,trustedReviewer=false,match=null,adminEdit=false){
 const norm=v=>String(v??'').trim().toLocaleLowerCase('it');
 const homeIsOurs=Boolean(ourTeam?.id&&fixture.home_team_id===ourTeam.id);
 const side=e=>{const s=norm(e.team_side||e.side);if(['home','casa'].includes(s))return 'home';if(['away','ospite'].includes(s))return 'away';if(['team','ours','own'].includes(s))return homeIsOurs?'home':'away';if(['opponent','opposition'].includes(s))return homeIsOurs?'away':'home';return 'unknown'};
 const type=e=>norm(e.event_type);
 const goal=e=>['goal','penalty_goal','penalty_scored','own_goal'].includes(type(e));
 const configuredMinutes=Number(competitionSettings?.minutes_per_period);
 const duration=Number.isFinite(configuredMinutes)&&configuredMinutes>0?configuredMinutes:null;
 const absoluteMinute=e=>cumulativeEventMinute(e,competitionSettings);
 const periodNo=e=>{
  const manualPeriod=Number(e.payload?.timeline_period_no);
  if(Number.isInteger(manualPeriod)&&manualPeriod>0)return manualPeriod;
  if(norm(e.payload?.period)==='unknown')return timelinePeriodFromMinute(e,competitionSettings);
  if(norm(e.payload?.period)==='halftime')return 2;
  if(norm(e.payload?.period)==='post_match')return Math.max(2,Number(competitionSettings?.periods)||2);
  const explicit=Number(e.payload?.period_no);
  if(Number.isInteger(explicit)&&explicit>0)return explicit;
  const p=norm(e.payload?.period);if(p==='first_half')return 1;if(p==='second_half')return 2;
  const minute=absoluteMinute(e);
  return duration!==null&&minute!==null?Math.max(1,Math.ceil(Math.max(1,minute)/duration)):1;
 };
 const recovery=e=>Math.max(0,Number(e.stoppage_minute)||0);
 const periodEnds=[...(events||[])].filter(e=>type(e)==='period_end'&&e.validation_status!=='rejected');
 const raw=[...(events||[])].filter(e=>type(e)!=='period_end'&&e.validation_status!=='rejected');
 const postMatchCards=raw.filter(e=>norm(e.payload?.period)==='post_match');
 const goalEvents=raw.filter(goal);
 const explicitGoalOrder=new Map();
 for(const e of goalEvents){
  const n=Number(e.payload?.goal_order);
  if(Number.isInteger(n)&&n>0&&!explicitGoalOrder.has(n))explicitGoalOrder.set(n,e);
 }
 const remainingGoals=goalEvents.filter(e=>![...explicitGoalOrder.values()].includes(e))
  .sort((a,b)=>{
   const am=absoluteMinute(a),bm=absoluteMinute(b);
   if(am===null&&bm!==null)return 1;
   if(am!==null&&bm===null)return -1;
   if(am!==null&&bm!==null&&am!==bm)return am-bm;
   return (Number(a.payload?.sequence_order)||0)-(Number(b.payload?.sequence_order)||0)||String(a.created_at||'').localeCompare(String(b.created_at||''));
  });
 const goalOrdinal=new Map(),openOrdinals=[];
 for(let n=1;n<=goalEvents.length;n++){
  const fixed=explicitGoalOrder.get(n);
  if(fixed)goalOrdinal.set(fixed,n);else openOrdinals.push(n);
 }
 remainingGoals.forEach((e,i)=>goalOrdinal.set(e,openOrdinals[i]||goalEvents.length+i+1));
 const goalsByOrdinal=[...goalEvents].sort((a,b)=>(goalOrdinal.get(a)||Infinity)-(goalOrdinal.get(b)||Infinity));
 const inferredUnknownPlacement=new Map();
 const effectiveOrder=e=>{
  const minute=absoluteMinute(e);
  const manualTimelineOrder=Number(e.payload?.timeline_order);
  if(minute===null&&Number.isFinite(manualTimelineOrder))return manualTimelineOrder;
  // Interval changes precede all second-half events, even when both use the period boundary minute.
  if(minute!==null)return minute+recovery(e)/100+(norm(e.payload?.period)==='halftime'?-0.001:norm(e.payload?.period)==='post_match'?0.5:0);
  if(goal(e)){
   const ordinal=goalOrdinal.get(e)||Number(e.payload?.sequence_order)||1;
   let prev=null,next=null,prevPeriod=null,nextPeriod=null;
   for(const g of goalsByOrdinal){
    const o=goalOrdinal.get(g)||0,m=absoluteMinute(g);
    if(m===null||g===e)continue;
    if(o<ordinal){prev=m;prevPeriod=periodNo(g)}
    if(o>ordinal){next=m;nextPeriod=periodNo(g);break}
   }
   // An unknown-minute goal can live inside the timeline only when its
   // neighbouring known goals bound it within the same period.
   if(prev!==null&&next!==null&&prevPeriod===nextPeriod&&prevPeriod>0){
    inferredUnknownPlacement.set(e,{period:prevPeriod,order:prev+(next-prev)/2});
    return prev+(next-prev)/2;
   }
   // Otherwise keep it out of the chronological timeline rather than
   // pretending to know whether it happened before/after HT.
   inferredUnknownPlacement.set(e,null);
   return 100000+ordinal/1000;
  }
  return 100000+(Number(e.payload?.sequence_order)||0)/1000;
 };
 const order=effectiveOrder;
 raw.forEach(order);
 const ordered=raw.sort((a,b)=>order(a)-order(b)||String(a.created_at||'').localeCompare(String(b.created_at||'')));
 const scoreByEvent=new Map();
 let home=0,away=0;
 const scoringOrder=e=>{
  const manual=Number(e.payload?.timeline_order);
  if(Number.isFinite(manual))return manual;
  const minute=absoluteMinute(e);
  if(minute!==null)return minute+recovery(e)/100;
  const ordinal=goalOrdinal.get(e)||Number(e.payload?.goal_order)||Number(e.payload?.sequence_order)||9999;
  return 100000+ordinal/1000;
 };
 const scoringGoals=[...goalEvents].sort((a,b)=>
  scoringOrder(a)-scoringOrder(b)||
  String(a.created_at||'').localeCompare(String(b.created_at||''))
 );
 for(const e of scoringGoals){
  const counts=!['rejected','disputed'].includes(e.validation_status)&&e.payload?.count_score!==false;
  if(!counts)continue;
  let s=side(e);if(type(e)==='own_goal')s=s==='home'?'away':s==='away'?'home':'unknown';
  if(s==='home')home++;if(s==='away')away++;
  const saved=e.payload?.legacy_fixture_score;
  const snapshot=Number.isInteger(saved?.home)&&Number.isInteger(saved?.away)?saved:null;
  scoreByEvent.set(e,snapshot?snapshot.home+' - '+snapshot.away:home+' - '+away);
 }
 const tracked=ordered.map(e=>({event:e,score:goal(e)?(scoreByEvent.get(e)||null):null}));
 const heading=(label,kind='period')=>'<div class="mt-divider mt-divider-'+E(kind)+'"><span>'+E(label)+'</span>'+(adminEdit&&kind==='title'?'<button type="button" class="mt-title-add" data-timeline-add aria-label="Aggiungi evento">+</button>':'')+'</div>';
 const cards=e=>{
  const t=type(e),shirt=String(e.payload?.opponent_shirt_number||'');
  const cumulative=t==='second_yellow'||(t==='red_card'&&['second_yellow_blue','second_card'].includes(e.payload?.card_type));
  let history=Array.isArray(e.payload?.accumulated_cards)?e.payload.accumulated_cards.slice(-2):[];
  if(cumulative&&!history.length){
   history=ordered.filter(previous=>{
    if(!['yellow_card','blue_card'].includes(type(previous))||side(previous)!==side(e))return false;
    if(e.player_id)return previous.player_id===e.player_id;
    return !!shirt&&String(previous.payload?.opponent_shirt_number||'')===shirt;
   }).filter(previous=>order(previous)<order(e)||(order(previous)===order(e)&&String(previous.created_at||'')<=String(e.created_at||'')))
    .slice(-2).map(previous=>type(previous));
  }
  const sanction=history.at(-1)==='blue_card'?'blue':'yellow';
  const colors=cumulative?[sanction,'red']:[t==='red_card'?'red':t==='blue_card'?'blue':'yellow'];
  if(cumulative&&colors.length===1)colors.unshift('yellow');
  return '<span class="mt-card-stack" aria-label="Cartellino">'+colors.map(c=>'<i class="mt-card-'+c+'"></i>').join('')+'</span>';
 };
 const icon=e=>{const t=type(e);if(goal(e))return '';if(['yellow_card','red_card','blue_card','second_yellow'].includes(t))return cards(e);if(['substitution','sub_out','sub_in'].includes(t))return '<span class="mt-change" aria-label="Sostituzione"><span class="mt-sub-in">→</span><span class="mt-sub-out">←</span></span>';if(t==='blue_return')return '<span class="mt-generic">↩</span>';return '<span class="mt-generic">◆</span>'};
 const eventState=e=>!e.validation_status||e.validation_status==='official'?'official':e.validation_status==='disputed'?'disputed':'pending';
 const timingInfo=e=>{
  if(e.minute==null)return '<small class="mt-event-meta">Evento passato · timestamp salvato, minuto da completare</small>';
  if(e.payload?.minute_provisional===true)return '<small class="mt-event-meta timing-provisional">Minuto provvisorio stimato dall’orario di inizio</small>';
  const delta=Number(e.timing_delta_seconds);
  if(e.timing_consistent===false&&Number.isFinite(delta)){
   const minutes=Math.max(1,Math.round(Math.abs(delta)/60));
   return '<small class="mt-event-meta timing-warning">Inserito '+minutes+' min '+(delta>0?'dopo':'prima')+' rispetto al minutaggio</small>';
  }
  return '';
 };
 const eventContent=entry=>{const e=entry.event,t=type(e),isChange=['substitution','sub_out','sub_in'].includes(t);
  const eventTeamName=side(e)==='home'?fixture.home_team:side(e)==='away'?fixture.away_team:
   side(e)==='team'?(match?.home_away==='home'?fixture.home_team:fixture.away_team):
   side(e)==='opponent'?(match?.home_away==='home'?fixture.away_team:fixture.home_team):'Squadra';
  const primary=isChange&&e.secondary_player_id?playerName(e.secondary_player_id):e.player_id?playerName(e.player_id):goal(e)?'Gol '+eventTeamName:e.payload?.opponent_shirt_number?'#'+e.payload.opponent_shirt_number:'Squadra';
  const secondary=isChange?(e.secondary_player_id&&e.player_id?playerName(e.player_id):''):(goal(e)&&e.secondary_player_id?playerName(e.secondary_player_id):'');
  const score=entry.score?'<span class="mt-score">'+E(entry.score)+'</span>':'';
  const names='<span class="mt-names"><strong>'+E(primary)+'</strong>'+(secondary?'<small>'+E(secondary)+'</small>':'')+'</span>';
  return (goal(e)?'':'<span class="mt-icon">'+icon(e)+'</span>')+score+names;
 };
 const minutes=e=>E(displayEventMinute(e,competitionSettings).replace('′',"'"));
 const recoveryByPeriod=new Map(),declaredRecoveryByPeriod=new Set(),periodEndByPeriod=new Map();
 for(const e of periodEnds){
  const p=periodNo(e);
  const declared=Number(e.payload?.recovery_declared)||0;
  const n=Number(e.payload?.recovery_minutes??e.stoppage_minute)||0;
  if(declared>0)declaredRecoveryByPeriod.add(p);
  recoveryByPeriod.set(p,n);
  if(!periodEndByPeriod.has(p)||String(periodEndByPeriod.get(p).created_at||'')<String(e.created_at||''))periodEndByPeriod.set(p,e);
 }
 const liveRecoveryPeriod=Math.max(1,Number(match?.live_recovery_period_no||0));
 const liveRecovery=Number(match?.live_recovery_minutes)||0;
 if(match?.status==='live'&&liveRecoveryPeriod>0&&liveRecovery>0){
  recoveryByPeriod.set(liveRecoveryPeriod,liveRecovery);
  declaredRecoveryByPeriod.add(liveRecoveryPeriod);
 }
 for(const e of ordered){
  if(recovery(e)){
   const p=periodNo(e);
   if(!declaredRecoveryByPeriod.has(p))recoveryByPeriod.set(p,Math.max(recovery(e),recoveryByPeriod.get(p)||0));
  }
 }
 const halfGoals=tracked.filter(x=>periodNo(x.event)===1&&!['rejected','disputed'].includes(x.event.validation_status)&&x.event.payload?.count_score!==false&&goal(x.event));
 const halfEnd=periodEndByPeriod.get(1);
 const halfScore=Number.isInteger(Number(halfEnd?.payload?.score_home))&&Number.isInteger(Number(halfEnd?.payload?.score_away))?
  Number(halfEnd.payload.score_home)+' - '+Number(halfEnd.payload.score_away):
  halfGoals.some(x=>absoluteMinute(x.event)===null)?'? - ?':
  halfGoals.reduce((scores,x)=>{let s=side(x.event);if(type(x.event)==='own_goal')s=s==='home'?'away':s==='away'?'home':'unknown';if(s==='home')scores[0]++;if(s==='away')scores[1]++;return scores},[0,0]).join(' - ');
 const complete=['finished','completed','full_time','ft'].includes(norm(fixture.status));
 const maxPeriod=Math.max(1,...tracked.map(x=>periodNo(x.event)),...Array.from(recoveryByPeriod.keys()).map(Number));
 const descending=[...tracked].reverse();
 const sameMoment=(a,b)=>{
  const am=absoluteMinute(a.event),bm=absoluteMinute(b.event);
  if(am===null||bm===null)return false;
  return norm(a.event.payload?.period)!=='post_match'&&norm(b.event.payload?.period)!=='post_match'&&periodNo(a.event)===periodNo(b.event)&&am===bm&&recovery(a.event)===recovery(b.event)&&
   (norm(a.event.payload?.period)==='halftime')===(norm(b.event.payload?.period)==='halftime');
 };
 const groupedRows=items=>{
  let output='';
  for(let i=0;i<items.length;){
   let j=i+1;while(j<items.length&&sameMoment(items[i],items[j]))j++;
   const group=items.slice(i,j),first=group[0].event;
   const contentFor=which=>group.filter(x=>side(x.event)===which||(which==='away'&&side(x.event)==='unknown'))
    .map(x=>{
     const unknown=absoluteMinute(x.event)===null;
     return adminEdit&&x.event.id?
      '<button type="button" class="mt-group-item mt-editable-event'+(unknown?' mt-draggable-unknown':'')+'" data-timeline-event="'+E(x.event.id)+'"'+(unknown?' draggable="true" data-timeline-drag="'+E(x.event.id)+'"':'')+' title="'+(unknown?'Trascina per ordinare · clicca per modificare':'Modifica evento')+'">'+eventContent(x)+'</button>':
      '<div class="mt-group-item">'+eventContent(x)+'</div>';
    }).join('');
   const targetOrder=order(first),targetPeriod=periodNo(first);
   const postMatch=norm(first.payload?.period)==='post_match';
   output+='<div class="mt-row'+(group.length>1?' mt-minute-group':'')+'"'+(adminEdit?' data-timeline-drop-order="'+E(targetOrder)+'" data-timeline-drop-period="'+E(targetPeriod)+'"':'')+'><div class="mt-side mt-home"><div class="mt-stack">'+contentFor('home')+'</div></div><b class="mt-minute">'+(postMatch?'':minutes(first))+'</b><div class="mt-side mt-away"><div class="mt-stack">'+contentFor('away')+'</div></div></div>';
   i=j;
  }
  return output;
 };
 const renderPeriod=p=>{
  const entries=descending.filter(x=>{
   if(norm(x.event.payload?.period)==='post_match')return false;
   const ownPeriod=periodNo(x.event);
   if(ownPeriod===p)return true;
   if(ownPeriod!==0)return false;
   return inferredUnknownPlacement.get(x.event)?.period===p;
  });
  const base=duration===null?null:p*duration;
  const added=x=>{const n=absoluteMinute(x.event);return recovery(x.event)>0||(base!==null&&n!==null&&n>=base)};
  const stoppage=entries.filter(added),regular=entries.filter(x=>!added(x));
  const declared=Number(recoveryByPeriod.get(p))||0,endEvent=periodEndByPeriod.get(p);
  let output='';
  if(endEvent&&!(complete&&p===maxPeriod)){
   const label=String(endEvent.payload?.label||(p===1?'HT':'FINE '+p+'° TEMPO'));
   const scoreHome=Number(endEvent.payload?.score_home),scoreAway=Number(endEvent.payload?.score_away);
   const scoreText=Number.isFinite(scoreHome)&&Number.isFinite(scoreAway)?
    scoreHome+' - '+scoreAway:(p===1?halfScore:'');
   output+=heading(label+(scoreText?' '+scoreText:''));
  }
  output+=groupedRows(stoppage);
  if(state.identity?.role?.role==='admin'&&endEvent?.id)output+='<div class="mt-divider mt-divider-recovery"><button type="button" style="pointer-events:auto;position:relative;z-index:2;cursor:pointer;padding:6px 12px;border-radius:999px" data-timeline-recovery="'+E(endEvent.id)+'" data-recovery-period="'+E(p)+'" data-recovery-minutes="'+E(declared)+'">RECUPERO '+E(declared)+"' · Modifica</button></div>";
  else if(declared>0||stoppage.length)output+=heading(declared>0?'RECUPERO '+E(declared)+"'":'RECUPERO','recovery');
  return output+groupedRows(regular);
 };
 let parts='';
 if(postMatchCards.length)parts+=heading('FINE PARTITA · PROVVEDIMENTI DISCIPLINARI')+groupedRows(descending.filter(x=>norm(x.event.payload?.period)==='post_match'));
 parts+=heading(complete?'FT '+E(fixture.home_score??home)+' - '+E(fixture.away_score??away):'EVENTI','title');
 if(maxPeriod===2){
  parts+=renderPeriod(2)+(periodEndByPeriod.has(1)?'':heading('HT '+halfScore))+renderPeriod(1);
 }else if(maxPeriod>2){
  for(let p=maxPeriod;p>=1;p--){
   parts+=renderPeriod(p);
   if(p>1)parts+=heading('FINE '+(p-1)+'° TEMPO');
  }
 }else parts+=renderPeriod(1);
 const unplaced=descending.filter(x=>periodNo(x.event)===0&&!inferredUnknownPlacement.get(x.event));
 const unplacedBlock=unplaced.length?
  '<div class="match-timeline-unplaced" data-timeline-unplaced-drop aria-label="Eventi senza minuto collocabile"><div class="mt-unplaced-label">MINUTO NON NOTO · TRASCINA PER ORDINARE</div>'+groupedRows(unplaced)+'</div>':'';
 return '<div class="match-timeline'+(adminEdit?' is-admin-editable':'')+'" aria-label="Cronologia eventi della partita">'+
  (tracked.length||recoveryByPeriod.size?parts:parts+'<div class="empty padded">Nessun evento registrato.</div>')+'</div>'+unplacedBlock;
}

function matchRules(m,comp){
 return {...(comp||{}),
  periods:Number(m?.periods_override||comp?.periods||2),
  minutes_per_period:Number(m?.minutes_per_period_override||comp?.minutes_per_period||40),
  rolling_substitutions:Boolean(m?.rolling_substitutions)};
}
function timelineEventEditor(){
 const edit=state.timelineEditor;if(!edit||state.identity?.role?.role!=='admin')return '';
 const {fixture:f,operational:m}=resolveMatch();if(!f)return '';
 const fixtureOnly=!m;
 const source=fixtureOnly?(state.fixtureEvents||[]):((state.matchData?.events)||[]);
 const ev=edit.eventId?source.find(x=>String(x.id)===String(edit.eventId)):null;
 if(edit.recovery&&ev)return '<div class="live-sheet-backdrop timeline-editor-backdrop" data-timeline-close><section class="live-event-sheet timeline-event-sheet" role="dialog" aria-modal="true"><div class="live-sheet-head"><h3>Recupero '+E(edit.period)+'° tempo</h3><button type="button" data-timeline-close>×</button></div><form data-timeline-recovery-form class="staff-form live-sheet-form"><label class="staff-field"><span>Minuti di recupero</span><input name="recovery" type="number" inputmode="numeric" min="0" max="30" required value="'+E(edit.minutes)+'"></label><div class="live-sheet-actions"><button type="button" class="staff-soft" data-timeline-close>Annulla</button><button type="submit" class="staff-submit">Salva modifiche</button></div></form></section></div>';
 const sideValue=ev?.team_side||ev?.side||(fixtureOnly?'home':'team');
 const rawMinute=ev?.minute??edit.minute??'';
 const stoppage=ev?.stoppage_minute??edit.stoppage??0;
 const rules=matchRules(m,competition(f.competition_id));
 const periodValue=ev?.payload?.period||(fixtureOnly&&rawMinute===''?'unknown':((Number(rawMinute)>=Number(rules.minutes_per_period||40))?'second_half':'first_half'));
 const finalWhistle=(m?(state.matchData?.events||[]):(state.fixtureEvents||[])).filter(e=>e.event_type==='period_end'&&e.validation_status!=='rejected').sort((a,b)=>(Number(b.minute)||0)-(Number(a.minute)||0))[0];
 const frozenFinalMinute=finalWhistle?.minute!=null?Number(finalWhistle.minute):Number(rules.minutes_per_period||40)*Number(rules.periods||2);
 // The editor always displays the minute within its period, whatever the stored origin.
 const cumulative=ev?cumulativeEventMinute(ev,rules):rawMinute;
 const relative=periodValue==='second_half'||periodValue==='extra'?periodRelativeMinute(cumulative,periodValue,rules):cumulative;
 const minute=periodValue==='post_match'?frozenFinalMinute:fixtureOnly?rawMinute:(relative??'');
 const people=state.data?.players||[];
 const playerOptions='<option value="">—</option>'+people.map(p=>'<option value="'+E(p.id)+'" '+(ev?.player_id===p.id?'selected':'')+'>'+E(matchPlayerLabel(p))+'</option>').join('');
 const secondaryOptions='<option value="">—</option>'+people.map(p=>'<option value="'+E(p.id)+'" '+(ev?.secondary_player_id===p.id?'selected':'')+'>'+E(matchPlayerLabel(p))+'</option>').join('');
 const types=[['goal','Gol'],['own_goal','Autogol'],['penalty_scored','Rigore segnato'],['penalty_missed','Rigore sbagliato'],['yellow_card','Giallo'],['blue_card','Blu'],['red_card','Rosso'],['substitution','Cambio'],['assist','Assist'],['other','Altro']];
 const sideOptions=fixtureOnly?[['home','Casa'],['away','Ospiti']]:[['team','Nostra squadra'],['opponent','Avversario']];
 const fixtureGoalCount=fixtureOnly?Math.max(0,Number(f.home_score)||0)+Math.max(0,Number(f.away_score)||0):0;
 const goalOrderValue=Number(ev?.payload?.goal_order)||0;
 const goalOrderField=fixtureOnly&&['goal','own_goal','penalty_scored'].includes(ev?.event_type||'goal')&&fixtureGoalCount?
  '<label class="staff-field"><span>Ordine gol</span><select name="goal_order"><option value="">Automatico</option>'+
   Array.from({length:fixtureGoalCount},(_,i)=>i+1).map(n=>'<option value="'+n+'" '+(goalOrderValue===n?'selected':'')+'>'+n+'° gol</option>').join('')+
  '</select><small>Usalo se il minuto non è noto ma conosci la successione.</small></label>':'';
 return '<div class="live-sheet-backdrop timeline-editor-backdrop" data-timeline-close><section class="live-event-sheet timeline-event-sheet" role="dialog" aria-modal="true" aria-label="'+(ev?'Modifica evento':'Aggiungi evento')+'">'+
  '<div class="live-sheet-handle"></div><div class="live-sheet-head"><div><small>TIMELINE</small><h3>'+(ev?'Modifica evento':'Aggiungi evento')+'</h3></div><button type="button" data-timeline-close aria-label="Chiudi">×</button></div>'+
  '<form data-timeline-event-form class="staff-form live-sheet-form" data-event-id="'+E(ev?.id||'')+'" data-fixture-only="'+fixtureOnly+'">'+
   '<div class="live-sheet-grid"><label class="staff-field"><span>Tipo</span><select name="event_type">'+types.map(([k,l])=>'<option value="'+k+'" '+((ev?.event_type||'goal')===k?'selected':'')+'>'+l+'</option>').join('')+'</select></label>'+
   '<label class="staff-field"><span>Squadra</span><select name="team_side">'+sideOptions.map(([k,l])=>'<option value="'+k+'" '+(sideValue===k?'selected':'')+'>'+l+'</option>').join('')+'</select></label>'+
   '<label class="staff-field"><span>Periodo</span><select name="period">'+(fixtureOnly?'<option value="unknown" '+(periodValue==='unknown'?'selected':'')+'>Non noto</option>':'')+'<option value="first_half" '+(periodValue==='first_half'?'selected':'')+'>1° tempo</option><option value="halftime" '+(periodValue==='halftime'?'selected':'')+'>Intervallo</option><option value="second_half" '+(periodValue==='second_half'?'selected':'')+'>2° tempo</option><option value="extra" '+(periodValue==='extra'?'selected':'')+'>Supplementari</option><option value="post_match" '+(periodValue==='post_match'?'selected':'')+'>Fine partita</option></select></label>'+
   '<label class="staff-field"><span>Minuto del tempo</span><input name="minute" inputmode="numeric" type="number" min="0" max="300" value="'+E(minute)+'"></label>'+
   '<label class="staff-field"><span>Recupero</span><input name="stoppage_minute" inputmode="numeric" type="number" min="0" max="30" value="'+E(stoppage)+'"></label>'+
   (!fixtureOnly?'<label class="staff-field"><span>Giocatore</span><select name="player_id">'+playerOptions+'</select></label><label class="staff-field"><span>Secondo giocatore</span><select name="secondary_player_id">'+secondaryOptions+'</select></label>':'')+
   goalOrderField+
   '</div>'+
   (!fixtureOnly?eventBaseMotivationMarkup(ev,ev?.event_type||'goal',sideValue):'')+
   '<label class="staff-field live-notes" data-event-note'+(['goal','own_goal','penalty_scored','penalty_goal','yellow_card','blue_card','red_card','second_yellow','substitution'].includes(ev?.event_type||'goal')?' hidden':'')+'><span>Note</span><input name="notes" maxlength="400" value="'+E(ev?.payload?.notes||ev?.notes||'')+'"></label>'+
   (!fixtureOnly?eventAdvancedMarkup(ev,ev?.event_type||'goal',sideValue):'')+
   '<div class="live-sheet-actions">'+
    (ev?'<button type="button" class="staff-danger" data-timeline-delete="'+E(ev.id)+'">Elimina</button>':'')+
    '<button type="button" class="staff-soft" data-timeline-close>Annulla</button><button type="submit" class="staff-submit">'+(ev?'Salva modifiche':'Aggiungi evento')+'</button></div>'+
  '</form></section></div>';
}
function match(){
 const {fixture:f,operational:m}=resolveMatch();if(!f)return '<section class="empty">Partita non disponibile.</section>';
 const data=state.matchData||{players:[],events:[],ratings:[],ratingMeans:[]};
 const comp=competition(f.competition_id);
 const rules=matchRules(m,comp);
 const people=id=>(state.data?.players||[]).find(p=>p.id===id);
 const playerName=id=>matchPlayerLabel(people(id));
 const activeEvents=(data.events||[]).filter(e=>e.validation_status!=='rejected');
 const pending=activeEvents.filter(e=>['proposed','community_confirmed','disputed'].includes(e.validation_status)).length;
 const adminTimeline=state.identity?.role?.role==='admin'&&state.scoreEditing;
 const timeline=m?matchEventTimeline(activeEvents,f,playerName,team(),rules,['admin','player'].includes(state.identity?.role?.role),m,adminTimeline):
  matchEventTimeline(state.fixtureEvents||[],f,playerName,team(),rules,false,null,adminTimeline);
 const extraMatch=!involvesTeam(f,team());
 const availableKits=collectionForClub(team()||{});
 const activeKit=availableKits[m?.match_kit_key]||availableKits.home||Object.values(availableKits)[0];
 const formation=m?overviewLineup(m,data,state.data?.players||[],state.data?.playerStats||[],comp,activeKit):
  '<div class="empty">Formazione non disponibile: partita senza tabellino operativo.</div>';
 const staffAccess=isStaff(staffContext());
 const matchIsLive=m?.status==='live'||f.status==='live';
 const kickoffMs=Date.parse(f.kickoff_at||'');
 const liveEntryOpen=matchIsLive||(m?.status==='scheduled'&&Number.isFinite(kickoffMs)&&Date.now()>=kickoffMs-5*60000);
 const canLiveContribute=Boolean(state.identity?.user)&&!extraMatch&&Boolean(m)&&liveEntryOpen;
 const tabs=extraMatch?[['info','Info'],['overview','Overview'],...(staffAccess?[['verification','Verifica / rettifica']]:[]) ]:[['info','Info'],...(mayEditCallups(staffContext())?[['callups','Disponibilità']]:[]),['ratings','Voti'],...(canLiveContribute?[['live','Live']]:[]),['overview','Overview'],['lineup','Formazione'],['events','Eventi'],...(staffAccess?[['verification','Verifica / rettifica'],['tactics','Tattica']]:[])];
 const requestedTab=state.matchTab==='summary'?'overview':state.matchTab;
 const mappedTab=requestedTab==='staff'?(staffAccess&&!extraMatch?'callups':'overview'):requestedTab;
 const selectedTab=tabs.some(([id])=>id===mappedTab)?mappedTab:'overview';
 const titleInfo=(label,value)=>value?'<span class="match-meta-item" title="'+E(label)+'"><small class="sr-only">'+E(label)+'</small><strong>'+E(value)+'</strong></span>':'';
 const {name:venue,address}=fixtureVenueDetails(f,fixtureHomeClub(f));
 const editor=false; // Modifica metadati esclusivamente nella scheda Info
 const field=(name,label,value)=>'<label class="extra-meta-field">'+label+'<input data-extra-field="'+name+'" aria-label="'+label+'" value="'+E(value??'')+'"></label>';
 const placeLink=address?'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(address):'';
 const matchMeta='<div class="match-header-footer-meta" aria-label="Dettagli partita">'+
  '<span class="match-footer-item match-footer-competition">'+ico('trophy',15)+'<strong>'+E((comp?.name||'—')+(f.round_no!=null?' · Giornata '+f.round_no:''))+'</strong></span>'+
  (placeLink?'<a class="match-footer-item match-footer-venue" target="_blank" rel="noopener noreferrer" href="'+E(placeLink)+'" title="Apri il luogo su Maps">'+ico('pin',15)+'<strong>'+E(venue||address||'—')+'</strong></a>':'<span class="match-footer-item match-footer-venue">'+ico('pin',15)+'<strong>'+E(venue||'—')+'</strong></span>')+
  '</div>';
 const scorers=matchScorerRows(activeEvents.filter(e=>['official','proposed','community_confirmed'].includes(e.validation_status)),f,team(),playerName,rules);
 const recordedGoals=(state.fixtureEvents||[]).filter(e=>e.validation_status!=='rejected'&&['goal','penalty_goal','penalty_scored','own_goal'].includes(e.event_type));
 const eventGoals=fixtureGoalsFromEvents(recordedGoals);
 const scoreMismatch=extraMatch&&hasScore(f)&&(eventGoals.home!==Number(f.home_score)||eventGoals.away!==Number(f.away_score));
 const officialHome=Number.isInteger(f.home_score)?Number(f.home_score):0,officialAway=Number.isInteger(f.away_score)?Number(f.away_score):0;
 const pendingGoals=activeEvents.filter(e=>['proposed','community_confirmed'].includes(e.validation_status)&&e.payload?.count_score!==false&&['goal','penalty_goal','penalty_scored','own_goal'].includes(e.event_type));
 const proposedScore=pendingGoals.reduce((score,e)=>{
  let home=(m?.home_away==='home'&&e.team_side==='team')||(m?.home_away==='away'&&e.team_side==='opponent');
  if(e.event_type==='own_goal')home=!home;
  if(home)score.home++;else score.away++;
  return score;
 },{home:officialHome,away:officialAway});
 const hasProposedScore=Boolean(liveEntryOpen&&pendingGoals.length);
 const scoreText=hasProposedScore?
  E(proposedScore.home)+' <span class="match-score-separator" aria-hidden="true">-</span> '+E(proposedScore.away):
  hasScore(f)?E(f.home_score)+' <span class="match-score-separator" aria-hidden="true">-</span> '+E(f.away_score):'<span class="vs">VS</span>';
 const provisionalResult=Boolean(m&&f.status==='finished'&&m.result_review_status!=='confirmed');
 const editableScore=state.identity?.role?.role==='admin';
 const scoreAttention=liveEntryOpen||provisionalResult;
 const scoreInner=scoreAttention?'<span class="match-score-trigger '+(hasProposedScore?'score-proposed':'score-pending')+'">'+scoreText+((hasProposedScore||provisionalResult)?'<small class="match-proposed-label">PROVVISORIO</small>':'')+'</span>':scoreText;
 const headerScore=editableScore?'<button type="button" class="match-score-edit-toggle'+(state.scoreEditing?' is-editing':'')+'" data-score-edit aria-pressed="'+state.scoreEditing+'" title="'+(state.scoreEditing?'Esci dalla modifica eventi':'Modifica eventi')+'">'+scoreInner+'</button>':scoreInner;
 const livePeriodLabel=m?.live_period==='halftime'?'Intervallo':m?.live_period==='penalties'?'Rigori':
  (m?.status==='live'?(Math.max(1,Number(m?.live_period_no||1))+'° tempo'):'');
 const liveRecovery=(m?.status==='live'&&Number(m?.live_recovery_period_no)===Math.max(1,Number(m?.live_period_no||1)))?Number(m?.live_recovery_minutes||0):0;
 const liveClockBase=Number(m?.live_clock_seconds||0),liveClockAnchor=Date.parse(m?.live_clock_anchor||'');
 const liveClockNow=Math.max(0,liveClockBase+(m?.live_clock_running&&Number.isFinite(liveClockAnchor)?Math.floor((Date.now()-liveClockAnchor)/1000):0));
 const liveClockText=String(Math.floor(liveClockNow/60)).padStart(2,'0')+':'+String(liveClockNow%60).padStart(2,'0');
 if(m?.id&&state.matchData){
  const value=weightedTeamRating({match:m,matchPlayers:data.players||[],events:data.events||[],ratings:data.ratings||[],competition:rules});
  teamRatingCache.set(String(m.id),Number.isFinite(value)?value:null);
 }
 const weighted=weightedScoreBadge(m?.id);
 const homeWeighted=f.home_team_id===team()?.id?weighted:'';
 const awayWeighted=f.away_team_id===team()?.id?weighted:'';
 const headerTimer=m&&m.status==='live'?
  (m.live_period==='halftime'?
   '<div class="match-header-live-clock match-header-interval"><small>Intervallo</small></div>':
   '<div class="match-header-live-clock"><strong data-staff-clock data-seconds="'+Number(m.live_clock_seconds||0)+'" data-anchor="'+E(m.live_clock_anchor||'')+'" data-running="'+Boolean(m.live_clock_running)+'" data-match="'+E(m.id)+'" data-blue-min="'+Number(comp?.discipline_rules?.blue_duration_minutes||0)+'" data-period-len="'+Number(rules?.minutes_per_period||0)+'" data-period-no="'+Math.max(1,Number(m.live_period_no||1))+'">'+E(liveClockText)+'</strong>'+
   '<small data-staff-period-label data-base-label="'+E(livePeriodLabel)+'" data-recovery="'+E(liveRecovery)+'">'+E(livePeriodLabel)+'</small></div>'):'';
 const compactHeader='<div class="match-compact-bar glass'+(matchIsLive?' is-live':'')+'" aria-hidden="true">'+
  (matchIsLive?'':('<div class="match-compact-club match-compact-home">'+teamCrestWithWeighted(f.home_team,'sm',{team_id:f.home_team_id,opponent_id:f.home_opponent_id},homeWeighted,'home')+
  teamNameWithWeighted(f.home_team)+'</div>'))+
  '<div class="match-compact-center"><b class="match-compact-score">'+headerScore+'</b>'+headerTimer+'</div>'+
  (matchIsLive?'':('<div class="match-compact-club match-compact-away">'+teamNameWithWeighted(f.away_team)+
  teamCrestWithWeighted(f.away_team,'sm',{team_id:f.away_team_id,opponent_id:f.away_opponent_id},awayWeighted,'away')+'</div>'))+'</div>';
 const statusEditor=editor?'<select data-extra-status aria-label="Stato partita">'+[['scheduled','Programmato'],['live','Live'],['finished','Finale'],['postponed','Rinviata'],['suspended','Sospesa'],['cancelled','Annullata']].map(([key,text])=>'<option value="'+key+'"'+(f.status===key?' selected':'')+'>'+text+'</option>').join('')+'</select>':null;
 const testNotice=f.is_test?'<div class="match-test-banner"><strong>TEST PRIVATO</strong> · solo tuo · '+E(rules.periods)+'×'+E(rules.minutes_per_period)+"'"+' · cambi '+(rules.rolling_substitutions?'rotanti':'non rotanti')+' · escluso da classifiche e statistiche</div>':'';
 const header=testNotice+'<div class="match-detail-head glass">'+
  '<div class="match-expanded">'+
  '<div class="match-detail-score"><div class="match-header-team match-header-team-home">'+teamCrestWithWeighted(f.home_team,'xl',{team_id:f.home_team_id,opponent_id:f.home_opponent_id},homeWeighted,'home')+
  teamNameWithWeighted(f.home_team)+renderMatchScorers(scorers,'home',E)+'</div>'+
  '<div class="match-big-score"><div class="match-score-datetime">'+E(shortDate(f.kickoff_at))+' '+E(time(f.kickoff_at))+'</div><div class="match-score-status">'+(statusEditor||status(f))+'</div><b>'+headerScore+'</b>'+headerTimer+'</div>'+
  '<div class="match-header-team match-header-team-away">'+teamCrestWithWeighted(f.away_team,'xl',{team_id:f.away_team_id,opponent_id:f.away_opponent_id},awayWeighted,'away')+
  teamNameWithWeighted(f.away_team)+renderMatchScorers(scorers,'away',E)+'</div></div>'+matchMeta+'</div>'+
  '</div>';
 const resultStatus=f.status==='finished'&&m?(m.result_review_status==='confirmed'?'Risultato confermato':'Risultato in attesa di conferma'):'';
 const notice=(pending?'<p class="data-warning">'+pending+' eventi ancora da ufficializzare.</p>':'')+
  (resultStatus&&selectedTab==='info'?'<p class="staff-help">'+E(resultStatus)+'</p>':'');
 const canEditInfo=state.identity?.role?.role==='admin';
 const infoField=(key,label,value)=>'<label class="staff-field"><span>'+label+'</span><input data-extra-field="'+key+'" aria-label="'+label+'" value="'+E(value??'')+'" '+(canEditInfo?'':'disabled')+'></label>';
 const kitSelect=staffAccess&&!extraMatch&&m?'<div class="match-kit-chooser"><span>Maglia utilizzata</span><div class="match-kit-grid">'+
  Object.entries(availableKits).map(([key,kit],i)=>'<button type="button" class="match-kit-choice" data-match-kit-choice="'+E(key)+'" aria-pressed="'+((m.match_kit_key||Object.keys(availableKits)[0])===key)+'">'+
   shirtSvg(kit,'matchkit-'+i,false)+'<strong>'+E(kit.name||key)+'</strong></button>').join('')+
  '</div><p class="match-kit-caption">La scelta viene salvata per questa partita e utilizzata sul campo nelle schede Formazione e Overview.</p></div>':'';
 const reviewAction=canEditInfo&&m&&f.status==='finished'&&m.status==='finished'&&!extraMatch?
  (m.result_review_status==='confirmed'?'<div class="match-result-decision"><strong>Risultato ufficiale confermato</strong><button type="button" class="staff-soft" data-staff-action="review-result-reopen">Riapri verifica</button></div>':
  '<div class="match-result-decision"><strong>Risultato in attesa di conferma</strong>'+(pending?'<small>Prima ufficializza i '+pending+' eventi in sospeso dalla scheda Eventi.</small>':'')+
  '<button type="button" class="staff-submit" data-staff-action="review-result-confirm"'+(pending?' disabled title="Ufficializza prima gli eventi"':'')+'>Conferma risultato</button></div>'):'';
 const csiCode=String(f.match_code||'').trim();
 const csiUrl=String(f.source_url||'').trim();
 const validCsiUrl=/^https:\/\/live\.centrosportivoitaliano\.it\/26\/Calcio-a-11\/Veneto\/Padova\/PC11BD[0-9]+\/(?:\?[^"'<>\s]*)?$/.test(csiUrl);
 const csiReference=(csiCode||validCsiUrl)?'<div class="match-csi-reference" aria-label="Riferimento CSI">'+
  '<div class="staff-form-grid"><div class="staff-field"><span>Codice riferimento CSI</span><strong>'+E(csiCode||'Non disponibile')+'</strong></div>'+
  '<div class="staff-field"><span>Partita sul sito CSI</span>'+(validCsiUrl?'<a href="'+E(csiUrl)+'" target="_blank" rel="noopener noreferrer" class="staff-soft">Apri match CSI ↗</a>':'<span>Link non disponibile</span>')+'</div></div></div>':'';
 const pastPredictionSummary=f.status==='finished'&&!f.is_test?
  '<section class="match-past-prediction" data-past-prediction="'+E(f.id)+'"><span class="loader"></span><span>Recupero pronostico pre-partita…</span></section>':'';
 const infoContent='<div class="match-info-editor">'+csiReference+reviewAction+pastPredictionSummary+
  '<div class="staff-form-grid">'+infoField('kickoff_at','Data e ora',f.kickoff_at?new Date(f.kickoff_at).toISOString().slice(0,16):'')+
  (canEditInfo?'<label class="staff-field"><span>Campo censito</span><select data-extra-venue aria-label="Campo censito"><option value="">Seleziona un campo</option>'+ (state.base?.venues||[]).map(v=>'<option value="'+E(v.id)+'"'+(v.name===(f.venue_name||venue)?' selected':'')+'>'+E([v.name,v.city,v.address_line].filter(Boolean).join(' · '))+'</option>').join('')+'</select></label>':'')+
  infoField('venue_name','Campo',f.venue_name||venue)+infoField('venue_address','Indirizzo',f.venue_address||address)+
  (canEditInfo?'<label class="staff-field"><span>Stato</span><select data-extra-status>'+[['scheduled','Programmato'],['live','Live'],['finished','Finale'],['postponed','Rinviata'],['suspended','Sospesa'],['cancelled','Annullata']].map(([key,name])=>'<option value="'+key+'"'+(f.status===key?' selected':'')+'>'+name+'</option>').join('')+'</select></label>':'')+
  kitSelect+'</div></div>';
 let body='';
 if(selectedTab==='info')body=infoContent;
 else if((staffAccess||selectedTab==='live'||(selectedTab==='callups'&&mayEditCallups(staffContext())))&&['live','callups','tactics'].includes(selectedTab))body=staffMatchSection(staffContext(),f,m,selectedTab);
 else if(selectedTab==='events')body=staffAccess&&!extraMatch?staffMatchSection(staffContext(),f,m,'events'):'<div class="inner-card"><h3>Cronologia eventi</h3>'+timeline+'</div>';
 else if(selectedTab==='verification')body=staffAccess?staffMatchSection(staffContext(),f,m,'verification'):'<div class="empty">Verifica riservata allo staff.</div>';
 else if(selectedTab==='lineup')body=m&&(isStaff(staffContext())||(mayEditCallups(staffContext())&&m.status==='scheduled'))?matchLineup(staffContext(),m):'<div class="inner-card">'+formation+'</div>';
 else if(selectedTab==='ratings')body=votesPanel({match:m,data,people:state.data?.players||[],userId:state.identity.user,loggedIn:hasSession(),escape:E,competition:comp,kit:activeKit});
 else {
  const prediction=preMatchPredictionContainer(f,E);
  const preMatch=['scheduled','postponed'].includes(String(f.status||''))&&!extraMatch;
  if(preMatch){const isCaselleMatch=involvesTeam(f,team());body='<div class="prematch-story" data-prematch-story><nav class="prematch-story-nav" aria-label="Sezioni prepartita"><button type="button" data-story-prev aria-label="Precedente">‹</button><span data-story-counter>1 / '+(isCaselleMatch?'5':'4')+'</span><button type="button" data-story-next aria-label="Successiva">›</button></nav>'+
   '<div class="prematch-story-track" data-story-track>'+
   '<section class="prematch-story-slide" data-story-slide="0" aria-label="Pronostico">'+prediction+'</section>'+
   '<section class="prematch-story-slide" data-story-slide="1" aria-label="Numeri delle squadre"><div data-story-numbers class="glass prematch-story-content"><div class="prematch-loading">Numeri delle squadre…</div></div></section>'+
   '<section class="prematch-story-slide" data-story-slide="2" aria-label="Focus"><div data-story-focus class="glass prematch-story-content"><div class="prematch-loading">Focus della gara…</div></div></section>'+
   (isCaselleMatch?'<section class="prematch-story-slide" data-story-slide="3" aria-label="Formazione"><aside class="glass prematch-lineup-panel" data-prematch-lineup="'+E(f.id)+'"><div class="prematch-loading">Calcolo formazione ipotetica…</div></aside></section>':'')+
   '<section class="prematch-story-slide" data-story-slide="4" aria-label="Timeline prevista"><div class="glass prematch-story-content" data-story-simulation><div class="prematch-loading">Simulazione della gara…</div></div></section></div>'+
   '<div class="prematch-story-dots" role="group" aria-label="Sezioni">'+(isCaselleMatch?['Pronostico','Statistiche','Punti chiave','Formazione','Timeline']:['Pronostico','Statistiche','Punti chiave','Timeline']).map((label,i)=>'<button type="button" data-story-to="'+i+'" aria-label="'+label+'" aria-current="'+(i===0?'true':'false')+'">'+label+'</button>').join('')+'</div></div>';}
  else body=postmatchAIContainer(f.id,f.status==='finished',hasSession())+prediction+(extraMatch?'<div class="inner-card match-overview-events"><h3>Eventi</h3>'+timeline+'</div>':'<div class="match-overview-grid"><div class="inner-card match-overview-events"><h3>Eventi</h3>'+timeline+
   '</div><div class="inner-card match-overview-formation">'+formation+'</div></div>');
 }
 return '<div class="match-header-sentinel" aria-hidden="true"></div>'+header+compactHeader+'<section class="glass panel detail-panel"><div class="tab-scroll" role="tablist" aria-label="Dettaglio partita">'+
  tabs.map(([id,label])=>'<button role="tab" aria-selected="'+(selectedTab===id)+'" data-tab="'+id+
   '" class="'+(selectedTab===id?'active':'')+'">'+label+'</button>').join('')+
  '</div><div class="match-tab-body">'+notice+body+(selectedTab==='lineup'?
  tacticalHistory(data.tacticalChanges||[],state.data?.players||[]):'')+'</div></section>'+timelineEventEditor();
}
function clubScreen(){return clubPage({team:team(),seasons:state.base.seasons,season:state.season,opponents:state.base.opponents,E,crest:club,heading,ico})}
function settings(){
 const season=state.base.seasons.find(s=>s.id===state.season);
 return heading('IL TUO ACCOUNT','Area personale','Il tuo profilo, le credenziali e la stagione attiva.')+
  profilePanel(state.identity,season?.name)+
  (hasSession()?'<div class="account-signout"><button type="button" class="soft-btn" data-action="logout">Esci dall’account</button></div>':'');
}
function overlay(){
 if(!state.overlay)return '';
 if(state.overlay==='login')return `<div class="overlay" data-dismiss><section class="overlay-card" role="dialog" aria-modal="true" aria-label="Accedi"><button class="close-overlay" data-action="close" aria-label="Chiudi">${ico('close')}</button><span class="eyebrow">AREA RISERVATA</span><h2>Bentornato in squadra.</h2><p>Accedi con le credenziali già configurate. Se sei un giocatore non ancora registrato, inserisci <b>nome.cognome</b> e scegli una password: il profilo verrà creato e collegato automaticamente.</p><form id="login-form"><label>Username<input name="username" autocomplete="username" required placeholder="Il tuo username"></label><label>Password<input name="password" type="password" autocomplete="current-password" required placeholder="••••••••"></label><div id="login-error" class="form-error" aria-live="polite"></div><button type="submit" class="primary-btn">Accedi ${ico('arrow',17)}</button><button type="button" data-account-recover class="account-recover">Password dimenticata?</button></form></section></div>`;
 if(state.overlay==='menu')return `<div class="overlay" data-dismiss><section class="overlay-card menu-sheet" role="dialog" aria-modal="true" aria-label="Menu"><button class="close-overlay" data-action="close" aria-label="Chiudi">${ico('close')}</button><h2>Esplora Team Manager</h2><label class="season-box dark"><span>Stagione</span><select data-season>${state.base.seasons.map(s=>`<option value="${E(s.id)}" ${s.id===state.season?'selected':''}>${E(s.name)}</option>`).join('')}</select></label>${nav.map(([id,ic,l])=>`<button class="menu-link" data-page="${id}">${ico(ic)} ${l} ${ico('chevron',16)}</button>`).join('')}<button class="menu-link" data-page="club">${ico('settings')} Squadra e avversarie ${ico('chevron',16)}</button>${isStaff(staffContext())?`<button class="menu-link" data-page="admin">${ico('settings')} Amministrazione ${ico('chevron',16)}</button>`:''}<button class="menu-link" data-page="account">${ico('user')} Profilo ${ico('chevron',16)}</button></section></div>`;
 if(state.overlay==='new-test-match'){
  const opponents=(state.base?.opponents||[]).slice().sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'it'));
  const now=new Date(Date.now()+5*60000),local=new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,16);
  return `<div class="overlay" data-dismiss><section class="overlay-card calendar-new-sheet" role="dialog" aria-modal="true" aria-label="Nuova amichevole o test"><button class="close-overlay" data-action="close" aria-label="Chiudi">${ico('close')}</button><span class="eyebrow">CALENDARIO</span><h2>Nuova amichevole / test</h2><p>Partita privata visibile solo al tuo account e esclusa dalle statistiche ufficiali.</p><form id="private-match-form" class="calendar-new-form"><label>Avversaria<select name="opponent_id" required><option value="">Seleziona</option>${opponents.map(o=>`<option value="${E(o.id)}">${E(o.name)}</option>`).join('')}</select></label><label>Casa / trasferta<select name="home_away"><option value="home">Casa</option><option value="away">Trasferta</option></select></label><label>Data e ora inizio<input name="kickoff_at" type="datetime-local" value="${E(local)}" required></label><label>Luogo<input name="venue_name" placeholder="Campo / impianto"></label><div class="calendar-rule-grid"><label>Numero tempi<input name="periods" type="number" min="1" max="6" value="2" required></label><label>Durata per tempo<input name="minutes_per_period" type="number" min="1" max="120" value="40" required></label></div><label class="staff-check calendar-rolling"><input type="checkbox" name="rolling_substitutions"> Cambi rotanti <small>un giocatore uscito può rientrare</small></label><div id="private-match-error" class="form-error" aria-live="polite"></div><button type="submit" class="primary-btn">Crea partita ${ico('arrow',17)}</button></form></section></div>`;
 }
 return '';
}
// The expanded header keeps its natural size. Its separate compact sibling is
// sticky but occupies ZERO additional flow height (cancelled by CSS margins).
// Only compositor-friendly opacity and transform change while scrolling: resizing
// the sticky header on each scroll frame caused reflow and scroll-anchor jitter.
let matchHeaderFrame=0;
let matchHeaderLastElement=null;
let matchHeaderLastProgress=-1;
function paintMatchHeaderCompact(){
 if(state.page!=='match')return;
 const head=document.querySelector('.match-detail-head');
 const compact=document.querySelector('.match-compact-bar');
 const expanded=head?.querySelector('.match-expanded');
 const topbar=document.querySelector('.topbar');
 if(!head||!compact||!expanded||!topbar)return;
 const top=Math.ceil(topbar.getBoundingClientRect().bottom);
 const mobile=window.innerWidth<=650;
 const compactHeight=mobile?64:74;
 const range=mobile?120:170;
 const sentinel=document.querySelector('.match-header-sentinel');
 const sentinelTop=(sentinel||head).getBoundingClientRect().top;
 // Progress starts strictly at 0 while the match header is at its natural top.
 // It then follows the actual amount scrolled past the header sentinel.
 // The former bottom-based formula could already produce a positive value at
 // scrollTop=0 when the expanded header was shorter than the transition range.
 const scrolledPast=Math.max(0,top-sentinelTop);
 const raw=Math.max(0,Math.min(1,scrolledPast/range));
 const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const progress=reduced?(raw>=0.5?1:0):raw;
 // Top offset and compact size change on resize only, not during normal scroll.
 if(compact.dataset.dock!==String(top)){
  compact.style.setProperty('--match-sticky-top',top+'px');
  compact.dataset.dock=String(top);
 }
 if(compact.dataset.size!==String(compactHeight)){
  compact.style.setProperty('--match-compact-height',compactHeight+'px');
  compact.dataset.size=String(compactHeight);
 }
 if(matchHeaderLastElement===compact&&Math.abs(matchHeaderLastProgress-progress)<0.003)return;
 matchHeaderLastElement=compact;
 matchHeaderLastProgress=progress;
 compact.style.opacity=progress.toFixed(3);
 expanded.style.opacity=(1-progress).toFixed(3);
 compact.style.transform=reduced?'none':
  'translate3d(0,'+(10*(1-progress)).toFixed(2)+'px,0) scale('+(0.985+0.015*progress).toFixed(4)+')';
 expanded.style.transform=reduced?'none':
  'translate3d(0,'+(-10*progress).toFixed(2)+'px,0)';
}
function syncMatchHeaderCompact(){
 if(state.page!=='match'||matchHeaderFrame)return;
 matchHeaderFrame=window.requestAnimationFrame(()=>{
  matchHeaderFrame=0;
  paintMatchHeaderCompact();
 });
}
function sizeClubEditor(){
 const el=document.querySelector('.staff-editor-club');
 if(!el)return;
 if(window.matchMedia('(max-width:760px)').matches){
  el.style.removeProperty('--club-editor-height');return;
 }
 const rect=el.getBoundingClientRect();
 // Reserve the visible part of the viewport, regardless of header and tab height.
 const view=window.visualViewport?.height||window.innerHeight;
 const remaining=Math.max(290,Math.round(view-Math.max(0,rect.top)-14));
 el.style.setProperty('--club-editor-height',remaining+'px');
}
function render(){
 if(!state.base)return;
 const previousHomeScroll=state.page==='home'?Array.from(document.querySelectorAll('.home-feature>.feature-primary,.home-feature>.home-side-stack'),column=>column.scrollTop):[];
 const section={home,competitions,calendar,roster,stats,match,player,club:clubScreen,admin,account:settings}[state.page]||home;
 document.body.dataset.page=state.page;
 document.body.dataset.theme=state.theme;
 document.body.dataset.logoShape=['circle','rounded','square'].includes(state.base.team?.logo_shape)?state.base.team.logo_shape:'rounded';
 document.body.dataset.live=liveFixture()?'true':'false';
 document.body.dataset.currentMatchLive=currentMatchIsLive()?'true':'false';
 document.body.dataset.matchHeaderMode=currentMatchIsLive()?'live-compact':'default';
 $('#app').innerHTML=`<div class="ambient ambient-a"></div><div class="ambient ambient-b"></div><div class="shell">${sidebar()}<div class="workspace">${header()}${currentMatchIsLive()?'':liveScoreHeader()}<main class="content" id="main">${state.loading?`<div class="loading-state"><div class="loader"></div>Caricamento dati stagione…</div>`:section()}${!state.loading&&Object.keys(state.data?.errors||{}).length?`<div class="data-warning">Alcune sezioni non sono accessibili al profilo attuale: ${E(Object.keys(state.data.errors).join(', '))}.</div>`:''}</main><footer class="footer">TEAM MANAGER <span>·</span> Dati sportivi da Supabase <span>·</span> ${E(state.base.seasons.find(s=>s.id===state.season)?.name||'')}</footer></div></div>${mobileNav()}<div id="modal-layer">${overlay()}</div><div id="toast" role="status" aria-live="polite"></div>`;
 if(state.page==='admin'&&!state.loading)mountRosterRoleMatrix(staffContext());
 if(state.page==='home'&&previousHomeScroll.length===2){
  document.querySelectorAll('.home-feature>.feature-primary,.home-feature>.home-side-stack').forEach((column,index)=>{column.scrollTop=previousHomeScroll[index]||0});
 }
 if(state.page==='competitions'&&!state.loading){const scroller=document.querySelector('[data-rounds-scroll]');const focus=scroller?.querySelector('[data-round-focus]');if(scroller&&focus){const next=scroller.querySelector('[data-round-next]');const bounds=scroller.getBoundingClientRect();const first=focus.getBoundingClientRect();const last=(next||focus).getBoundingClientRect();const top=first.top-bounds.top+scroller.scrollTop;const visibleHeight=last.bottom-first.top+12;scroller.style.height=Math.ceil(visibleHeight)+'px';scroller.scrollTop=Math.max(0,top);}}
 if(state.page==='admin'&&!state.loading)sizeClubEditor();
 if(state.page==='match'&&!state.loading){paintMatchHeaderCompact();requestAnimationFrame(()=>requestAnimationFrame(centerVotePickers))}
 if(state.page==='home'&&!state.loading){void hydrateHomeRatings();void hydrateHomeTeamRatings();void hydrateHomeTeamTimeline();}if(state.page==='match'&&!state.loading){void hydrateMatchTeamRating();void hydrateMatchPrediction();void hydratePastPredictionSummary();}
 manageCarousel();manageLivePolling();if(hasSession())syncNotificationBell(staffContext());maybeRequirePasswordChange(state.identity);if(state.page==='stats'&&!state.loading)fillAnalytics();if(state.page==='player'&&!state.loading&&state.player){initPlayerIntelligence();void hydratePlayerOverviewRatings(state.season,state.player,row=>timelineOpponent(row));}if(state.page==='competitions'&&!state.loading)void hydrateProjection();paintLineupPitch();paintCallups();if(state.page==='match'&&!state.loading)startStaffClock(isStaff(staffContext())?staffContext():null);
}
function centerVotePickers(){
 document.querySelectorAll('[data-vote-picker]').forEach(picker=>{
  const target=picker.querySelector('.vote-picker-option.active')||picker.querySelector('[data-vote-focus="true"]');
  if(!target)return;
  const pickerRect=picker.getBoundingClientRect(),targetRect=target.getBoundingClientRect();
  const left=picker.scrollLeft+(targetRect.left-pickerRect.left)-(picker.clientWidth-targetRect.width)/2;
  picker.scrollLeft=Math.max(0,left);
 });
}
function toast(message){const el=$('#toast');if(!el)return;el.textContent=message;el.classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('visible'),3500)}
function stepPlayer(direction){
 if(state.page!=='player'||!state.player)return;
 const nav=playerNavigation(state.data?.players||[],state.data?.roster||[],state.player);
 const target=direction<0?nav.previous:direction>0?nav.next:null;
 if(!target)return;
 state.player=target.id;
 navigate('player');
}
function navigate(page){
 if(page==='admin'&&!isStaff(staffContext()))page='home';
 state.page=page;state.overlay=null;state.slide=0;if(page==='calendar')state.comp=null;
 history.replaceState(null,'',page==='match'&&state.match?matchRoute(state.match):'#'+page);
 render();window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
}
function changeSlide(nextIndex){const a=carouselFixtures();if(!a.length)return;state.slide=(nextIndex+a.length)%a.length;const slot=document.querySelector('[data-home-hero]');if(state.page==='home'&&slot){slot.innerHTML=hero();paintTeamWeightedRatings();return}render()}
let gesture=null;
document.addEventListener('touchstart',e=>{if(e.target.closest('.hero-panel'))gesture={x:e.changedTouches[0].clientX,y:e.changedTouches[0].clientY}},{passive:true});
document.addEventListener('touchend',e=>{if(!gesture||!e.target.closest('.hero-panel')){gesture=null;return}const dx=e.changedTouches[0].clientX-gesture.x,dy=e.changedTouches[0].clientY-gesture.y;gesture=null;if(Math.abs(dx)>54&&Math.abs(dx)>Math.abs(dy)*1.3)changeSlide(state.slide+(dx<0?1:-1))},{passive:true});
function manageCarousel(){
 clearInterval(carouselTimer);if(state.page!=='home'||state.loading||document.hidden||state.overlay)return;
 if(carouselFixtures().length<2||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 carouselTimer=setInterval(()=>{if(!document.hidden&&!state.overlay&&state.page==='home')changeSlide(state.slide+1)},CAROUSEL_INTERVAL);
}
async function switchSeason(id){
 if(!state.base.seasons.some(x=>x.id===id))return;
 const loadId=++state.loadId;state.season=id;state.comp=null;state.match=null;state.player=null;state.slide=0;predictionEventCache=null;state.loading=true;render();
 try{
  const data=await loadSeason(id,isStaff(staffContext()),state.identity?.role?.role==='admin');
  if(loadId!==state.loadId)return;
  const matches=(data.matches||[]).filter(m=>!m.is_test&&m.status==='finished'),ids=matches.map(m=>m.id).filter(Boolean);
  const fixtureIds=(data.fixtures||[]).filter(f=>f.status==='finished'&&!f.is_test).map(f=>f.id).filter(Boolean);
  const encoded=ids.map(encodeURIComponent).join(',');
  const [eventResult,playerResult,rawPredictions,seasonRatings]=await Promise.all([
   ids.length?get('app_match_events','select=match_id,event_type,minute,stoppage_minute,team_side,player_id,secondary_player_id,validation_status,payload,created_at&match_id=in.('+encoded+')&limit=3000').then(rows=>({rows,loaded:true})).catch(()=>({rows:[],loaded:false})):Promise.resolve({rows:[],loaded:true}),
   ids.length?get('app_match_players','select=match_id,player_id,started,selection_status,minutes_played&match_id=in.('+encoded+')&limit=3000').then(rows=>({rows,loaded:true})).catch(()=>({rows:[],loaded:false})):Promise.resolve({rows:[],loaded:true}),
   fixtureIds.length?get('app_match_prediction_snapshots','select=fixture_id,calculated_at,model&fixture_id=in.('+fixtureIds.map(encodeURIComponent).join(',')+')&limit=500').catch(()=>[]):Promise.resolve([]),
   ids.length?get('app_match_ratings','select=match_id,player_id,rating&match_id=in.('+encoded+')&limit=10000').catch(()=>[]):Promise.resolve([])
  ]);
  data.seasonRatings=seasonRatings;
  data.mvp=matchMvpAwards(matches,seasonRatings);
  const events=eventResult.rows,matchPlayers=playerResult.rows;
  const calculatedPlayers=await get('app_match_player_calculated','select=match_id,player_id,appeared,started,subentered,minutes,goals_for_on,goals_against_on,plus_minus,score_coverage&season_id=eq.'+encodeURIComponent(id)+'&limit=5000').catch(()=>[]);
  data.calculatedPlayers=calculatedPlayers;
  const [goalImpacts,ratingInsights]=await Promise.all([
   get('app_player_goal_impact','select=*&season_id=eq.'+encodeURIComponent(id)+'&limit=1000').catch(()=>[]),
   get('app_player_rating_insights','select=*&season_id=eq.'+encodeURIComponent(id)+'&limit=1000').catch(()=>[])
  ]);
  const comebackLeads=await get('app_player_comeback_leads','select=*&season_id=eq.'+encodeURIComponent(id)+'&limit=1000').catch(()=>[]);
  const comebackByPlayer=new Map(comebackLeads.map(r=>[String(r.player_id),r]));
  data.goalImpacts=goalImpacts.map(row=>({...row,comeback_go_ahead_goals:comebackByPlayer.get(String(row.player_id))?.comeback_go_ahead_goals??0}));
  data.playerComparisons=await get('app_player_numeri','select=*&season_id=eq.'+encodeURIComponent(id)+'&limit=1000').catch(()=>[]);
  data.matchFlows=await get('app_match_flow_numbers','select=*&season_id=eq.'+encodeURIComponent(id)+'&limit=1000').catch(()=>[]);
  data.flowPhases=await get('app_match_flow_phases','select=*&season_id=eq.'+encodeURIComponent(id)+'&limit=1000').catch(()=>[]);
  data.flowEventContexts=await get('app_match_flow_event_context','select=*&season_id=eq.'+encodeURIComponent(id)+'&limit=3000').catch(()=>[]);
  data.opponentFlows=await get('app_fixture_tournament_flow','select=*&season_id=eq.'+encodeURIComponent(id)+'&limit=2000').catch(()=>[]);
  data.teamComparisons=await get('app_tournament_team_flow','select=*&season_id=eq.'+encodeURIComponent(id)+'&limit=1000').catch(()=>[]);
  data.fixtureStatEvents=fixtureIds.length?await get('app_match_events','select=fixture_id,match_id,event_type,team_side,minute,stoppage_minute,payload,source_raw,validation_status&fixture_id=in.('+fixtureIds.map(encodeURIComponent).join(',')+')&limit=5000').catch(()=>[]):[];
  data.ratingInsights=ratingInsights;
  data.predictionSnapshots=rawPredictions.map(row=>({
   fixture_id:row.fixture_id,generated_at:row.calculated_at,
   home_probability:row.model?.probabilities?.home,draw_probability:row.model?.probabilities?.draw,
   away_probability:row.model?.probabilities?.away
  }));
  const facts=reconcilePlayerSeasonFacts({playerStats:data.playerStats||[],matches,matchPlayers,events,
   competitions:data.competitions||[],eventsLoaded:eventResult.loaded,playersLoaded:playerResult.loaded});
  data.playerStats=facts.stats;
  data.playerSeasonFacts=facts;
  verifiedEventCache={season:id,events,matchPlayers,complete:facts.complete};
  if(loadId!==state.loadId)return;
  state.data=data;state.loading=false;sessionStorage.setItem('tm_next_season',id);render();
 }
 catch(e){state.loading=false;render();toast('Dati non disponibili: '+e.message)}
}
async function refreshMvpRatings(matchId){
 if(!state.data||!state.season||!matchId)return;
 const rows=await get('app_match_ratings','select=match_id,player_id,rating&match_id=eq.'+encodeURIComponent(matchId)+'&limit=10000');
 state.data.seasonRatings=[...(state.data.seasonRatings||[]).filter(x=>String(x.match_id)!==String(matchId)),...rows];
 state.data.mvp=matchMvpAwards((state.data.matches||[]).filter(m=>!m.is_test&&m.status==='finished'),state.data.seasonRatings);
}
async function openMatch(id,origin){
 if(!fixtures().some(x=>x.id===id))return;
 if(origin!==undefined)state.matchOrigin=origin;
 state.match=id;state.matchTab='overview';state.scoreEditing=false;state.timelineEditor=null;state.matchData=null;state.fixtureEvents=[];navigate('match');
 const matched=resolveMatch().operational;
 const [op,fx]=await Promise.allSettled([matched?loadMatchInfo(matched.id):Promise.resolve(null),loadFixtureEvents(id)]);
 if(state.match!==id)return;
 if(op.status==='fulfilled'){state.matchData=op.value;if(Object.keys(op.value?.errors||{}).length)toast('Dati del tabellino non caricati: '+Object.keys(op.value.errors).join(', '))}
 else toast('Tabellino non caricato: '+op.reason.message);
 if(fx.status==='fulfilled')state.fixtureEvents=fx.value;
 else toast('Eventi fixture non caricati: '+fx.reason.message);
 render();
}
async function stepMatch(direction){
 const nav=matchNavigationState(),target=direction<0?nav.previous:nav.next;
 if(!target)return;
 await openMatch(target.id);
}
function returnFromMatch(){
 const origin=state.matchOrigin||{kind:'team',page:'calendar'};
 state.match=null;state.matchData=null;state.fixtureEvents=[];state.timelineEditor=null;state.scoreEditing=false;
 state.matchOrigin=null;
 if(origin.page==='competitions'){
  state.comp=origin.competitionId||state.comp;
  navigate('competitions');
  return;
 }
 if(origin.page==='calendar'){
  navigate('calendar');
  state.comp=origin.calendarCompetitionId||null;
  render();
  return;
 }
 navigate(origin.page==='home'?'home':(origin.page||'calendar'));
 if(origin.page==='home'){
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
   const target=origin.homeSection==='calendar'?document.querySelector('.home-right-calendar'):document.querySelector('[data-home-hero],.hero-panel');
   target?.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
  }));
 }
}
async function reload(){
 const saved=state.season;await switchSeason(saved);toast('Dati aggiornati')}
async function refreshLive(){
 if(state.page!=='match'||!state.match)return;
 const id=state.match;
 const f=await get('app_competition_fixtures','select=*&id=eq.'+encodeURIComponent(id));
 if(state.match!==id)return;
 if(f.length){const i=state.data.fixtures.findIndex(x=>x.id===id);if(i>=0)state.data.fixtures[i]=f[0]}
 state.fixtureEvents=await loadFixtureEvents(id).catch(()=>[]);
 const m=resolveMatch().operational;
 if(m){
  const rows=await get('app_matches','select=*&id=eq.'+encodeURIComponent(m.id));
  if(rows.length){const i=state.data.matches.findIndex(x=>x.id===m.id);if(i>=0)state.data.matches[i]=rows[0]}
  state.matchData=await loadMatchInfo(m.id);
 }
 if(state.match===id)render();
}
async function hydrateProjection(){
 if(projectionBusy||state.page!=='competitions'||state.loading||state.standingsView!=='projected'||!state.data)return;
 const comp=currentComp();if(!comp)return;
 projectionBusy=true;
 try{
  const chosen=state.season,matches=(state.data.matches||[]).filter(m=>!m.is_test);
  let events=[];
  if(predictionEventCache?.season===chosen)events=predictionEventCache.events;
  else{
   const ids=matches.map(m=>m.id).filter(Boolean);
   const fixtureIds=realFixtures().filter(x=>x.status==='finished').map(x=>x.id).filter(Boolean);
   const queries=[];
   if(ids.length)queries.push(get('app_match_events','select=id,match_id,fixture_id,event_type,minute,stoppage_minute,team_side,player_id,secondary_player_id,validation_status,payload,created_at&match_id=in.('+ids.map(encodeURIComponent).join(',')+')&limit=3000').catch(()=>[]));
   if(fixtureIds.length)queries.push(get('app_match_events','select=id,match_id,fixture_id,event_type,minute,stoppage_minute,team_side,player_id,secondary_player_id,validation_status,payload,created_at&fixture_id=in.('+fixtureIds.map(encodeURIComponent).join(',')+')&limit=3000').catch(()=>[]));
   const batches=queries.length?await Promise.all(queries):[];
   const merged=new Map();for(const batch of batches)for(const event of batch)merged.set(event.id,event);
   events=[...merged.values()];
   if(chosen!==state.season)return;
   predictionEventCache={season:chosen,events};
  }
  if(state.page!=='competitions'||state.standingsView!=='projected'||comp.id!==currentComp()?.id)return;
  updateProjection(
   comp,fixtures(),state.data?.standings||[],state.base?.clubHistory||[],
   (row)=>{const match=(state.data?.standings||[]).find(x=>('team:'+x.team_id===row.club_id&&x.team_id)||('opponent:'+x.opponent_id===row.club_id&&x.opponent_id));return match?club(row.team,'tiny',{team_id:match.team_id,opponent_id:match.opponent_id}):''},
   {venues:state.base?.venues||[],matches,events,team:team(),competitions:state.data?.competitions||[]}
  );
 }catch(error){
  const target=document.querySelector('[data-projection-target]');
  if(target)target.textContent='Proiezione non disponibile: '+(error.message||error);
 }finally{projectionBusy=false}
}
function readPrematchAvailability(fixtureId){return prematchSharedAvailability[fixtureId]||{}}
const prematchSharedAvailability=Object.create(null);
function editPrematchPlayerAvailability(root,fixtureId,model){
 root.addEventListener('click',event=>{
  const button=event.target.closest('[data-prematch-player-config]');
  if(!button||!root.contains(button))return;
  const id=button.dataset.prematchPlayerConfig;
  const player=model?.proposals?.flatMap(p=>p.players||[]).find(p=>String(p.player_id)===id);
  if(!player)return;
  const overrides=readPrematchAvailability(fixtureId),current=overrides[id]||{};
  const dialog=document.createElement('dialog');
  dialog.setAttribute('aria-label','Disponibilità di '+player.name);
  dialog.style.cssText='max-width:min(420px,92vw);width:100%;border:1px solid #888;border-radius:14px;padding:22px;color:inherit;background:var(--surface,#20252b);';
  dialog.innerHTML='<form method="dialog" style="display:grid;gap:14px"><h3 style="margin:0">Disponibilità · '+E(player.name)+'</h3>'+
   '<label>Condizione fisica <output data-fitness-label>'+Number(current.fitness??100)+'%</output><input type="range" name="fitness" min="0" max="100" step="5" value="'+Number(current.fitness??100)+'" style="width:100%"></label>'+
   '<label>Arrivo previsto<select name="arrival" style="width:100%"><option value="kickoff">Dal calcio d’inizio</option><option value="halftime">Dal secondo tempo</option><option value="late">A gara iniziata</option></select></label>'+
   '<label>Minuti massimi (vuoto = nessun limite)<input name="maxMinutes" type="number" min="1" max="120" value="'+(Number(current.maxMinutes)||'')+'" style="width:100%"></label>'+
   '<div style="display:flex;gap:8px;justify-content:flex-end"><button type="button" data-clear>Ripristina</button><button value="cancel">Annulla</button><button value="save">Salva</button></div></form>';
  document.body.append(dialog);
  dialog.querySelector('[name="arrival"]').value=current.arrival||'kickoff';
  dialog.querySelector('[name="fitness"]').addEventListener('input',e=>dialog.querySelector('[data-fitness-label]').textContent=e.target.value+'%');
  dialog.querySelector('[data-clear]').addEventListener('click',()=>dialog.close('clear'));
  dialog.addEventListener('close',async()=>{
   const value=dialog.returnValue;
   if(value==='save'||value==='clear'){
    const form=dialog.querySelector('form');
    const settings=value==='clear'?{fitness:100,arrival:'kickoff',maxMinutes:null}:{
     fitness:Number(form.elements.fitness.value),arrival:form.elements.arrival.value,
     maxMinutes:Number(form.elements.maxMinutes.value)||null
    };
    try{
     await savePrematchAvailability(fixtureId,id,settings);
     prematchSharedAvailability[fixtureId]=await fetchPrematchAvailability(fixtureId);
     const target=document.querySelector('[data-prematch-prediction="'+CSS.escape(String(fixtureId))+'"]');
     if(target)target.dataset.ready='';
     await hydrateMatchPrediction();
     toast('Disponibilità condivisa aggiornata');
    }catch(error){toast('Salvataggio non riuscito: '+(error.message||error))}
   }
   dialog.remove();
  },{once:true});
  dialog.showModal();
 });
}
// Generated reports are shared and stored server-side. Only a changed official
// source fingerprint can initiate model generation; opening/reloading does not.
const aiMemo=new Map();
const aiPending=new Map();
const aiOfficialCallupTimes=new Map();
function aiSportsFingerprint(fixture){
 const completed=realFixtures().filter(f=>f.competition_id===fixture.competition_id&&f.status==='finished')
  .map(f=>[f.id,f.home_score,f.away_score]).sort((a,b)=>String(a[0]).localeCompare(String(b[0])));
 const finishedIds=new Set(completed.map(row=>String(row[0])));
 const matchToFixture=new Map((state.data?.matches||[]).map(m=>[String(m.id),String(m.fixture_id||'')]));
 const events=(predictionEventCache?.events||[])
  .filter(e=>e.validation_status==='official'&&finishedIds.has(String(e.fixture_id||matchToFixture.get(String(e.match_id))||'')))
  .map(e=>[e.id,e.fixture_id||matchToFixture.get(String(e.match_id)),e.event_type,e.minute,e.stoppage_minute,e.team_side])
  .sort((a,b)=>String(a[0]).localeCompare(String(b[0])));
 const callupPublication=aiOfficialCallupTimes.get(String(fixture.id))||null;
 const text=JSON.stringify(['sports-v9-verified-opponents',fixture.id,completed,events,callupPublication]);
 let h=2166136261;for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,16777619)}
 return (h>>>0).toString(16)+'-'+text.length;
}
function markPrematchOrigin(section,source){
 if(!section)return;
 const heading=section.querySelector('.prematch-section-title h4, .prematch-prediction-head h3, h3, h4');
 if(!heading)return;
 let tag=heading.querySelector('[data-origin-tag]');
 if(!tag){tag=document.createElement('span');tag.dataset.originTag='';heading.append(tag)}
 tag.textContent=source==='ai'?'🤖':'📊';
 tag.title=source==='ai'?'Previsione elaborata da Gemini':'Dato calcolato dalle statistiche';
 tag.setAttribute('aria-label',tag.title);
 tag.style.cssText='display:inline-flex;vertical-align:middle;margin-left:8px;font-size:.78em;line-height:1;border:1px solid currentColor;border-radius:7px;padding:4px 6px;opacity:.88;background:var(--glass-bg,rgba(128,128,128,.09))';
}
function verifiedRecentForm(fixture){
 const series=realFixtures().filter(x=>x.competition_id===fixture.competition_id&&x.status==='finished'&&
  Number.isInteger(x.home_score)&&Number.isInteger(x.away_score)&&
  (!fixture.kickoff_at||Date.parse(x.kickoff_at)<Date.parse(fixture.kickoff_at)));
 const one=(id,name)=>{
  if(!id)return name+': dati non disponibili';
  const rows=series.filter(x=>(x.home_team_id||x.home_opponent_id)===id||(x.away_team_id||x.away_opponent_id)===id)
   .sort((a,b)=>Date.parse(a.kickoff_at)-Date.parse(b.kickoff_at)).slice(-5);
  let w=0,d=0,l=0,gf=0,ga=0;
  for(const x of rows){
   const home=(x.home_team_id||x.home_opponent_id)===id;
   const goals=home?x.home_score:x.away_score,conceded=home?x.away_score:x.home_score;
   gf+=goals;ga+=conceded;
   if(goals>conceded)w++;else if(goals===conceded)d++;else l++;
  }
  return name+': '+w+'V '+d+'N '+l+'P nelle ultime '+rows.length+' gare · '+gf+' GF / '+ga+' GS';
 };
 return [one(fixture.home_team_id||fixture.home_opponent_id,fixture.home_team),
  one(fixture.away_team_id||fixture.away_opponent_id,fixture.away_team)].join(' · ');
}
function mountPrematchAI(fixture,prediction,proposal=null,forceRetry=false){
 const host=document.querySelector('[data-prematch-prediction="'+CSS.escape(String(fixture.id))+'"]');
 if(!host)return;
 if(!hasSession()){
  host.querySelectorAll('.prematch-summary,.prematch-probabilities,.prematch-footnote').forEach(el=>el.hidden=true);
  let notice=host.querySelector('[data-ai-auth-notice]');
  if(!notice){notice=document.createElement('p');notice.dataset.aiAuthNotice='';notice.className='prematch-footnote';host.append(notice)}
  notice.textContent='Accedi per visualizzare il pronostico Gemini: la richiesta AI richiede una sessione autenticata.';
  const heading=host.querySelector('.prematch-prediction-head h3');if(heading)heading.textContent='Pronostico Gemini · accesso richiesto';
  const simulation=host.closest('[data-prematch-story]')?.querySelector('[data-story-simulation]');
  if(simulation)simulation.textContent='Timeline Gemini disponibile dopo l’accesso.';
  return;
 }
 const simulationHost=host.closest('[data-prematch-story]')?.querySelector('[data-story-simulation]');
 const duration=Number(competition(fixture.competition_id)?.minutes_per_period||40)*Number(competition(fixture.competition_id)?.periods||2);
 const requestToken={}; if(simulationHost)simulationHost.__aiRequestToken=requestToken;
 const isCurrent=()=>host.isConnected&&(!simulationHost||simulationHost.__aiRequestToken===requestToken);
 const unified=null;
 const pendingFields=host.querySelectorAll('.prematch-summary,.prematch-probabilities,.prematch-footnote');
 pendingFields.forEach(el=>el.hidden=true);
 const context={
  timelineInstruction:'Genera autonomamente uno scenario cronologico coerente con il tuo pronostico, con minuti assoluti, squadra home/away, tipo gol e motivazione. Nessuna sequenza algoritmica vincolante. I gol devono coincidere con homeGoals e awayGoals. Includi sostituzioni realistiche (kind: cambio, playerIn e playerOut, oppure entrambi i nomi in reason), cartellini e altre fasi pertinenti. Rispetta massimo 7 sostituzioni per Caselle senza limite di sessioni. Per ogni gol indica marcatore, eventuale assist plausibile e autore dell’autogol se pertinente; non inventare nomi avversari. Per ogni sostituzione indica entrante, uscente e motivazione legata al risultato parziale, alla fatica o alla tattica. Verifica che marcatori e assistenti siano in campo, che gli entranti siano disponibili e che nessun giocatore superi i limiti di minutaggio. Considera quantità, qualità e copertura dei ruoli della panchina. Se esiste una previsione precedente, mantieni risultato, descrizioni ed eventi ancora coerenti, cambiando soltanto quanto giustificato dalle nuove disponibilità. Usa lo storico e la formazione prevista.',
  duration,
  fixture:{home:fixture.home_team,away:fixture.away_team,kickoff:fixture.kickoff_at},
  scorelines:prediction?.probabilities?.topScorelines,
  outcomes:prediction?.probabilities?{home:prediction.probabilities.home,draw:prediction.probabilities.draw,away:prediction.probabilities.away}:null,
  expectedGoals:prediction?.expectedGoals,
  factors:(prediction?.factors||[]).map(x=>({name:x.label,home:x.home,away:x.away,detail:x.detail})).slice(0,16),
  situations:prediction?.situational,
  comparison:prediction?.comparison,
  lineup:proposal?{bench:proposal.aiBench||[],formation:proposal.formation,expectedRating:proposal.xiExpectedRating,roleCoverage:proposal.roleCoverage,unfilled:proposal.unfilled,
   players:proposal.players?.map(p=>({id:p.player_id,name:p.name||p.playerName||p.fullName,role:p.role,targetRole:p.targetRole,expectedRating:p.expectedRating,fitness:p.fitness,positionPenalty:p.positionAdjustment?.ratingPenalty}))}:null
 };
 let panel=host.querySelector('[data-ai-analyst]');
 if(!panel){panel=document.createElement('section');panel.dataset.aiAnalyst='';panel.style.cssText='margin-top:16px;padding:12px;border-top:1px solid currentColor';
  panel.innerHTML='<h3 style="margin:0 0 8px">Analisi AI</h3><p data-ai-result aria-live="polite" style="white-space:pre-wrap;margin:10px 0 0">Lettura analisi…</p>';
  host.append(panel);
 }
 const output=panel.querySelector('[data-ai-result]');
 const showFailure=message=>{
  if(!isCurrent())return;
  const previous=aiMemo.get(String(fixture.id));
  if(previous?.forecast&&!previous.invalidFallback){
   previous.invalidFallback=true;try{renderAI(previous)}finally{delete previous.invalidFallback}
   output.insertAdjacentHTML('beforeend','<small style="display:block;margin-top:8px">⚠ Dati variati · Analisi da aggiornare</small>'+(isStaff(staffContext())?' <button type="button" class="soft-btn" data-ai-retry>Riprova Gemini</button>':''));return;
  }
  const heading=host.querySelector('.prematch-prediction-head h3');if(heading)heading.textContent='Pronostico Gemini · non disponibile';
  const simulation=host.closest('[data-prematch-story]')?.querySelector('[data-story-simulation]');
  if(!isCurrent())return;
  if(simulation){simulation.innerHTML='<p class="prematch-footnote">Timeline AI non disponibile.</p>';const retry=document.createElement('button');retry.type='button';retry.className='soft-btn';retry.textContent='Riprova Gemini';retry.onclick=()=>mountPrematchAI(fixture,prediction,proposal,true);simulation.append(retry)}
  const temporary=/\b503\b|high demand|temporar|sovraccaric|unavailable/i.test(String(message));
  output.innerHTML='<p style="margin:0 0 10px">'+(temporary
   ?'Gemini temporaneamente sovraccarico. Nessun nuovo pronostico è stato salvato.'
   :E(String(message||'Analisi AI non disponibile')))+
   '</p><button type="button" class="soft-btn" data-ai-retry>Riprova Gemini</button>';
 };
 panel.onclick=event=>{
  const button=event.target.closest('[data-ai-retry]');
  if(!button||!panel.contains(button)||button.disabled)return;
  button.disabled=true;
  output.textContent='Nuova richiesta a Gemini…';
  mountPrematchAI(fixture,prediction,proposal,true);
 };
 const renderAI=data=>{
  if(!isCurrent())return;
  const report=data?.forecast;
  if(!report){output.textContent=data?.analysis||'Analisi non disponibile';return}
  const rawSteps=Array.isArray(report.scenario)?report.scenario:[];
  const rawGoals=rawSteps.filter(e=>/^(gol|goal|rete)(\b|$)/i.test(String(e.kind||'')));
  if(!Array.isArray(report.scenario)||rawGoals.length!==Number(report.homeGoals)+Number(report.awayGoals)||rawGoals.filter(e=>e.side==='home').length!==Number(report.homeGoals)||rawGoals.filter(e=>e.side==='away').length!==Number(report.awayGoals)||rawGoals.some(e=>!Number.isInteger(Number(e.minute))||Number(e.minute)<1||Number(e.minute)>duration)){showFailure('Scenario Gemini incoerente con il risultato previsto.');return}
  const pctAI=x=>Math.round(Math.max(0,Math.min(1,Number(x)||0))*100)+'%';
  const lines=Array.isArray(report.scorelines)?report.scorelines:[];
  const score=lines.length?lines:[{home:report.homeGoals,away:report.awayGoals,probability:null}];
  const rawOutcomes=[report.homeWin,report.draw,report.awayWin].map(x=>Math.max(0,Number(x)||0));
  const sumOutcomes=rawOutcomes.reduce((x,y)=>x+y,0)||1;
  const exact=rawOutcomes.map(x=>x/sumOutcomes*100);
  const integer=exact.map(Math.floor);
  for(let n=100-integer.reduce((x,y)=>x+y,0);n>0;n--){
   const ix=exact.map((x,i)=>({i,fraction:x-integer[i]})).sort((a,b)=>b.fraction-a.fraction)[0].i;
   integer[ix]++;exact[ix]=integer[ix];
  }
  const outcome=[['1',fixture.home_team,integer[0]],['X','Pareggio',integer[1]],['2',fixture.away_team,integer[2]]];
  // Keep the existing five-page overview and let the AI own forecast-only fields.
  const summary=host.querySelector('.prematch-summary');
  if(summary&&!unified){
   const expected=summary.querySelector('.prematch-expected');
   if(expected)expected.innerHTML='<span>RISULTATO ATTESO · AI</span><strong>'+E(report.homeGoals)+' <i>–</i> '+E(report.awayGoals)+'</strong>'+
    '<div class="prematch-score-alternatives">'+score.slice(0,3).map(x=>'<span><b>'+E(x.home)+'–'+E(x.away)+'</b> '+(x.probability==null?'':pctAI(x.probability))+'</span>').join('')+'</div>';
   summary.hidden=false;
  }
  const bars=host.querySelector('.prematch-probabilities');
  if(bars&&!unified){
   bars.innerHTML=outcome.map(([key,label,value])=>'<div class="prematch-probability"><div><b>'+E(key)+'</b><span>'+E(label)+'</span><strong>'+(E(value)+'%')+'</strong></div><i><span style="width:'+(E(value)+'%')+'"></span></i></div>').join('');
   bars.hidden=false;
  }
  const foot=host.querySelector('.prematch-footnote');
  if(foot)foot.hidden=true;
  host.querySelector('.prematch-prediction-head h3').textContent='Pronostico Gemini';
  host.querySelector('.prematch-model-badge')?.remove();
  // The analysis belongs inside the original forecast panel, not a detached prose card.
  panel.style.cssText='margin-top:10px;padding:10px 0;border-top:1px solid var(--border,rgba(128,128,128,.2))';
  panel.querySelector('h3')?.remove();
  output.innerHTML='<p style="margin:0 0 6px"><b>🤖 Analisi generale</b></p><p style="margin:0">'+E(data.analysis||'')+'</p>'+
   '<p style="margin:8px 0 0"><b>📊 Forma recente verificata</b> · '+E(verifiedRecentForm(fixture))+'</p>'+
   (report.confidence?'<small>'+E(report.confidence)+'</small>':'');
  let notes=host.querySelector('[data-opponent-notes]');
  if(!notes){notes=document.createElement('section');notes.dataset.opponentNotes='';output.insertAdjacentElement('afterend',notes)}
  notes.innerHTML='<p><b>🤖 Risultati contro le altre squadre</b></p>'+
    (report.opponentNotes?['home','away'].map(side=>'<p><b>'+E(side==='home'?fixture.home_team:fixture.away_team)+'</b>: '+E(report.opponentNotes[side]||'Dati insufficienti')+'</p>').join(''):'<p>Approfondimento disponibile alla prossima analisi AI.</p>');
  const odds=host.querySelector('[data-ai-fair-odds]')||document.createElement('div');
  odds.dataset.aiFairOdds='';
  odds.className='prematch-score-alternatives';
  odds.innerHTML=outcome.map(([key,,value])=>'<span><b>'+E(key)+'</b> '+(value>0?(100/value).toFixed(2):'—')+'</span>').join('');
  odds.title='Quote teoriche senza margine del bookmaker, derivate dalle probabilità AI';
  const barsHost=host.querySelector('.prematch-probabilities');
  if(!unified&&barsHost&&!odds.isConnected)barsHost.insertAdjacentElement('afterend',odds);
  if(!odds.querySelector('[data-odds-label]'))odds.insertAdjacentHTML('afterbegin','<span data-odds-label>🤖 Quote eque</span>');
  markPrematchOrigin(host,'ai');
  const root=host.closest('[data-prematch-story]');
  const focus=root?.querySelector('[data-story-focus]');
  const attention=focus;
  if(focus){
   const cross=Array.isArray(report.matchups)?report.matchups:[];
   const items=cross.length?cross:[...(report.advantages||[]),...(report.risks||[])].map(reason=>({impact:'Segnale della partita',reason}));
   focus.innerHTML='<section class="match-brief"><header><span class="eyebrow">ANALISI PRE-PARTITA</span><h3>Le chiavi della gara</h3><p>Incrocio dei punti di forza e delle vulnerabilità.</p></header>'+
    items.map((m,i)=>'<article class="match-brief-item"><div class="match-brief-index">'+String(i+1).padStart(2,'0')+'</div><div class="match-brief-body"><h4>'+E(m.impact||'Punto chiave')+'</h4>'+
     (m.homePoint||m.awayPoint?'<div class="match-brief-duel"><div><small>'+E(fixture.home_team)+'</small><p>'+E(m.homePoint||'—')+'</p></div><div><small>'+E(fixture.away_team)+'</small><p>'+E(m.awayPoint||'—')+'</p></div></div>':'')+
     '<p class="match-brief-insight">'+E(m.reason||'')+'</p></div></article>').join('')+
    '<details class="match-brief-history"><summary>Risultati contro le altre squadre</summary>'+['home','away'].map(side=>'<h4>'+E(side==='home'?fixture.home_team:fixture.away_team)+'</h4><p>'+E(report.opponentNotes?.[side]||'Dati insufficienti')+'</p>').join('')+'</details></section>';
   notes.remove();
  }
  const narrative=root?.querySelector('[data-story-slide="4"] .prematch-narrative');
  if(narrative)narrative.hidden=true;
  const simulation=root?.querySelector('[data-story-simulation]');
  if(simulation){
   const steps=Array.isArray(report.scenario)?report.scenario:[];
   const goals=steps.filter(e=>/^(gol|goal|rete)(\b|$)/i.test(String(e.kind||''))).sort((a,b)=>Number(a.minute)-Number(b.minute));
   const h=Number(report.homeGoals),a=Number(report.awayGoals);
   const valid=Number.isInteger(h)&&h>=0&&Number.isInteger(a)&&a>=0&&goals.length===h+a&&goals.filter(e=>e.side==='home').length===h&&goals.filter(e=>e.side==='away').length===a&&goals.every(e=>Number.isInteger(Number(e.minute))&&Number(e.minute)>0&&Number(e.minute)<=duration);
   if(!valid){showFailure('Scenario Gemini incoerente con il risultato previsto.');return}
   const playerNameForAI=id=>{if(!id)return '';const p=[...(proposal?.players||[]),...(proposal?.aiBench||[])].find(x=>String(x.player_id||x.id)===String(id));return p?.name||p?.playerName||(/^[0-9a-f-]{36}$/i.test(String(id))?'':String(id))};
   let home=0,away=0;
   const events=steps.filter(e=>Number.isInteger(Number(e.minute))&&Number(e.minute)>0&&Number(e.minute)<=duration&&!/intervallo|fine gara|fine partita|full.time|half.time/i.test(String(e.kind||''))).sort((a,b)=>Number(a.minute)-Number(b.minute)).map(e=>{
    const goal=goals.includes(e);if(goal){if(e.side==='home')home++;else away++}
    const change=/cambio|sostituz|substitution/i.test(String(e.kind||''));
    return {minute:Number(e.minute),type:goal?'goal':change?'substitution':'phase',side:e.side,label:goal?'Gol · '+(playerNameForAI(e.scorer)|| (e.side==='home'?fixture.home_team:fixture.away_team)):change?'Sostituzione · '+(e.side==='home'?fixture.home_team:e.side==='away'?fixture.away_team:''):String(e.kind||'Fase di gioco'),playerIn:playerNameForAI(e.playerIn||e.incoming),playerOut:playerNameForAI(e.playerOut||e.outgoing),assistman:playerNameForAI(e.assist),method:goal?'Scenario AI':'',dynamics:goal?String(e.reason||''):'',basis:String(e.reason||''),partial:goal?home+'–'+away:null};
   });
   const half=goals.filter(e=>Number(e.minute)<=duration/2);
   const ht=half.filter(e=>e.side==='home').length+'–'+half.filter(e=>e.side==='away').length;
   events.push({minute:duration/2,type:'phase',label:'Intervallo',basis:'Risultato '+ht,partial:ht},{minute:duration,type:'phase',label:'Fine gara',basis:'Risultato '+h+'–'+a,partial:h+'–'+a});
   events.sort((a,b)=>a.minute-b.minute);
   const model={events,duration,score:h+'–'+a,homeName:fixture.home_team,awayName:fixture.away_team,label:'Timeline prevista · Gemini'};
   simulation.innerHTML=renderSimulatedTimeline(model,E);
   simulation.querySelector('[data-simulation-export]')?.addEventListener('click',async()=>{try{await saveTimelinePoster(model,'simulazione-'+String(fixture.id).slice(0,16)+'.png')}catch(error){toast('Immagine non disponibile: '+error.message)}});
   const expected=host.querySelector('.prematch-expected');
   if(expected){let node=expected.querySelector('.prematch-ht');if(!node){node=document.createElement('small');node.className='prematch-ht';expected.append(node)}node.textContent='Intervallo previsto · '+ht}
  }
  markPrematchOrigin(root?.querySelector('[data-story-numbers]'),'stats');
  markPrematchOrigin(attention,'ai');
  markPrematchOrigin(root?.querySelector('[data-prematch-lineup]'),'stats');
  root?.querySelector('[data-ai-scenario]')?.remove();
 };
 const fingerprint=aiSportsFingerprint(fixture)+'-gemini-structured-events-'+(JSON.stringify(context.lineup||null).split('').reduce((h,c)=>Math.imul(h^c.charCodeAt(0),16777619),2166136261)>>>0),id=String(fixture.id);
 const memo=aiMemo.get(id);
 if(!forceRetry&&memo?.fingerprint===fingerprint&&memo.forecast){renderAI(memo);return}
 if(aiPending.has(id)){
  // Share the active request. Its completion must update every currently visible panel,
  // including a panel recreated while the request was running.
  output.textContent='Richiesta a Gemini in corso…';
  aiPending.get(id).finally(()=>{
   if(panel.isConnected&&isCurrent())mountPrematchAI(fixture,prediction,proposal,false);
  });
  return;
 }
 const failedKey='tm-ai-error-packed-v2-'+id;
 let failure=null;try{failure=JSON.parse(localStorage.getItem(failedKey)||'null')}catch{}
 if(!forceRetry&&failure?.fingerprint===fingerprint&&Date.now()<failure.until){
  prematchAIReport(id,'read').then(saved=>{if(saved?.forecast)aiMemo.set(id,saved)}).catch(()=>{}).finally(()=>{if(panel.isConnected&&isCurrent())showFailure(failure.message||'Analisi temporaneamente non disponibile')});
  return;
 }
 if(forceRetry){try{localStorage.removeItem(failedKey)}catch{}}
 output.textContent='Richiesta a Gemini in corso…';
 const job=(async()=>{
  try{
   const saved=await prematchAIReport(id,'read');
   if(saved?.forecast)aiMemo.set(id,saved);
   if(!forceRetry&&saved?.fingerprint===fingerprint&&saved.forecast){
    aiMemo.set(id,{...saved,fingerprint});return;
   }
   // Only an actual change in finished results, confirmed timeline events or
   // persisted match callups reaches this point. Repeated page views use cache.
   if(!isStaff(staffContext())){if(saved?.forecast){showFailure('Dati variati');return;}throw Error('In attesa della previsione condivisa dello staff');}
   if(saved?.forecast)context.previousForecast={forecast:saved.forecast,analysis:saved.analysis};
   const generated=await prematchAIReport(id,'generate',context,fingerprint);
   aiMemo.set(id,{...generated,fingerprint,analysis:generated?.analysis||null});
   localStorage.removeItem(failedKey);
  }catch(error){
   const message='Analisi AI non aggiornata: '+(error.message||error);
   // An HTTP error is never a forecast: do not memoize it as a successful response.
   // Preserve the last successful forecast on request failure.
   const temporary=/\b503\b|high demand|temporar|unavailable/i.test(message);
   try{localStorage.setItem(failedKey,JSON.stringify({fingerprint,until:Date.now()+(temporary?2:10)*60*1000,message}))}catch{}
   if(panel.isConnected)showFailure(message);
  }
 })();
 aiPending.set(id,job);
 job.finally(()=>{if(aiPending.get(id)===job)aiPending.delete(id);
  if(panel.isConnected){const current=aiMemo.get(id);if(current?.forecast&&current.fingerprint===fingerprint)renderAI(current);}
 });
}
async function hydrateMatchPrediction(){
 const target=document.querySelector('[data-prematch-prediction]');
 if(!target||predictionBusy||!state.data||!state.match)return;
 const f=fixtures().find(x=>x.id===state.match),comp=competition(f?.competition_id);
 if(!f||!comp||!['scheduled','postponed'].includes(String(f.status||'')))return;
 const chosen=state.season,matches=(state.data.matches||[]).filter(m=>!m.is_test);
 let events=[];
 try{
  if(predictionEventCache?.season===chosen)events=predictionEventCache.events;
  else{
   const ids=matches.map(m=>m.id).filter(Boolean);
   predictionBusy=true;
   const fixtureIds=realFixtures().filter(x=>x.status==='finished').map(x=>x.id).filter(Boolean);
   const queries=[];
   if(ids.length)queries.push(get('app_match_events','select=id,match_id,fixture_id,event_type,minute,stoppage_minute,team_side,player_id,secondary_player_id,validation_status,payload,created_at&match_id=in.('+
    ids.map(encodeURIComponent).join(',')+')&limit=2000').catch(()=>[]));
   if(fixtureIds.length)queries.push(get('app_match_events','select=id,match_id,fixture_id,event_type,minute,stoppage_minute,team_side,player_id,secondary_player_id,validation_status,payload,created_at&fixture_id=in.('+
    fixtureIds.map(encodeURIComponent).join(',')+')&limit=2000').catch(()=>[]));
   const batches=queries.length?await Promise.all(queries):[];
   const merged=new Map();for(const batch of batches)for(const event of batch)merged.set(event.id,event);
   events=[...merged.values()];
   if(chosen!==state.season)return;
   predictionEventCache={season:chosen,events};
  }
  // Fetch only the publication marker. Individual callup/autosave edits do not
  // invalidate the AI report; an explicitly published import does.
  const operationalMatch=matches.find(m=>String(m.fixture_id)===String(f.id));
  if(operationalMatch&&hasSession()){
   const publications=await get('tm_ai_callup_publications','select=published_at&match_id=eq.'+encodeURIComponent(operationalMatch.id)+'&limit=1').catch(()=>[]);
   aiOfficialCallupTimes.set(String(f.id),publications[0]?.published_at||null);
  }
  const signature=predictionSignature({fixture:f,fixtures:realFixtures(),history:state.base?.clubHistory||[],venues:state.base?.venues||[],events});
  if(target.dataset.ready===signature)return;
  const result=predictMatch({
   fixture:f,competition:comp,fixtures:realFixtures(),history:state.base?.clubHistory||[],
   venues:state.base?.venues||[],matches,events,team:team(),competitions:state.data?.competitions||[]
  });

  const current=document.querySelector('[data-prematch-prediction="'+CSS.escape(f.id)+'"]');
  if(current){
   current.innerHTML='<div class="prematch-prediction-head"><div><span class="eyebrow">MODELLO PRE-PARTITA</span><h3>Pronostico statistico</h3></div><span class="prematch-model-badge">DATI · NON QUOTE</span></div>'+
    renderPreMatchPrediction(result,E);
   current.querySelectorAll('.prematch-summary,.prematch-probabilities,.prematch-footnote,.prematch-model-badge').forEach(el=>el.hidden=true);
   current.querySelector('h3').textContent='Pronostico Gemini · caricamento';
   current.dataset.ready=signature;
   const story=current.closest('[data-prematch-story]');arrangePrematchStory(story);setupPrematchStory(story);
   // Other fixtures do not have a Caselle lineup: start Gemini immediately.
   // Never make the forecast depend on the timeline container or coach AI.
   if(!document.querySelector('[data-prematch-lineup="'+CSS.escape(f.id)+'"]')){
    const simulation=document.querySelector('[data-story-simulation]');
    if(simulation)simulation.textContent='Generazione timeline Gemini…';
    mountPrematchAI(f,result);
   }
  }
  const lineupTarget=document.querySelector('[data-prematch-lineup="'+CSS.escape(f.id)+'"]');
  if(lineupTarget){
   if(!mayEditCallups(staffContext()))lineupTarget.innerHTML='<div class="prematch-lineup-empty">Formazione ipotetica disponibile ai membri della squadra.</div>';
   else{
    const operational=resolveMatch().operational;
    const kits=collectionForClub(team()||{});
    const preferred=f.home_team_id===team()?.id?'home':'away';
    const kit=kits[operational?.match_kit_key]||kits[preferred]||kits.home||Object.values(kits)[0]||{};
    const matchIds=matches.map(m=>m.id).filter(Boolean);
    const [freshStats,freshRatings]=await Promise.all([
     get('app_player_calculated_season','select=season_id,player_id,first_name,last_name,position_group,appearances,starts,minutes,goals,assists,yellow_cards,red_cards,blue_cards,avg_rating,subentries,minutes_coverage,match_minutes,goals_for_on,goals_against_on,plus_minus_on,verified_impact_games,impact_coverage&season_id=eq.'+encodeURIComponent(chosen)+'&limit=1000').catch(()=>[]),
     matchIds.length?get('app_match_ratings','select=match_id,player_id,rating,created_at&match_id=in.('+matchIds.map(encodeURIComponent).join(',')+')&limit=10000').catch(()=>[]):Promise.resolve([])
    ]);
    const lineupData={...state.data,
     playerStats:freshStats.length?freshStats:(state.data.playerStats||[]),
     seasonRatings:freshRatings.length?freshRatings:(state.data.seasonRatings||[])
    };
    prematchSharedAvailability[f.id]=await fetchPrematchAvailability(f.id);
    const whispers=readPrematchAvailability(f.id);
   // Unofficial staff edits are stored in Supabase and reapplied on every render.
   // They are not official callups and must not trigger a new AI forecast.
   const model=buildHypotheticalLineup({
     fixture:f,targetMatch:operational,data:lineupData,matchData:state.matchData,team:team(),competition:comp,
     competitions:state.data?.competitions||[],prediction:result,kit,events,
     availabilityOverrides:readPrematchAvailability(f.id)
    });
    if(model?.players?.length){
     const ratingFallback=new Map();
     for(const row of [...(state.data.playerStats||[]),...freshStats]){
      const value=Number(row?.avg_rating);
      if(row?.player_id&&Number.isFinite(value)&&value>0)ratingFallback.set(String(row.player_id),value);
     }
     const ratingRows=[...(state.data.seasonRatings||[]),...freshRatings],grouped=new Map();
     for(const row of ratingRows){
      const value=Number(row?.rating),id=String(row?.player_id||'');
      if(!id||!Number.isFinite(value)||value<=0)continue;
      const agg=grouped.get(id)||{sum:0,n:0};agg.sum+=value;agg.n++;grouped.set(id,agg);
     }
     for(const [id,agg] of grouped)if(agg.n&&!ratingFallback.has(id))ratingFallback.set(id,agg.sum/agg.n);
     for(const proposal of (model.proposals?.length?model.proposals:[model]))for(const player of proposal.players){
      const fallback=ratingFallback.get(String(player.player_id));
      const missingMean=player.meanRating===null||player.meanRating===undefined||player.meanRating===''||!Number.isFinite(Number(player.meanRating));
      const missingExpected=player.expectedRating===null||player.expectedRating===undefined||player.expectedRating===''||!Number.isFinite(Number(player.expectedRating));
      if(missingMean&&Number.isFinite(fallback))player.meanRating=fallback;
      if(missingExpected&&Number.isFinite(fallback))player.expectedRating=fallback;
     }
     for(const proposal of (model.proposals?.length?model.proposals:[model])){
      const rated=proposal.players.filter(p=>Number.isFinite(Number(p.expectedRating)));
      proposal.xiExpectedRating=rated.length?rated.reduce((sum,p)=>sum+Number(p.expectedRating),0)/rated.length:null;
     }
    }
    // Recalculate forecast from the best available XI after the lineup is built.
    const predictionForProposal=proposal=>predictMatch({
     fixture:f,competition:comp,fixtures:realFixtures(),history:state.base?.clubHistory||[],
     venues:state.base?.venues||[],matches,events,team:team(),competitions:state.data?.competitions||[],
     lineup:proposal
    })||result;
    const showLineupPrediction=proposal=>{
     const adjusted=predictionForProposal(proposal);
     return adjusted;
    };
    lineupTarget.innerHTML='<div class="prematch-section-title"><span class="eyebrow">📊 CASELLE · XI IPOTETICO</span><h4>Formazione prevista, voti e panchina</h4></div>'+
     '<p class="prematch-footnote">Le modifiche manuali sono soffiate ufficiose: restano salvate e prevalgono sulle disponibilità stimate finché non vengono ripristinate.</p>'+
     '<div data-xi-comparison></div>';
    const best=(model.proposals||[model]).filter(p=>!p.duplicate).slice().sort((a,b)=>b.players.length-a.players.length||b.tacticalScore-a.tacticalScore)[0]||model;
    const comparison=lineupTarget.querySelector('[data-xi-comparison]');
    comparison.innerHTML=renderLineupComparison(null,best,E);
    const savedWhispers=Object.keys(whispers||{}).filter(id=>whispers[id]&&
      (Number(whispers[id].fitness??100)!==100||whispers[id].arrival!=='kickoff'||whispers[id].maxMinutes));
    if(savedWhispers.length)lineupTarget.insertAdjacentHTML('afterbegin','<small class="prematch-footnote">📌 '+savedWhispers.length+' soffiate ufficiose salvate</small>');
    editPrematchPlayerAvailability(lineupTarget,f.id,model);
    const destination=document.querySelector('[data-story-simulation]');
    const eligibleIds=new Set(model?.availablePlayerIds||[]);
    const eligibleBench=(lineupData.roster||[]).filter(r=>eligibleIds.has(r.player_id));
    const updateSimulation=(proposal)=>{
     if(!destination||!proposal||proposal.duplicate){if(destination)destination.textContent='Nessuna formazione distinta disponibile da simulare.';return}
     proposal={...proposal,aiBench:eligibleBench.filter(r=>!proposal.players.some(p=>String(p.player_id)===String(r.player_id))).map(r=>({player_id:r.player_id,name:(lineupData.players||[]).find(p=>String(p.id)===String(r.player_id))?.name||r.name||''}))};
     const adjustedPrediction=showLineupPrediction(proposal);
     destination.innerHTML='<p class="prematch-footnote">Generazione timeline Gemini…</p>';
     mountPrematchAI(f,adjustedPrediction,proposal);
    };
    mountCoachAI(lineupTarget,{fixture:f,model,data:{...lineupData,teamId:team()?.id},availability:readPrematchAvailability(f.id),request:coachLineupAI,readOnly:!isStaff(staffContext()),onSelection:(selected)=>{if(!comparison.isConnected)return;comparison.innerHTML=renderLineupComparison(selected,best,E);updateSimulation(selected)}});
    if(destination)destination.textContent='In attesa della formazione prevista da Gemini…';
   }
  }
  if(lineupTarget&&!mayEditCallups(staffContext())){
   const destination=document.querySelector('[data-story-simulation]');
   if(destination)destination.textContent='Generazione timeline Gemini…';
   mountPrematchAI(f,result);
  }
 }catch(error){
  const current=document.querySelector('[data-prematch-prediction]');
  if(current)current.innerHTML='<div class="prematch-prediction-head"><div><span class="eyebrow">MODELLO PRE-PARTITA</span><h3>Pronostico statistico</h3></div></div><p class="empty">Pronostico non disponibile: '+E(error.message)+'</p>';
  const lineupTarget=document.querySelector('[data-prematch-lineup]');
  if(lineupTarget)lineupTarget.innerHTML='<div class="prematch-lineup-empty">Formazione ipotetica non disponibile.</div>';
  const destination=document.querySelector('[data-story-simulation]');
  if(destination)destination.textContent='Simulazione non disponibile: '+error.message;
 }finally{predictionBusy=false}
}
function setupPrematchStory(root){
 const track=root?.querySelector('[data-story-track]');
 if(!track||root.dataset.storyReady==='true')return;
 root.dataset.storyReady='true';
 const slides=[...track.querySelectorAll('[data-story-slide]')],dots=[...root.querySelectorAll('[data-story-to]')],counter=root.querySelector('[data-story-counter]');
 const current=()=>Math.max(0,Math.min(slides.length-1,Math.round(track.scrollLeft/Math.max(1,track.clientWidth))));
 const go=n=>{const i=(n+slides.length)%slides.length;track.scrollTo({left:slides[i].offsetLeft-slides[0].offsetLeft,behavior:'smooth'});requestAnimationFrame(()=>fitHeight())};
 const fitHeight=()=>{const slide=slides[current()];if(!slide||!track.isConnected)return;const height=Math.ceil(Math.max(slide.getBoundingClientRect().height,slide.scrollHeight));if(height>0&&track.style.height!==height+'px')track.style.height=height+'px'};
 const update=()=>{const i=current();if(counter)counter.textContent=(i+1)+' / '+slides.length;dots.forEach((b,j)=>b.setAttribute('aria-current',String(i===j)));fitHeight()};
 // Observe intrinsic slide heights, including async statistics, AI and lineup updates.
 if(typeof ResizeObserver==='function'){
  const observer=new ResizeObserver(()=>{if(!track.isConnected){observer.disconnect();return}fitHeight()});
  slides.forEach(slide=>observer.observe(slide));
  observer.observe(root);
 }
 root.querySelector('[data-story-prev]')?.addEventListener('click',()=>go(current()-1));
 root.querySelector('[data-story-next]')?.addEventListener('click',()=>go(current()+1));
 dots.forEach((b,i)=>b.addEventListener('click',()=>go(i)));
 // Require a deliberate horizontal gesture; keep vertical page scrolling native.
 let startX=null,startY=null,startIndex=0,horizontal=false;
 track.addEventListener('touchstart',event=>{
  if(event.touches.length!==1||event.target.closest('[data-prematch-lineup-carousel],input,select,textarea')){startX=null;return}
  startX=event.touches[0].clientX;startY=event.touches[0].clientY;startIndex=current();horizontal=false;
 },{passive:true});
 track.addEventListener('touchmove',event=>{
  if(startX===null||event.touches.length!==1)return;
  const dx=event.touches[0].clientX-startX,dy=event.touches[0].clientY-startY;
  if(!horizontal&&Math.abs(dy)>12&&Math.abs(dy)>=Math.abs(dx)){startX=null;return}
  if(Math.abs(dx)>12&&Math.abs(dx)>Math.abs(dy)*1.5)horizontal=true;
  if(horizontal&&event.cancelable)event.preventDefault();
 },{passive:false});
 track.addEventListener('touchend',event=>{
  if(startX===null)return;
  const dx=(event.changedTouches?.[0]?.clientX??startX)-startX;
  const dy=(event.changedTouches?.[0]?.clientY??startY)-startY;
  const threshold=Math.max(65,track.clientWidth*.22);
  startX=null;startY=null;
  if(horizontal&&Math.abs(dx)>=threshold&&Math.abs(dx)>Math.abs(dy)*1.5)go(startIndex+(dx<0?1:-1));
  else if(horizontal)go(startIndex);
  horizontal=false;
 },{passive:true});
 track.addEventListener('touchcancel',()=>{startX=null;startY=null;horizontal=false},{passive:true});
 // Keep native snapping; update the layout once the swipe settles, not mid-gesture.
 let settleTimer;
 track.addEventListener('scroll',()=>{clearTimeout(settleTimer);settleTimer=setTimeout(update,100)},{passive:true});
 track.addEventListener('scrollend',()=>{clearTimeout(settleTimer);update()},{passive:true});
 root.addEventListener('toggle',()=>requestAnimationFrame(fitHeight),true);
 track.addEventListener('load',()=>requestAnimationFrame(fitHeight),true);
 update();
}
function arrangePrematchStory(root){
 const forecast=root?.querySelector('[data-prematch-prediction]'),numbers=root?.querySelector('[data-story-numbers]'),focus=root?.querySelector('[data-story-focus]');
 if(!forecast||!numbers||!focus)return;
 const comparison=forecast.querySelector('.prematch-compare'),attention=forecast.querySelector('.prematch-attention'),narrative=forecast.querySelector('.prematch-narrative');
 if(comparison)numbers.replaceChildren(comparison);else numbers.textContent='Confronto non disponibile.';
 if(attention)attention.remove();focus.textContent='In attesa dell’analisi Gemini…';
 const simulation=root.querySelector('[data-story-simulation]');
 if(simulation&&narrative)narrative.remove();
}

// Capture scroll completion to keep carousel arrows aligned with touch/trackpad swipes.
document.addEventListener('scrollend',event=>{
 const track=event.target?.closest?.('.stats-player-carousel-track');
 if(!track)return;
 const panel=track.closest('[data-stats-ranking-panel]'),slides=[...track.querySelectorAll('.stats-player-carousel-slide')];
 if(!panel||!slides.length)return;
 const index=nearestStatSlide(slides.map(x=>x.offsetLeft),track.scrollLeft);
 panel.dataset.statsActiveIndex=String(index);
 const counter=panel.querySelector('.stats-player-carousel-count');
 if(counter)counter.textContent=(index+1)+' / '+slides.length;
 const currentTitle=slides[index].querySelector('.tm-compare-slide-label')?.textContent;
 const title=panel.querySelector('.stats-player-carousel-top h3');
 if(currentTitle&&title)title.textContent=currentTitle;
 panel.querySelector('[data-stats-slide="-1"]')?.toggleAttribute('disabled',index===0);
 panel.querySelector('[data-stats-slide="1"]')?.toggleAttribute('disabled',index===slides.length-1);
},true);
function setupPrematchLineupCarousel(root,onSelection=()=>{}){
 const carousel=root.querySelector('[data-prematch-lineup-carousel]');
 if(!carousel)return;
 const slides=[...carousel.querySelectorAll('[data-prematch-slide]')];
 const buttons=[...root.querySelectorAll('[data-prematch-slide-step]')];
 const modules=[...root.querySelectorAll('[data-prematch-module]')];
 const variants=[...root.querySelectorAll('[data-prematch-variant]')];
 const label=root.querySelector('[data-prematch-slide-index]');
 const current=()=>Math.max(0,Math.min(slides.length-1,Math.round(carousel.scrollLeft/Math.max(1,carousel.clientWidth))));
 const go=index=>{
  const target=slides[Math.max(0,Math.min(slides.length-1,index))];
  target?.scrollIntoView({behavior:'smooth',block:'nearest',inline:'start'});
 };
 let lastSelected=-1;
 const update=()=>{
  const index=current();
  if(lastSelected!==index){lastSelected=index;onSelection(index)}
  if(label)label.textContent=(index+1)+' / '+slides.length;
  buttons.forEach(b=>{b.disabled=Number(b.dataset.prematchSlideStep)<0?index===0:index===slides.length-1});
  const module=Math.floor(index/3)+1,variant=index%3+1;
  modules.forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.prematchModule)===module)));
  variants.forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.prematchVariant)===variant)));
 };
 buttons.forEach(b=>b.addEventListener('click',()=>go(current()+(Number(b.dataset.prematchSlideStep)||0))));
 modules.forEach(b=>b.addEventListener('click',()=>go((Number(b.dataset.prematchModule)-1)*3)));
 variants.forEach(b=>b.addEventListener('click',()=>go(Math.floor(current()/3)*3+Number(b.dataset.prematchVariant)-1)));
 carousel.addEventListener('scroll',update,{passive:true});
 update();
}
function pastPredictionSummaryMarkup(model,fixture,source='live'){
 if(!model||!fixture)return '<div class="empty">Pronostico pre-partita non disponibile.</div>';
 const top=model.probabilities?.topScorelines?.[0]||model.probabilities?.mostLikely;
 const homeP=Math.round(Number(model.probabilities?.home||0)*100);
 const drawP=Math.round(Number(model.probabilities?.draw||0)*100);
 const awayP=Math.round(Number(model.probabilities?.away||0)*100);
 const predicted=top?top.home+'–'+top.away:'—';
 const real=Number.isInteger(fixture.home_score)&&Number.isInteger(fixture.away_score)?fixture.home_score+'–'+fixture.away_score:'—';
 const predictedOutcome=top?(top.home>top.away?'home':top.home<top.away?'away':'draw'):null;
 const realOutcome=Number(fixture.home_score)>Number(fixture.away_score)?'home':Number(fixture.home_score)<Number(fixture.away_score)?'away':'draw';
 const outcomeHit=predictedOutcome&&predictedOutcome===realOutcome;
 const exactHit=top&&Number(top.home)===Number(fixture.home_score)&&Number(top.away)===Number(fixture.away_score);
 const note='Ricostruzione a posteriori con i dati oggi disponibili, usando però solo partite ed eventi riferiti a gare precedenti al calcio d’inizio.';
 return '<div class="match-past-prediction-head"><div><span class="eyebrow">PRONOSTICO PRE-PARTITA</span><h3>'+E(predicted)+' <small>→ '+E(real)+'</small></h3></div>'+
  '<span class="match-prediction-hit '+(exactHit?'is-exact':outcomeHit?'is-outcome':'')+'">'+(exactHit?'Risultato esatto':outcomeHit?'Esito corretto':'Non centrato')+'</span></div>'+
  '<div class="match-past-prediction-probs"><span>1 <b>'+homeP+'%</b></span><span>X <b>'+drawP+'%</b></span><span>2 <b>'+awayP+'%</b></span>'+
  (top?'<span>Score <b>'+E(predicted)+' · '+Math.round(Number(top.probability||0)*100)+'%</b></span>':'')+'</div>'+
  '<p>'+E(note)+'</p>';
}
async function predictionEventsForSeason(){
 const chosen=state.season,matches=(state.data?.matches||[]).filter(m=>!m.is_test);
 if(predictionEventCache?.season===chosen)return predictionEventCache.events;
 const ids=matches.map(m=>m.id).filter(Boolean);
 const fixtureIds=realFixtures().filter(x=>x.status==='finished').map(x=>x.id).filter(Boolean);
 const queries=[];
 if(ids.length)queries.push(get('app_match_events','select=id,match_id,fixture_id,event_type,minute,stoppage_minute,team_side,player_id,secondary_player_id,validation_status,payload,created_at&match_id=in.('+ids.map(encodeURIComponent).join(',')+')&limit=3000').catch(()=>[]));
 if(fixtureIds.length)queries.push(get('app_match_events','select=id,match_id,fixture_id,event_type,minute,stoppage_minute,team_side,player_id,secondary_player_id,validation_status,payload,created_at&fixture_id=in.('+fixtureIds.map(encodeURIComponent).join(',')+')&limit=3000').catch(()=>[]));
 const batches=queries.length?await Promise.all(queries):[];
 const merged=new Map();for(const batch of batches)for(const event of batch)merged.set(event.id,event);
 const events=[...merged.values()];
 if(chosen===state.season)predictionEventCache={season:chosen,events};
 return events;
}
async function hydratePastPredictionSummary(){
 const target=document.querySelector('[data-past-prediction]');
 if(!target||pastPredictionBusy||!state.data||!state.match)return;
 const f=fixtures().find(x=>x.id===state.match),comp=competition(f?.competition_id);
 if(!f||!comp||f.status!=='finished')return;
 pastPredictionBusy=true;
 try{
  const events=await predictionEventsForSeason();
  const matches=(state.data.matches||[]).filter(m=>!m.is_test);
  const model=predictMatch({
   fixture:f,competition:comp,fixtures:realFixtures(),history:state.base?.clubHistory||[],
   venues:state.base?.venues||[],matches,events,team:team(),competitions:state.data?.competitions||[],retrospective:true
  });
  const current=document.querySelector('[data-past-prediction="'+CSS.escape(f.id)+'"]');
  if(current)current.innerHTML=pastPredictionSummaryMarkup(model,f,'reconstructed');
 }catch(error){
  const current=document.querySelector('[data-past-prediction]');
  if(current)current.innerHTML='<div class="empty">Pronostico storico non disponibile.</div>';
 }finally{pastPredictionBusy=false}
}
document.addEventListener('click',event=>{
 const photoButton=event.target.closest('[data-player-photo-open]');
 if(photoButton){
  if(isStaff(staffContext())&&state.page==='player'&&String(state.player)===photoButton.dataset.playerPhotoOpen){
   document.querySelector('[data-player-photo-input]')?.click();
  }
  return;
 }
 const teamDashboard=event.target.closest('[data-team-dash]');
 if(teamDashboard){
  const root=teamDashboard.closest('.tm-analytics-dashboard');if(!root)return;
  const chosen=teamDashboard.dataset.teamDash;
  root.querySelectorAll('[data-team-dash]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.teamDash===chosen)));
  root.querySelectorAll('[data-team-dash-panel]').forEach(el=>{el.hidden=el.dataset.teamDashPanel!==chosen});
  return;
 }
 const extendedCompetition=event.target.closest('[data-extended-comp]');
 if(extendedCompetition){
  const root=extendedCompetition.closest('.stats-insights');if(!root)return;
  const choice=extendedCompetition.dataset.extendedComp;
  root.querySelectorAll('[data-extended-comp]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.extendedComp===choice)));
  root.querySelectorAll('[data-extended-comp-panel]').forEach(x=>{x.hidden=x.dataset.extendedCompPanel!==choice});return;
 }
 const extendedMetric=event.target.closest('[data-extended-metric]');
 if(extendedMetric){
  const root=extendedMetric.closest('[data-extended-comp-panel]');if(!root)return;
  const choice=extendedMetric.dataset.extendedMetric;
  root.querySelectorAll('[data-extended-metric]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.extendedMetric===choice)));
  root.querySelectorAll('[data-extended-metric-panel]').forEach(x=>{x.hidden=x.dataset.extendedMetricPanel!==choice});return;
 }
 const teamComp=event.target.closest('[data-team-comp]');
 if(teamComp){
  const wrapper=teamComp.closest('.stats-tournament-section');if(!wrapper)return;
  const choice=teamComp.dataset.teamComp;
  wrapper.querySelectorAll('[data-team-comp]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.teamComp===choice)));
  wrapper.querySelectorAll('[data-team-comp-panel]').forEach(el=>{el.hidden=el.dataset.teamCompPanel!==choice});
  return;
 }
 const teamMetric=event.target.closest('[data-team-metric]');
 if(teamMetric){
  const wrapper=teamMetric.closest('[data-team-comp-panel]');if(!wrapper)return;
  const choice=teamMetric.dataset.teamMetric;
  wrapper.querySelectorAll('[data-team-metric]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.teamMetric===choice)));
  wrapper.querySelectorAll('[data-team-metric-panel]').forEach(el=>{el.hidden=el.dataset.teamMetricPanel!==choice});
  return;
 }
 const slider=event.target.closest('[data-stats-slide]');
 if(slider){
  const panel=slider.closest('[data-stats-ranking-panel]');
  const track=panel?.querySelector('.stats-player-carousel-track');
  const slides=track?[...track.querySelectorAll('.stats-player-carousel-slide')]:[];
  if(slides.length){
   const current=Math.max(0,Math.min(slides.length-1,Number(panel.dataset.statsActiveIndex)||0));
   const next=nextStatSlide(current,Number(slider.dataset.statsSlide),slides.length);
   panel.dataset.statsActiveIndex=String(next);
   track.scrollTo({left:statSlideOffset(slides.map(x=>x.offsetLeft),next),behavior:'smooth'});
   const counter=panel.querySelector('.stats-player-carousel-count');
   if(counter)counter.textContent=(next+1)+' / '+slides.length;
   const slideTitle=slides[next].querySelector('.tm-compare-slide-label')?.textContent;
   const header=panel.querySelector('.stats-player-carousel-top h3');
   if(slideTitle&&header)header.textContent=slideTitle;
   panel.querySelector('[data-stats-slide="-1"]')?.toggleAttribute('disabled',next===0);
   panel.querySelector('[data-stats-slide="1"]')?.toggleAttribute('disabled',next===slides.length-1);
  }
  return;
 }
 const ranking=event.target.closest('[data-stats-ranking]');
 if(ranking){
  const wrapper=ranking.closest('.stats-player-section');if(!wrapper)return;
  const active=ranking.dataset.statsRanking;
  wrapper.querySelectorAll('[data-stats-ranking]').forEach(x=>x.setAttribute('aria-selected',String(x.dataset.statsRanking===active)));
  wrapper.querySelectorAll('[data-stats-ranking-panel]').forEach(x=>{x.hidden=x.dataset.statsRankingPanel!==active});
  return;
 }
 const btn=event.target.closest('[data-stats-scope]');
 if(!btn)return;
 const container=btn.closest('[data-event-analysis]');if(!container)return;
 const active=btn.dataset.statsScope;
 container.querySelectorAll('[data-stats-scope]').forEach(x=>x.setAttribute('aria-selected',String(x.dataset.statsScope===active)));
 container.querySelectorAll('[data-stats-panel]').forEach(x=>{x.hidden=x.dataset.statsPanel!==active});
});
async function fillAnalytics(){
 const box=document.querySelector('[data-event-analysis]');if(!box||!state.data)return;
 if(verifiedEventCache?.season===state.season){
  const matches=(state.data.matches||[]).filter(m=>!m.is_test);
  box.innerHTML=renderEventAnalytics(realFixtures(),matches,verifiedEventCache.events.filter(e=>matches.some(m=>m.id===e.match_id)),team(),state.data.competitions||[],state.data.playerStats||[],state.base?.opponents||[],verifiedEventCache.matchPlayers||[],state.base?.venues||[],state.data?.predictionSnapshots||[],state.base?.clubHistory||[],state.data?.goalImpacts||[],state.data?.ratingInsights||[],state.data?.playerComparisons||[],state.data?.matchFlows||[],state.data?.flowPhases||[],state.data?.flowEventContexts||[],state.data?.opponentFlows||[],state.data?.teamComparisons||[],state.data?.mvp?.counts||new Map(),state.data?.fixtureStatEvents||[]);return;
 }
 if(analyticsBusy)return;
 const chosen=state.season,matches=(state.data.matches||[]).filter(m=>!m.is_test),ids=matches.map(m=>m.id).filter(Boolean);
 if(!ids.length){verifiedEventCache={season:chosen,events:[],matchPlayers:[]};box.innerHTML=renderEventAnalytics(realFixtures(),matches,[],team(),state.data.competitions||[],state.data.playerStats||[],state.base?.opponents||[],[],state.base?.venues||[],state.data?.predictionSnapshots||[],state.base?.clubHistory||[],state.data?.goalImpacts||[],state.data?.ratingInsights||[],state.data?.playerComparisons||[],state.data?.matchFlows||[],state.data?.flowPhases||[],state.data?.flowEventContexts||[],state.data?.opponentFlows||[],state.data?.teamComparisons||[],state.data?.mvp?.counts||new Map(),state.data?.fixtureStatEvents||[]);return}
 analyticsBusy=true;
 try{
  const encodedIds=ids.map(encodeURIComponent).join(',');
  const eventQuery='select=match_id,event_type,minute,stoppage_minute,team_side,player_id,secondary_player_id,validation_status,payload,created_at&match_id=in.('+encodedIds+')&limit=2000';
  const playerQuery='select=match_id,player_id,started,selection_status,minutes_played&match_id=in.('+encodedIds+')&limit=2000';
  const [events,matchPlayers]=await Promise.all([get('app_match_events',eventQuery),get('app_match_players',playerQuery)]);
  if(chosen!==state.season)return;
  verifiedEventCache={season:chosen,events,matchPlayers};
  const current=document.querySelector('[data-event-analysis]');
  if(current)current.innerHTML=renderEventAnalytics(realFixtures(),matches,events,team(),state.data.competitions||[],state.data.playerStats||[],state.base?.opponents||[],matchPlayers,state.base?.venues||[],state.data?.predictionSnapshots||[],state.base?.clubHistory||[],state.data?.goalImpacts||[],state.data?.ratingInsights||[],state.data?.playerComparisons||[],state.data?.matchFlows||[],state.data?.flowPhases||[],state.data?.flowEventContexts||[],state.data?.opponentFlows||[],state.data?.teamComparisons||[],state.data?.mvp?.counts||new Map(),state.data?.fixtureStatEvents||[]);
 }catch(error){const current=document.querySelector('[data-event-analysis]');if(current)current.textContent='Eventi non leggibili: '+error.message}
 finally{analyticsBusy=false}
}
async function logoutUser(){document.getElementById('tm-account-dialog')?.remove();resetNotifications();await logout();state.identity={user:null,role:null,profile:null};state.overlay=null;await reloadAll();navigate('home');toast('Sessione chiusa')}
async function reloadAll(){
 const season=state.season;state.base=await loadBase();const chosen=state.base.seasons.some(s=>s.id===season)?season:state.base.seasons.find(s=>s.status==='active')?.id||state.base.seasons[0].id;
 await switchSeason(chosen);
}
let timelineDraggedEventId=null;
document.addEventListener('dragstart',e=>{
 const item=e.target.closest?.('[data-timeline-drag]');
 if(!item||state.identity?.role?.role!=='admin'||!state.scoreEditing)return;
 timelineDraggedEventId=item.dataset.timelineDrag;
 item.classList.add('is-dragging');
 e.dataTransfer?.setData('text/plain',timelineDraggedEventId);
 if(e.dataTransfer)e.dataTransfer.effectAllowed='move';
});
document.addEventListener('dragend',e=>{
 e.target.closest?.('[data-timeline-drag]')?.classList.remove('is-dragging');
 document.querySelectorAll('.is-timeline-drop-target').forEach(el=>el.classList.remove('is-timeline-drop-target'));
 timelineDraggedEventId=null;
});
document.addEventListener('dragover',e=>{
 if(!timelineDraggedEventId||state.identity?.role?.role!=='admin'||!state.scoreEditing)return;
 const target=e.target.closest?.('[data-timeline-drop-order],[data-timeline-unplaced-drop]');
 if(!target)return;
 e.preventDefault();
 document.querySelectorAll('.is-timeline-drop-target').forEach(el=>el.classList.remove('is-timeline-drop-target'));
 target.classList.add('is-timeline-drop-target');
 if(e.dataTransfer)e.dataTransfer.dropEffect='move';
});
document.addEventListener('drop',async e=>{
 if(!timelineDraggedEventId||state.identity?.role?.role!=='admin'||!state.scoreEditing)return;
 const target=e.target.closest?.('[data-timeline-drop-order],[data-timeline-unplaced-drop]');
 if(!target)return;
 e.preventDefault();
 const id=timelineDraggedEventId;
 timelineDraggedEventId=null;
 document.querySelectorAll('.is-timeline-drop-target').forEach(el=>el.classList.remove('is-timeline-drop-target'));
 try{
  if(target.hasAttribute('data-timeline-unplaced-drop'))await reorderUnknownTimelineEvent(id,null,null);
  else{
   const base=Number(target.dataset.timelineDropOrder);
   const period=Number(target.dataset.timelineDropPeriod)||null;
   // Place just before the visual target in ascending chronological order.
   await reorderUnknownTimelineEvent(id,base-0.001,period);
  }
  toast('Ordine evento aggiornato');
 }catch(error){toast('Ordine non salvato: '+(error.message||error))}
});
document.addEventListener('click',async e=>{
 if(staffLogoEvent(e))return;
 const kitChoice=e.target.closest('[data-match-kit-choice]');
 if(kitChoice){
  const m=resolveMatch().operational,available=collectionForClub(team()||{});
  const key=kitChoice.dataset.matchKitChoice;
  if(!isStaff(staffContext())||!m||!Object.hasOwn(available,key))return;
  for(const b of document.querySelectorAll('[data-match-kit-choice]'))b.disabled=true;
  try{await rpc('tm_app_match_details',{p_match_id:m.id,p_kit_key:key});m.match_kit_key=key;toast('Maglia partita salvata');render();}
  catch(err){toast('Maglia non salvata: '+err.message);for(const b of document.querySelectorAll('[data-match-kit-choice]'))b.disabled=false;}
  return;
 }
 const confirm=e.target.closest('[data-lineup-confirm]');
 if(confirm){
  const form=confirm.closest('form[data-staff-form="lineup"]');
  if(!form||form.dataset.lineupEnabled!=='true')return;
  confirm.disabled=true;
  try{
   clearTimeout(lineupTimer);
   if(lineupPendingSnapshot?.matchId===form.dataset.lineupMatch)await persistLineupSnapshot(lineupPendingSnapshot);
   const confirmed=await rpc('tm_app_confirm_lineup',{p_match_id:form.dataset.lineupMatch});
   const m=resolveMatch().operational;if(m){m.lineup_confirmed_at=confirmed; m.lineup_confirmed_by=state.identity.user;}
   lineupPendingSnapshot=null;
   toast('Formazione iniziale ufficialmente confermata');render();
  }catch(err){toast('Conferma non riuscita: '+err.message);confirm.disabled=false}
  return;
 }
 const timelineClose=e.target.closest('[data-timeline-close]');
 if(timelineClose){
  if(timelineClose.classList?.contains('timeline-editor-backdrop')&&e.target!==timelineClose)return;
  state.timelineEditor=null;render();return;
 }
 const recoveryEdit=e.target.closest('[data-timeline-recovery]');
 if(recoveryEdit&&state.identity?.role?.role==='admin'){state.timelineEditor={eventId:recoveryEdit.dataset.timelineRecovery,recovery:true,period:Number(recoveryEdit.dataset.recoveryPeriod),minutes:Number(recoveryEdit.dataset.recoveryMinutes)};render();return;}
 const timelineEvent=e.target.closest('[data-timeline-event]');
 if(timelineEvent&&state.identity?.role?.role==='admin'){
  state.timelineEditor={eventId:timelineEvent.dataset.timelineEvent};render();return;
 }
 const timelineAdd=e.target.closest('[data-timeline-add]');
 if(timelineAdd&&state.identity?.role?.role==='admin'){
  state.timelineEditor={eventId:null,minute:timelineAdd.dataset.minute||'',stoppage:timelineAdd.dataset.stoppage||0};render();return;
 }
 const timelineDelete=e.target.closest('[data-timeline-delete]');
 if(timelineDelete&&state.identity?.role?.role==='admin'){
  const {operational:m}=resolveMatch(),id=timelineDelete.dataset.timelineDelete;
  if(!window.confirm('Eliminare questo evento dalla partita?'))return;
  try{
   if(m)await rpc('tm_app_match_action',{p_match_id:m.id,p_action:'void_event',p_payload:{event_id:id}});
   else await adminWrite('app_match_events','PATCH',{validation_status:'rejected'},{id});
   state.timelineEditor=null;
   if(m)state.matchData=await loadMatchInfo(m.id);
   else{
    state.fixtureEvents=await loadFixtureEvents(state.match);
    await saveExtraScore({closeEditor:false,toastResult:false});
   }
   render();toast('Evento eliminato');
  }catch(error){toast('Eliminazione non riuscita: '+error.message)}
  return;
 }
 const eventReaction=e.target.closest('[data-event-reaction]');
 if(eventReaction){
  if(!['admin','player'].includes(state.identity?.role?.role)){toast('Solo giocatori e amministratori possono validare gli eventi');return}
  const reaction=Number(eventReaction.dataset.eventReaction),eventId=eventReaction.dataset.eventId;
  const m=resolveMatch().operational;if(!m||!eventId)return;
  let note=null,proposedChanges={};
  if(reaction===-1){
   const category=window.prompt('Cosa contesti? Scrivi: minuto, giocatore, tipo, squadra, non avvenuto oppure altro.','minuto');
   if(category===null)return;
   const normalizedCategory=category.trim().toLowerCase();
   const allowed=['minuto','giocatore','tipo','squadra','non avvenuto','altro'];
   if(!allowed.includes(normalizedCategory)){toast('Categoria contestazione non valida');return}
   note=window.prompt('Descrivi brevemente la correzione proposta.');
   if(note===null)return;
   note=note.trim();
   if(!note){toast('Indica cosa deve essere corretto');return}
   proposedChanges={category:normalizedCategory};
  }
  eventReaction.disabled=true;
  try{
   const result=await rpc('tm_app_react_event',{p_match_id:m.id,p_event_id:eventId,p_reaction:reaction,p_note:note,p_proposed_changes:proposedChanges});
   await refreshLive();
   toast(result?.status==='official'?'Evento confermato':result?.status==='disputed'?'Errore segnalato · evento da rivedere':'Conferma registrata · revisione gestione necessaria');
  }catch(err){eventReaction.disabled=false;toast('Validazione non riuscita: '+err.message)}
  return;
 }
 const votePick=e.target.closest('[data-vote-pick]');
 if(votePick){
  e.preventDefault();
  if(!hasSession()){state.overlay='login';render();return}
  const m=resolveMatch().operational;if(!m)return;
  const value=Number(votePick.dataset.voteValue);
  votePick.disabled=true;
  try{
   await saveVote(m.id,votePick.dataset.votePlayer,value);
   state.matchData=await loadMatchInfo(m.id);
   try{await refreshMvpRatings(m.id)}catch(err){console.warn('Aggiornamento MVP non disponibile:',err)}
   render();toast('Valutazione '+String(value).replace('.',',')+' salvata');
  }catch(error){votePick.disabled=false;toast('Voto non salvato: '+(error.message||error))}
  return;
 }
 const voteClear=e.target.closest('[data-vote-clear]');
 if(voteClear){
  e.preventDefault();
  if(!hasSession())return;
  const m=resolveMatch().operational;if(!m)return;
  voteClear.disabled=true;
  try{
   await saveVote(m.id,voteClear.dataset.votePlayer,'');
   state.matchData=await loadMatchInfo(m.id);
   try{await refreshMvpRatings(m.id)}catch(err){console.warn('Aggiornamento MVP non disponibile:',err)}
   render();toast('Voto impostato su SV');
  }catch(error){voteClear.disabled=false;toast('SV non salvato: '+(error.message||error))}
  return;
 }
 const tournamentScoreTarget=e.target.closest('[data-tournament-score]');
 if(tournamentScoreTarget){
  e.preventDefault();e.stopPropagation();
  await enterTournamentFinalScore(tournamentScoreTarget.dataset.tournamentScore);
  return;
 }
 const staffTarget=e.target.closest('[data-staff-action],[data-staff-area],[data-staff-match-tab]');
 if(staffTarget&&await staffClick(e,staffTarget,staffContext()))return;
 const x=e.target.closest('button,[data-dismiss]');if(!x)return;
 if(x.dataset.calendarNew!==undefined){
  if(state.identity?.role?.role==='admin'){state.overlay='new-test-match';render();}
  return;
 }
 if(x.dataset.dismiss!==undefined&&e.target===x){state.overlay=null;render();return}
 if(x.dataset.rosterNew!==undefined){if(isStaff(staffContext())){openNewPlayer();navigate('admin')}return}
 if(x.dataset.rosterSort){const k=x.dataset.rosterSort;state.rosterDesc=state.rosterSort===k?!state.rosterDesc:['shirt','age','appearances','goals','avg_rating'].includes(k);state.rosterSort=k;render();return}
 if(x.dataset.matchBack!==undefined){returnFromMatch();return}
 if(x.dataset.matchNav!==undefined){await stepMatch(Number(x.dataset.matchNav));return}
 if(x.dataset.playerBack!==undefined){navigate('roster');return}
 if(x.dataset.playerNav!==undefined){stepPlayer(Number(x.dataset.playerNav));return}
 if(x.dataset.page){navigate(x.dataset.page);return}
 if(x.dataset.scoreEdit!==undefined){
  if(state.identity?.role?.role!=='admin')return;
  state.timelineEditor=null;
  if(!state.scoreEditing){
   const {fixture:f,operational:m}=resolveMatch();
   if(f&&!m&&hasScore(f))await ensureManualGoalSlots(f);
   state.scoreEditing=true;
  }else state.scoreEditing=false;
  render();
  return;
 }
 if(x.dataset.scoreCancel!==undefined){state.scoreEditing=false;render();return}
 if(x.dataset.extraRemove){if(state.identity?.role?.role==='admin'){try{await adminWrite('app_match_events','PATCH',{validation_status:'rejected'},{id:x.dataset.extraRemove});state.fixtureEvents=await loadFixtureEvents(state.match);render();toast('Evento escluso')}catch(error){toast(error.message)}}return}
 if(x.dataset.match){
  const fixture=fixtures().find(f=>String(f.id)===String(x.dataset.match));
  openMatch(x.dataset.match,matchOriginForOpen(x,fixture));return
 }
 if(x.dataset.player){state.player=x.dataset.player;navigate('player');return}
 if(x.dataset.slide!==undefined){changeSlide(Number(x.dataset.slide));return}
 if(x.dataset.homeMonth!==undefined){state.homeMonth=x.dataset.homeMonth==='0'?monthIndex(new Date(),TIME_ZONE):monthOnHome()+Number(x.dataset.homeMonth);const el=document.querySelector('.home-right-calendar');if(el)el.innerHTML=monthMarkup();return}
 if(x.dataset.standingView){state.standingsView=x.dataset.standingView;render();return}
 if(x.dataset.comp){state.comp=x.dataset.comp;render();return}
 if(x.dataset.filter){state.filter=x.dataset.filter;render();return}
 if(x.dataset.role){state.role=x.dataset.role;render();return}
 if(x.dataset.tab){state.matchTab=x.dataset.tab;if(state.matchTab==='verification'){try{await loadCsiReview(staffContext())}catch(error){toast('Dati CSI non caricati: '+(error.message||String(error)))}}render();return}
 switch(x.dataset.action){
 case 'prevslide':changeSlide(state.slide-1);break;
 case 'nextslide':changeSlide(state.slide+1);break;
 case 'theme':state.theme=state.theme==='night'?'ice':'night';localStorage.setItem('tm_next_theme',state.theme);render();break;
 case 'reload':reload();break;
 case 'menu':state.overlay='menu';render();break;
 case 'close':state.overlay=null;render();break;
 case 'account':state.overlay=hasSession()?null:'login';if(hasSession())navigate('account');else render();break;
 case 'logout':await logoutUser();break;
 }
});
document.addEventListener('change',async e=>{
 if(e.target.matches('[data-player-photo-input]')){
  const input=e.target,file=input.files?.[0],id=input.dataset.playerPhotoInput;
  if(!file)return;
  if(!isStaff(staffContext())||state.page!=='player'||String(state.player)!==id){input.value='';return}
  const player=state.data?.players?.find(x=>String(x.id)===id);
  const teamId=player?.team_id||team()?.id;
  const trigger=document.querySelector('[data-player-photo-open]');
  if(trigger)trigger.disabled=true;
  try{
   const url=await uploadPlayerPhoto(file,teamId);
   await adminWrite('players','PATCH',{photo_url:url},{id});
   if(player)player.photo_url=url;
   toast('Foto aggiornata');render();
  }catch(error){toast('Foto non salvata: '+error.message)}
  finally{input.value='';if(trigger?.isConnected)trigger.disabled=false}
  return;
 }
 if(e.target.matches('[data-match-kit]')){
  const m=resolveMatch().operational;if(!m)return;
  try{await rpc('tm_app_match_details',{p_match_id:m.id,p_kit_key:e.target.value||null});m.match_kit_key=e.target.value;toast('Divisa salvata')}
  catch(err){toast('Divisa non salvata: '+err.message)}
  return;
 }
 if(e.target.matches('[data-unused-player]')){
  const m=resolveMatch().operational;if(!m)return;
  try{await rpc('tm_app_match_details',{p_match_id:m.id,p_reason_player:e.target.dataset.unusedPlayer,p_reason:e.target.value||null});
   const pl=state.matchData?.players?.find(p=>p.player_id===e.target.dataset.unusedPlayer);if(pl)pl.unused_sub_reason=e.target.value||null;
   toast('Motivo salvato')}
  catch(err){toast('Motivo non salvato: '+err.message)}
  return;
 }
 if(e.target.matches('[data-extra-venue]')){
  const f=resolveMatch().fixture;
  const v=(state.base?.venues||[]).find(v=>String(v.id)===e.target.value);
  if(!f||!v||state.identity?.role?.role!=='admin')return;
  const changes={venue_name:v.name,venue_address:[v.address_line,[v.city,v.province?'('+v.province+')':''].filter(Boolean).join(' ')].filter(Boolean).join(', ')||null};
  try{await adminWrite('app_competition_fixtures','PATCH',changes,{id:f.id});Object.assign(f,changes);render();toast('Campo aggiornato')}
  catch(error){render();toast('Campo non salvato: '+error.message)}
  return;
 }
 if(e.target.matches('[data-extra-field]')){
  const key=e.target.dataset.extraField;let value=e.target.value;
  if(key==='kickoff_at'){const d=new Date(value);if(!Number.isFinite(d.getTime())){toast('Data non valida');return}value=d.toISOString()}
  if(['kickoff_at','venue_name','venue_address'].includes(key))await saveExtraDetail(key,value||null);
 }
 if(e.target.matches('[data-extra-status]'))await saveExtraDetail('status',e.target.value);
});
document.addEventListener('change',e=>{
 if(staffLogoEvent(e))return;
 if(e.target.matches('[data-roster-file]')){const file=e.target.files?.[0];e.target.value='';if(file)void handleRosterSpreadsheetFile(file,staffContext());return}
 if(e.target.matches('[data-staff-select],select[name="registered_venue"]')){staffSelect(e.target,staffContext());return}
 if(e.target.matches('[data-season]'))switchSeason(e.target.value);
 if(e.target.matches('[data-mine]')){state.mineOnly=e.target.checked;render()}
 if(e.target.matches('[data-comp-select]')){state.comp=e.target.value||null;render()}
});
document.addEventListener('pointerdown',e=>{
 const submit=e.target.closest?.('form[data-staff-form="event"] [type="submit"]');
 const form=submit?.closest?.('form[data-staff-form="event"]');
 const captured=form?.querySelector?.('input[name="captured_at"]');
 if(captured&&!captured.value)captured.value=new Date().toISOString();
},{capture:true,passive:true});
document.addEventListener('paste',e=>{staffLogoEvent(e)});
for(const type of ['pointerdown','pointermove','pointerup','pointercancel','dragstart','dragover','drop']){
 document.addEventListener(type,e=>{staffLogoEvent(e)});
}
document.addEventListener('input',e=>{
 if(staffLogoEvent(e))return;
 if(e.target.id==='player-search'){
  state.q=e.target.value;const query=normalized(state.q);let visible=0;
  document.querySelectorAll('[data-search-name]').forEach(el=>{const show=el.dataset.searchName.includes(query);el.hidden=!show;if(show)visible++});
  const missing=$('#roster-empty');if(missing)missing.hidden=visible>0;
 }
});
async function enterTournamentFinalScore(fixtureId){
 if(state.identity?.role?.role!=='admin')return;
 const f=fixtures().find(x=>String(x.id)===String(fixtureId));if(!f)return;
 const raw=window.prompt('Risultato finale · '+f.home_team+' — '+f.away_team+'\nInserisci nel formato 2-1','0-0');
 if(raw===null)return;
 const match=String(raw).trim().match(/^(\d{1,2})\s*[-–:]\s*(\d{1,2})$/);
 if(!match){toast('Formato non valido. Usa ad esempio 2-1');return}
 const home=Number(match[1]),away=Number(match[2]);
 if(home>99||away>99){toast('Punteggio non valido');return}
 try{
  await adminWrite('app_competition_fixtures','PATCH',{home_score:home,away_score:away,status:'finished'},{id:f.id});
  f.home_score=home;f.away_score=away;f.status='finished';
  const operational=(state.data?.matches||[]).find(m=>m.fixture_id===f.id);
  if(operational){
   try{
    await adminWrite('app_matches','PATCH',{home_score:home,away_score:away,status:'finished'},{id:operational.id});
    Object.assign(operational,{home_score:home,away_score:away,status:'finished'});
   }catch(error){console.warn('Tabellino operativo non allineato al risultato torneo:',error.message)}
  }else{
   await ensureManualGoalSlots(f);
  }
  render();toast('Risultato finale salvato');
 }catch(error){toast('Risultato non salvato: '+error.message)}
}
function fixtureEventSide(event){
 const raw=String(event?.team_side||event?.side||'').trim().toLowerCase();
 if(['home','casa'].includes(raw))return 'home';
 if(['away','ospite'].includes(raw))return 'away';
 return null;
}
function fixtureGoalsFromEvents(events){
 return (events||[]).filter(x=>x.validation_status!=='rejected'&&x.payload?.count_score!==false&&['goal','penalty_goal','penalty_scored','own_goal'].includes(x.event_type)).reduce((a,x)=>{
  let side=fixtureEventSide(x);
  if(x.event_type==='own_goal')side=side==='home'?'away':side==='away'?'home':null;
  if(side==='home')a.home++;
  if(side==='away')a.away++;
  return a;
 },{home:0,away:0});
}
function fixtureEventSequence(events){
 return Math.max(0,...(events||[]).map(e=>Number(e.payload?.sequence_order)||0));
}
async function ensureManualGoalSlots(fixture){
 if(!fixture||state.identity?.role?.role!=='admin')return [];
 const operational=(state.data?.matches||[]).find(m=>String(m.fixture_id)===String(fixture.id));
 if(operational)return [];
 const target={home:Math.max(0,Number(fixture.home_score)||0),away:Math.max(0,Number(fixture.away_score)||0)};
 let events=await loadFixtureEvents(fixture.id).catch(()=>[]);
 const current=fixtureGoalsFromEvents(events);
 let sequence=fixtureEventSequence(events),created=0;
 for(const side of ['home','away']){
  const missing=Math.max(0,target[side]-current[side]);
  for(let i=0;i<missing;i++){
   sequence++;
   await adminWrite('app_match_events','POST',{
    fixture_id:fixture.id,match_id:null,event_type:'goal',team_side:side,minute:null,stoppage_minute:0,
    source:'manual',source_raw:{period:null},
    payload:{origin:'manual_score_slot',score_placeholder:true,count_score:true,period:'unknown',period_no:null,minute_relative:false,sequence_order:sequence},
    proposed_by:state.identity.user
   });
   created++;
  }
 }
 if(created)events=await loadFixtureEvents(fixture.id);
 if(String(state.match)===String(fixture.id))state.fixtureEvents=events;
 return events;
}
async function saveExtraScore({closeEditor=true,toastResult=true}={}){
 const f=resolveMatch().fixture;if(!f||state.identity?.role?.role!=='admin')return;
 const goals=fixtureGoalsFromEvents(state.fixtureEvents||[]);
 try{
  await adminWrite('app_competition_fixtures','PATCH',{home_score:goals.home,away_score:goals.away},{id:f.id});
  f.home_score=goals.home;f.away_score=goals.away;
  if(closeEditor)state.scoreEditing=false;
  render();
  if(toastResult)toast('Risultato aggiornato dai gol registrati');
 }catch(error){toast('Salvataggio risultato non riuscito: '+error.message)}
}
async function saveExtraDetail(field,value){
 const f=resolveMatch().fixture;if(!f||state.identity?.role?.role!=='admin')return;
 try{await adminWrite('app_competition_fixtures','PATCH',{[field]:value},{id:f.id});f[field]=value;render();toast('Dettaglio aggiornato')}catch(error){toast('Modifica non salvata: '+error.message)}
}
function mergeMatchPlayerState(rows){
 if(!state.matchData)state.matchData={players:[]};
 if(!Array.isArray(state.matchData.players))state.matchData.players=[];
 const byId=new Map(state.matchData.players.map(p=>[p.player_id,p]));
 for(const row of rows){
  const current=byId.get(row.player_id);
  const next={...(current||{}),...row,started:row.selection_status==='starter'};
  if(row.selection_status!=='absent'){next.unavailability_reason=null;next.unavailability_note=null}
  if(current)Object.assign(current,next);
  else{state.matchData.players.push(next);byId.set(row.player_id,next)}
 }
}
async function reorderUnknownTimelineEvent(eventId,targetOrder,targetPeriod=null){
 const {fixture:f,operational:m}=resolveMatch();if(!f||state.identity?.role?.role!=='admin')return;
 const source=m?(state.matchData?.events||[]):(state.fixtureEvents||[]);
 const ev=source.find(x=>String(x.id)===String(eventId));
 if(!ev||ev.minute!==null&&ev.minute!==undefined)return;
 const payload={...(ev.payload||{})};
 if(targetOrder===null){
  delete payload.timeline_order;delete payload.timeline_period_no;
 }else{
  payload.timeline_order=Number(targetOrder);
  if(Number.isInteger(Number(targetPeriod))&&Number(targetPeriod)>0)payload.timeline_period_no=Number(targetPeriod);
 }
 await adminWrite('app_match_events','PATCH',{payload},{id:eventId});
 if(m)state.matchData=await loadMatchInfo(m.id);
 else state.fixtureEvents=await loadFixtureEvents(f.id);
 render();
}
async function reloadMatchDataIfCurrent(matchId){
 const current=resolveMatch().operational;
 if(!current||current.id!==matchId)return;
 try{state.matchData=await loadMatchInfo(matchId);render()}catch(error){toast('Ricaricamento tabellino non riuscito: '+error.message)}
}
let lineupTimer=null,lineupPendingSnapshot=null;
document.addEventListener('tm-lineup-change',e=>{
 const form=e.detail.form;
 if(!form?.isConnected||form.dataset.lineupEnabled!=='true')return;
 const matchId=form.dataset.lineupMatch;
 const rows=[...form.querySelectorAll('[data-lineup-player]')].map(el=>{
  const value=n=>el.querySelector('[name="'+n+'"]')?.value||'';
  const rawStatus=value('status');
  const selection_status=rawStatus==='starter'?'starter':'bench';
  return {player_id:el.dataset.lineupPlayer,selection_status,
   shirt_number:value('shirt')?Number(value('shirt')):null,
   tactical_slot:selection_status==='starter'?(Number(value('slot'))||null):null,
   is_captain:form.querySelector('[name=captain]:checked')?.value===el.dataset.lineupPlayer&&selection_status==='starter',
   unavailability_reason:null,unavailability_note:null};
 });
 const snapshot={matchId,formation:form.elements.formation?.value||'4-4-2',rows};
 lineupPendingSnapshot=snapshot;
 // Keep tab switches consistent while the debounced write is still pending.
 mergeMatchPlayerState(rows);
 const localMatch=state.data?.matches?.find(x=>x.id===matchId);if(localMatch)localMatch.formation=snapshot.formation;
 const label=form.querySelector('[data-lineup-save-status]');
 if(label)label.textContent='Modifiche da salvare…';
 clearTimeout(lineupTimer);
 lineupTimer=setTimeout(()=>{
  if(label?.isConnected)label.textContent='Salvataggio…';
  void persistLineupSnapshot(snapshot,error=>{
   if(error){
    if(label?.isConnected)label.textContent='Errore: '+error.message;
    if(lineupPendingSnapshot===snapshot)void reloadMatchDataIfCurrent(matchId);
   }else if(label?.isConnected)label.textContent='Salvato';
  }).catch(()=>{});
 },350);
});
document.addEventListener('tm-callup-change',e=>{
 const detail=e.detail;
 const getRow=()=>[...document.querySelectorAll('[data-callup-player]')].find(x=>x.dataset.callupPlayer===detail.playerId);
 const row=getRow();
 if(row){row.dataset.saving='true';row.dataset.saveError='false';row.querySelectorAll('[data-callup-reason]').forEach(button=>button.disabled=true)}
 // Optimistic match state: Formazione must immediately see the same availability as Convocazioni.
 mergeMatchPlayerState([{player_id:detail.playerId,selection_status:detail.status,
  unavailability_reason:detail.status==='absent'?detail.reason:null,
  unavailability_note:null,tactical_slot:null,is_captain:false}]);
 void persistCallupChange(detail,error=>{
  const current=getRow();
  if(current){
   current.dataset.saving='false';current.dataset.saveError=String(Boolean(error));
   current.querySelectorAll('[data-callup-reason]').forEach(button=>button.disabled=current.dataset.locked==='true');
   if(error){
    current.querySelector('[name=selection]').value=current.dataset.persistedStatus;
    current.querySelector('[name=reason]').value=current.dataset.persistedReason;
    paintCallups();
   }else{
    current.dataset.persistedStatus=detail.status;
    current.dataset.persistedReason=detail.status==='absent'?detail.reason:'';
   }
  }
  if(error)void reloadMatchDataIfCurrent(detail.matchId);
  toast(error?'Convocazione NON salvata: '+error.message:'Convocazione salvata');
 }).catch(()=>{});
});
document.addEventListener('submit',async e=>{
 if(e.target.matches('[data-timeline-recovery-form]')){
  e.preventDefault();if(state.identity?.role?.role!=='admin')return;
  const edit=state.timelineEditor,{fixture:f,operational:m}=resolveMatch(),n=Number(new FormData(e.target).get('recovery'));
  const events=m?(state.matchData?.events||[]):(state.fixtureEvents||[]),ev=events.find(x=>String(x.id)===String(edit?.eventId)&&x.event_type==='period_end');
  if(!ev||!f||!Number.isInteger(n)||n<0||n>30){toast('Recupero non valido');return;}
  if(events.some(x=>x.id!==ev.id&&x.validation_status!=='rejected'&&Number(x.payload?.period_no|| (x.payload?.period==='second_half'?2:1))===edit.period&&Number(x.stoppage_minute)>n)){toast('Esistono eventi oltre il recupero indicato');return;}
  try{await adminWrite('app_match_events','PATCH',{stoppage_minute:n,payload:{...(ev.payload||{}),recovery_minutes:n,recovery_actual:n}},{id:ev.id});if(m)state.matchData=await loadMatchInfo(m.id);else state.fixtureEvents=await loadFixtureEvents(f.id);state.timelineEditor=null;render();toast('Recupero aggiornato');}catch(error){toast('Recupero non salvato: '+error.message)}return;
 }
 if(e.target.matches('[data-timeline-event-form]')){
  e.preventDefault();
  if(state.identity?.role?.role!=='admin')return;
  const form=e.target,fd=new FormData(form),{fixture:f,operational:m}=resolveMatch();
  if(!f)return;
  const eventId=form.dataset.eventId||null;
  const minuteRaw=String(fd.get('minute')??'').trim(),stoppageRaw=String(fd.get('stoppage_minute')??'').trim();
  const minute=minuteRaw===''?null:Number(minuteRaw),stoppage=stoppageRaw===''?0:Number(stoppageRaw);
  const type=String(fd.get('event_type')||'goal'),teamSide=String(fd.get('team_side')||(m?'team':'home'));
  const isPostMatch=String(fd.get('period'))==='post_match';
  if(isPostMatch&&!['yellow_card','blue_card','red_card'].includes(type)){toast('A fine partita sono ammessi solo cartellini gialli, blu o rossi');return}
  const finalEvent=(m?(state.matchData?.events||[]):(state.fixtureEvents||[])).filter(x=>x.event_type==='period_end'&&x.validation_status!=='rejected').sort((a,b)=>(Number(b.minute)||0)-(Number(a.minute)||0))[0];
  const rulesForEnd=matchRules(m,competition(f.competition_id));
  const finalMinute=finalEvent?.minute!=null?Number(finalEvent.minute):Number(rulesForEnd.minutes_per_period||40)*Number(rulesForEnd.periods||2);
  const savedMinute=isPostMatch?finalMinute:minute;
  const savedStoppage=isPostMatch?0:stoppage;
  if(minute!==null&&(!Number.isInteger(minute)||minute<0||minute>300)){toast('Minuto non valido');return}
  if(!Number.isInteger(stoppage)||stoppage<0||stoppage>30){toast('Recupero non valido');return}
  try{
   if(m){
    const period=String(fd.get('period')||'first_half');
    const advanced=readEventAdvanced(form);
    const periodLen=Number(matchRules(m,competition(f.competition_id))?.minutes_per_period||40);
    const eventMinute=isPostMatch?savedMinute:type==='substitution'&&period==='halftime'?periodLen:cumulativeMinuteFromPeriod(minute,period,matchRules(m,competition(f.competition_id)));
    const eventStoppage=isPostMatch||type==='substitution'&&period==='halftime'?0:stoppage;
    const periodNo=period==='post_match'?Number(rulesForEnd.periods||2):period==='second_half'?2:period==='extra'?3:1;
    if(eventId){
     const ev=state.matchData?.events?.find(x=>String(x.id)===String(eventId));if(!ev)throw Error('Evento non trovato');
     const counted=Boolean(ev.payload?.counted_in_score);
     if(counted&&(type!==ev.event_type||teamSide!==ev.team_side))throw Error('Per un gol già conteggiato puoi modificare minuto/giocatore, non tipo o squadra');
     const payload=mergeEventAdvanced({...(ev.payload||{}),period,period_no:periodNo,minute_relative:false,minute_origin:'manual',notes:String(fd.get('notes')||'')},advanced);
     await adminWrite('app_match_events','PATCH',{
      event_type:type,team_side:teamSide,player_id:teamSide==='team'?(fd.get('player_id')||null):null,
      secondary_player_id:teamSide==='team'?(fd.get('secondary_player_id')||null):null,
      substitution_reason:advanced.substitution_reason,minute:eventMinute,stoppage_minute:eventStoppage,payload
     },{id:eventId});
    }else{
     if(m.status==='live'){
      await rpc('tm_app_submit_live_event',{p_match_id:m.id,p_event:{event_type:type,team_side:teamSide,player_id:fd.get('player_id')||null,secondary_player_id:fd.get('secondary_player_id')||null,minute:eventMinute,stoppage_minute:eventStoppage,notes:String(fd.get('notes')||''),count_score:true,captured_at:new Date().toISOString(),minute_mode:'manual',minute_origin:'manual',request_key:crypto.randomUUID(),substitution_reason:advanced.substitution_reason,payload:mergeEventAdvanced({period,period_no:periodNo,minute_relative:false},advanced)}});
     }else{
      await adminWrite('app_match_events','POST',{match_id:m.id,fixture_id:f.id,event_type:type,team_side:teamSide,player_id:teamSide==='team'?(fd.get('player_id')||null):null,secondary_player_id:teamSide==='team'?(fd.get('secondary_player_id')||null):null,substitution_reason:advanced.substitution_reason,minute:eventMinute,stoppage_minute:eventStoppage,payload:mergeEventAdvanced({period,period_no:periodNo,minute_relative:false,notes:String(fd.get('notes')||''),entered_from:'timeline_admin',count_score:false},advanced),proposed_by:state.identity.user,validation_status:'official',source:'manual'});
     }
    }
    state.matchData=await loadMatchInfo(m.id);
   }else{
    const period=String(fd.get('period')||(minute===null?'unknown':'first_half'));
    const periodNo=period==='unknown'?null:period==='post_match'?Number(rulesForEnd.periods||2):period==='second_half'?2:period==='extra'?3:1;
    const existingEvent=eventId?(state.fixtureEvents||[]).find(x=>String(x.id)===String(eventId)):null;
    const sequenceOrder=Number(existingEvent?.payload?.sequence_order)||fixtureEventSequence(state.fixtureEvents||[])+1;
    const goalOrderRaw=String(fd.get('goal_order')||'').trim();
    const goalOrder=goalOrderRaw?Number(goalOrderRaw):null;
    const periodPayload={
     origin:existingEvent?.payload?.origin||'timeline_admin',
     score_placeholder:Boolean(existingEvent?.payload?.score_placeholder),
     period,
     period_no:periodNo,
     minute_relative:period==='second_half'||period==='extra',
     sequence_order:sequenceOrder,
     goal_order:Number.isInteger(goalOrder)&&goalOrder>0?goalOrder:null
    };
    const payload={
     event_type:type,
     team_side:teamSide,
     minute:savedMinute,
     stoppage_minute:savedStoppage,
     source:'manual',
     source_raw:{period:periodNo},
     payload:periodPayload,
     proposed_by:state.identity.user
    };
    if(eventId){
     const existing=(state.fixtureEvents||[]).find(x=>String(x.id)===String(eventId));
     payload.payload={...(existing?.payload||{}),...periodPayload};
     payload.source_raw={...(existing?.source_raw||{}),period:periodNo};
     await adminWrite('app_match_events','PATCH',payload,{id:eventId});
    }else await adminWrite('app_match_events','POST',{...payload,fixture_id:f.id,match_id:null});
    state.fixtureEvents=await loadFixtureEvents(f.id);
    await saveExtraScore({closeEditor:false,toastResult:false});
   }
   state.timelineEditor=null;render();toast(eventId?'Evento aggiornato':'Evento aggiunto');
  }catch(error){toast('Evento non salvato: '+error.message)}
  return;
 }
 if(e.target.matches('form[data-staff-form="event"]')){
  const captured=e.target.querySelector('input[name="captured_at"]');
  if(captured&&!captured.value)captured.value=new Date().toISOString();
 }
 if(e.target.matches('[data-extra-event-form]')){
  e.preventDefault();if(state.identity?.role?.role!=='admin'||!state.scoreEditing)return;
  const f=resolveMatch().fixture;if(!f||involvesTeam(f,team()))return;
  const fd=new FormData(e.target),kind=String(fd.get('event_type')),side=String(fd.get('team_side')),raw=String(fd.get('minute')||'').trim();
  const minute=raw===''?null:Number(raw);
  if(!['goal','own_goal','yellow_card','blue_card','red_card'].includes(kind)||!['home','away'].includes(side)||minute!==null&&(!Number.isInteger(minute)||minute<0||minute>300)){toast('Evento non valido');return}
  const existing=state.fixtureEvents.find(x=>x.id===e.target.dataset.eventId);
  const payload={event_type:kind,team_side:side,minute,source_raw:{period:'first_half'},payload:{origin:'extra_manual'},source:'manual'};
  try{
   await adminWrite('app_match_events',existing?'PATCH':'POST',existing?{event_type:kind,team_side:side,minute,source_raw:payload.source_raw,payload:payload.payload}:{...payload,fixture_id:f.id,match_id:null,proposed_by:state.identity.user},existing?{id:existing.id}:{});
   state.fixtureEvents=await loadFixtureEvents(f.id);await saveExtraScore({closeEditor:false,toastResult:false});render();toast('Evento salvato');
  }catch(error){toast('Evento non salvato: '+error.message)}return;
 }
 if(e.target.id==='private-match-form'){
  e.preventDefault();
  if(state.identity?.role?.role!=='admin')return;
  const fd=new FormData(e.target),error=e.target.querySelector('#private-match-error'),button=e.target.querySelector('[type="submit"]');
  const periods=Number(fd.get('periods')),minutes=Number(fd.get('minutes_per_period'));
  const kickoff=new Date(String(fd.get('kickoff_at')||''));
  if(!fd.get('opponent_id')){error.textContent='Seleziona un’avversaria.';return}
  if(!Number.isFinite(kickoff.getTime())){error.textContent='Data e ora non valide.';return}
  if(!Number.isInteger(periods)||periods<1||periods>6||!Number.isInteger(minutes)||minutes<1||minutes>120){error.textContent='Numero o durata dei tempi non validi.';return}
  button.disabled=true;button.textContent='Creazione…';error.textContent='';
  try{
   const result=await rpc('tm_app_create_private_match',{
    p_season_id:state.season,p_opponent_id:String(fd.get('opponent_id')),p_home_away:String(fd.get('home_away')||'home'),
    p_kickoff_at:kickoff.toISOString(),p_venue_name:String(fd.get('venue_name')||'').trim()||null,p_venue_address:null,
    p_periods:periods,p_minutes_per_period:minutes,p_rolling_substitutions:fd.get('rolling_substitutions')==='on'
   });
   state.overlay=null;
   await switchSeason(state.season);
   toast('Partita di test creata');
   if(result?.fixture_id)await openMatch(result.fixture_id);
  }catch(err){error.textContent=err.message||String(err);button.disabled=false;button.textContent='Crea partita'}
  return;
 }
 if(e.target.matches('[data-staff-form]')){await staffSubmit(e,staffContext());return}
 if(e.target.id!=='login-form')return;e.preventDefault();const b=e.target.querySelector('[type=submit]'),error=$('#login-error');
 b.disabled=true;error.textContent='';
 try{const form=new FormData(e.target),profile=await login(String(form.get('username')||'').trim(),String(form.get('password')||''));state.identity=await loadIdentity();state.identity.profile??=profile;state.overlay=null;await reloadAll();toast('Accesso effettuato.')}
 catch(ex){error.textContent=ex.message;b.disabled=false}
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&state.overlay){state.overlay=null;render()}});
document.addEventListener('visibilitychange',()=>{manageCarousel();manageLivePolling();if(!document.hidden)pollLive()});
window.addEventListener('hashchange',()=>{const matchId=parseMatchRoute(location.hash);if(matchId){if(state.data?.fixtures?.some(f=>f.id===matchId)&&state.match!==matchId)openMatch(matchId);return;}const page=location.hash.slice(1);if(['home','competitions','calendar','roster','stats','club','admin','account'].includes(page)&&page!==state.page)navigate(page)});
async function bootstrap(){
 try{
  state.base=await loadBase();
  const stored=sessionStorage.getItem('tm_next_season');
  const initial=state.base.seasons.find(x=>x.id===stored)||state.base.seasons.find(x=>x.status==='active')||state.base.seasons[0];
  state.season=initial.id;state.identity=await loadIdentity().catch(()=>({user:null,role:null,profile:null}));
  const hash=location.hash.slice(1);if(['home','competitions','calendar','roster','stats','club','admin','account'].includes(hash))state.page=hash;
  await switchSeason(initial.id);
  const directMatch=parseMatchRoute(location.hash);
  if(directMatch&&state.data.fixtures.some(f=>f.id===directMatch))await openMatch(directMatch);
 }catch(e){console.error('Boot error',e);$('#app').innerHTML=`<div class="fatal"><b>Team Manager</b><h1>Connessione non disponibile</h1><p>Non è stato possibile caricare la squadra: ${E(e.message)}</p><button onclick="location.reload()">Riprova</button></div>`}
}
installCalendarImport(()=>staffContext());
installLineupPitch();
installAccountUI(()=>staffContext());
installNotifications(()=>staffContext());
installCallupMessageImport(()=>staffContext());
installRoleAffinityEditor();
window.addEventListener('resize',sizeClubEditor);
window.addEventListener('scroll',syncMatchHeaderCompact,{passive:true});
window.addEventListener('resize',syncMatchHeaderCompact);
window.visualViewport?.addEventListener('resize',syncMatchHeaderCompact);
window.visualViewport?.addEventListener('resize',sizeClubEditor);
bootstrap();



installPostmatchAI();
