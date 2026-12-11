import {matchPlayerLabel} from './match-player-label.js';
import {roundRobinDraft} from './phase-scheduler.js';
import {openKitConfigurator,collectionForClub} from './kit-editor.js';
import {get,rpc,adminWrite,reviewPasswordRequest,uploadClubBadge,runCsiCheck} from './api.js?csi=20261012historybulk1';
import {importPanel} from './calendar-import.js';
import {pitchMarkup,formationModules} from './lineup-pitch.js?callups=20261004moduli';
import {availabilityDefault,normalizedReason,unavailabilityReasons} from './availability.js';
import {staffTacticsPanel,tacticalPayload} from './tactics.js';
import {parseKickoff} from './import-domain.js';
import {reviewPanel} from './postmatch-review.js?live=20261026minuteform1';
import {eventAdvancedMarkup,eventBaseMotivationMarkup,readEventAdvanced,mergeEventAdvanced} from './event-details.js';
import {csiReviewPanel} from './csi-review.js?csi=20261011recovery1';
import {storedEventMinute,cumulativeMinuteFromPeriod,periodRelativeMinute,displayEventMinute} from './match-minutes.js?live=20261026periodend1';
import {logoPicker,handleLogoEditorEvent,prepareLogoForUpload} from './logo-editor.js?layout=20261003d';
import {renderRoleAffinityEditor,collectRoleAffinityForm,groupForPosition} from './player-role-heatmap.js?v=20261016roles1';
import {exportRoster,importRoster} from './roster-spreadsheet.js?v=20261017bulk1';
import {renderRosterRoles,bindRoleMatrix} from './roster-role-matrix.js?v=20261019autosave1';

export const staffLogoEvent=handleLogoEditorEvent;
export function openNewPlayer(){memory.area='players';memory.selected.players='';}
const esc=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const attrs=(rows,key,label)=>rows.map(row=>'<option value="'+esc(row[key])+'">'+esc(row[label])+'</option>').join('');
const option=(value,label,selected)=>'<option value="'+esc(value)+'"'+(String(value)===String(selected)?' selected':'')+'>'+esc(label)+'</option>';
const input=(name,label,value='',type='text',extra='')=>'<label class="staff-field"><span>'+esc(label)+'</span><input name="'+name+'" type="'+type+'" value="'+esc(value)+'" '+extra+'></label>';
const selection=(name,label,choices,current)=>'<label class="staff-field"><span>'+esc(label)+'</span><select name="'+name+'">'+choices.map(x=>option(x[0],x[1],current)).join('')+'</select></label>';
const help=text=>'<p class="staff-help">'+esc(text)+'</p>';
const title=(name,text)=>'<div class="staff-panel-heading"><div><span class="eyebrow">'+esc(name)+'</span><h2>'+esc(text)+'</h2></div></div>';
const btn=(action,label)=>'<button type="button" class="staff-soft" data-staff-action="'+esc(action)+'">'+esc(label)+'</button>';
const submit=label=>'<button type="submit" class="staff-submit">'+esc(label)+'</button>';
const initial={area:'team',selected:{seasons:'',competitions:'',opponents:'',venues:'',players:'',fixtures:'',injuries:'',suspensions:'',historyYear:''},matchTab:'callups',busy:false,liveDraft:null};
const memory=initial;
let reviewEditEvent=null,reviewHistoryEvent=null,reviewHistoryEntries=[];
let csiSnapshot=null,csiSourceEvents=[];
let scoreAuditRows=[],scoreAuditOpen=false;
let integrityData=null,integrityError='';
let phaseDraft=null;
function integrityPanel(){
 const count=Number(integrityData?.issue_count||0);
 const entries=(integrityData?.issues||[]).map(x=>'<div class="staff-event-row"><div><strong>'+esc(x.kind)+'</strong><span>'+esc(x.message)+'</span><small>Match: '+esc(x.match_id||'—')+' / Fixture: '+esc(x.fixture_id||'—')+'</small></div></div>').join('');
 return '<section class="glass panel staff-editor">'+title('DIAGNOSTICA','Integrità dei dati')+help('Controlla collegamenti, risultati discordanti, giocatori ed eventi orfani. Non modifica, elimina o approva nulla.')+btn('audit-integrity','Esegui controllo')+(integrityError?'<p class="data-warning">'+esc(integrityError)+'</p>':'')+(integrityData?'<p class="staff-help">Segnalazioni: '+count+' · '+esc(new Date(integrityData.checked_at).toLocaleString('it-IT'))+'</p>'+ (entries||help('Nessuna incongruenza rilevata.')):help('Controllo non ancora eseguito.'))+'<div class="staff-event-list">'+entries+'</div></section>';
}

const areas=[['team','Squadra'],['seasons','Stagioni'],['history','Storico squadre'],['competitions','Competizioni'],['opponents','Avversarie'],['venues','Campi'],['players','Rosa'],['fixtures','Calendario'],['import','Importa CSV'],['integrity','Integrità'],['availability','Disponibilità'],['users','Utenti']];
const types=[['available','Disponibile'],['starter','Titolare'],['bench','Panchina'],['absent','Indisponibile / non convocato']];
const reasons=[['','—'],...unavailabilityReasons];
const events=[['goal','Gol'],['own_goal','Autogol'],['penalty_scored','Rigore segnato'],['penalty_missed','Rigore sbagliato'],['yellow_card','Ammonizione'],['blue_card','Cartellino blu'],['blue_return','Rientro blu'],['red_card','Espulsione'],['substitution','Sostituzione / Uscita'],['period_end','Fine periodo'],['other','Altro']];
const statuses=[['scheduled','Programmata'],['live','In corso'],['finished','Terminata'],['postponed','Rinviata'],['cancelled','Annullata']];
const idOf=(list,id)=>list.find(x=>x.id===id)||null;
function findGeneralSeason(available,app,teamId){
 if(!app)return null;
 const options=(available||[]).filter(g=>g.team_id===teamId &&
  String(g.name||'').trim().toLowerCase()===String(app.name||'').trim().toLowerCase() &&
  (Math.min(Date.parse(g.end_date),Date.parse(app.end_date))-Math.max(Date.parse(g.start_date),Date.parse(app.start_date)))>=180*86400000);
 return options.length===1?options[0]:null;
}
const roleOf=ctx=>ctx.state.identity?.profile?.is_active===false?null:ctx.state.identity?.role?.role;
export const isStaff=ctx=>['admin','manager'].includes(roleOf(ctx));
export const mayEditCallups=ctx=>['admin','manager','coach','player'].includes(roleOf(ctx));
function selectExisting(kind,records,text){return '<label class="staff-field"><span>Modifica esistente o crea nuovo</span><select data-staff-select="'+kind+'">'+option('','+ Nuovo',memory.selected[kind])+records.map(x=>option(x.id,x[text]||x.name||x.id,memory.selected[kind])).join('')+'</select></label>'}
function wrapForm(id,heading,form,description){return '<section class="glass panel staff-editor'+(['team','opponents'].includes(id)?' staff-editor-club staff-editor-'+id:'')+'">'+(id==='opponents'?'':title('CONFIGURAZIONE',heading)+(description?help(description):''))+'<form data-staff-form="'+id+'" class="staff-form">'+form+submit('Salva')+'</form></section>'}
function seasonStartYear(season){
 const parsed=Number(String(season?.start_date||'').slice(0,4));
 if(Number.isInteger(parsed))return parsed;
 const match=String(season?.name||'').match(/(20\d{2})/);
 return match?Number(match[1]):new Date().getFullYear();
}
function clubHistoryFields(ctx,{teamId=null,opponentId=null}={}){
 if(!teamId&&!opponentId)return '';
 const current=ctx.state.base?.seasons?.find(s=>s.id===ctx.state.season);
 const start=seasonStartYear(current);
 const all=(ctx.state.base?.clubHistory||[]).filter(r=>teamId?r.team_id===teamId:r.opponent_id===opponentId);
 const byYear=new Map(all.map(r=>[Number(r.season_start_year),r]));
 const years=Array.from({length:5},(_,i)=>start-1-i);
 let visible=0;
 while(visible<years.length&&byYear.has(years[visible]))visible++;
 if(visible<5)visible++;
 const rows=years.slice(0,visible).map((year,index)=>{
  const row=byYear.get(year),label=year+'/'+String(year+1).slice(-2);
  return '<div class="staff-form-grid" data-history-row data-history-year="'+year+'">'+
   '<input type="hidden" name="history_'+index+'_id" value="'+esc(row?.id||'')+'">'+
   '<div class="staff-history-season"><strong>'+esc(label)+'</strong><small>stagione precedente '+(index+1)+'/5</small></div>'+
   input('history_'+index+'_tier','Livello (A1=1, A2=2, B=3)',row?.tier_level??'','number','step="0.001" min="0.001" max="999"')+
   input('history_'+index+'_position','Posizione finale',row?.final_position??'','number','min="1" max="100"')+
   input('history_'+index+'_total_positions','Posizioni totali / squadre',row?.total_positions??'','number','min="2" max="100"')+
   input('history_'+index+'_points','Punti ottenuti',row?.points??'','number','min="0" max="999"')+
   input('history_'+index+'_max_points','Punti disponibili',row?.max_points??'','number','min="1" max="999"')+
   input('history_'+index+'_goal_difference','DR finale',row?.goal_difference??'','number','min="-999" max="999"')+
   '</div>';
 }).join('');
 return '<details class="staff-history" open><summary>Storico forma anni passati</summary>'+
  help('Fino a 5 stagioni, aggiunte in ordine dalla più recente. Livello, posizione sul totale, resa punti e differenza reti alimentano la classifica pronostici; lo storico pesa soprattutto quando la stagione corrente ha poche gare.')+
  rows+'</details>';
}
function historyRows(form){
 return [...form.querySelectorAll('[data-history-row]')].map(row=>{
  const index=[...form.querySelectorAll('[data-history-row]')].indexOf(row);
  const value=s=>String(form.elements['history_'+index+'_'+s]?.value||'').trim();
  const raw={id:value('id'),tier:value('tier'),position:value('position'),total_positions:value('total_positions'),points:value('points'),max_points:value('max_points'),goal_difference:value('goal_difference')};
  const core=[raw.tier,raw.position,raw.points,raw.max_points],any=[...core,raw.total_positions,raw.goal_difference].some(v=>v!=='');
  if(!any)return null;
  if(core.some(v=>v===''))throw Error('Storico '+row.dataset.historyYear+': completa livello, posizione, punti e punti disponibili');
  const tier=Number(raw.tier),position=Number(raw.position),points=Number(raw.points),maxPoints=Number(raw.max_points);
  const totalPositions=raw.total_positions===''?null:Number(raw.total_positions);
  const goalDifference=raw.goal_difference===''?null:Number(raw.goal_difference);
  if(!Number.isFinite(tier)||tier<=0||!Number.isInteger(position)||position<1||!Number.isInteger(points)||points<0||!Number.isInteger(maxPoints)||maxPoints<1||points>maxPoints)
   throw Error('Storico '+row.dataset.historyYear+': valori non validi');
  if((totalPositions===null)!==(goalDifference===null))
   throw Error('Storico '+row.dataset.historyYear+': inserisci sia posizioni totali sia DR');
  if(!raw.id&&(totalPositions===null||goalDifference===null))
   throw Error('Storico '+row.dataset.historyYear+': per una nuova stagione indica posizioni totali e DR');
  if(totalPositions!==null&&(!Number.isInteger(totalPositions)||totalPositions<2||totalPositions>100||position>totalPositions))
   throw Error('Storico '+row.dataset.historyYear+': totale posizioni non valido');
  if(goalDifference!==null&&(!Number.isInteger(goalDifference)||goalDifference<-999||goalDifference>999))
   throw Error('Storico '+row.dataset.historyYear+': DR non valida');
  return {id:raw.id||null,season_start_year:Number(row.dataset.historyYear),tier_level:tier,final_position:position,total_positions:totalPositions,points,max_points:maxPoints,goal_difference:goalDifference};
 }).filter(Boolean);
}
async function persistClubHistory(form,{teamId=null,opponentId=null}={}){
 const rows=historyRows(form);
 for(const row of rows){
  const {id,...payload}=row;
  Object.assign(payload,teamId?{team_id:teamId,opponent_id:null}:{team_id:null,opponent_id:opponentId}, {updated_at:new Date().toISOString()});
  await adminWrite('app_club_season_history',id?'PATCH':'POST',payload,id?{id}:{});
 }
}
function bulkHistoryPanel(ctx){
 const base=ctx.state.base||{},t=base.team||{},opps=(base.opponents||[]).slice().sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'it'));
 const current=base.seasons?.find(s=>s.id===ctx.state.season),currentStart=seasonStartYear(current);
 const years=Array.from({length:5},(_,i)=>currentStart-1-i);
 const year=Number(memory.selected.historyYear)||years[0];
 memory.selected.historyYear=String(year);
 const all=base.clubHistory||[];
 const clubs=[{id:t.id,name:t.name,team_id:t.id,opponent_id:null},...opps.map(o=>({id:o.id,name:o.name,team_id:null,opponent_id:o.id}))];
 const rowFor=club=>all.find(r=>Number(r.season_start_year)===year&&(club.team_id?r.team_id===club.team_id:r.opponent_id===club.opponent_id));
 const rows=clubs.map((club,index)=>{
  const r=rowFor(club),played=r?.matches_played??(r?.max_points!=null?Math.round(Number(r.max_points)/3):'');
  return '<tr data-history-bulk-row data-team-id="'+esc(club.team_id||'')+'" data-opponent-id="'+esc(club.opponent_id||'')+'" data-history-id="'+esc(r?.id||'')+'">'+
   '<td class="history-club">'+esc(club.name)+'</td>'+
   '<td><input name="h_'+index+'_tier" inputmode="decimal" type="number" step="0.001" min="0.001" value="'+esc(r?.tier_level??'')+'"></td>'+
   '<td><input name="h_'+index+'_position" inputmode="numeric" type="number" min="1" value="'+esc(r?.final_position??'')+'"></td>'+
   '<td><input name="h_'+index+'_total" inputmode="numeric" type="number" min="2" value="'+esc(r?.total_positions??'')+'"></td>'+
   '<td><input name="h_'+index+'_played" inputmode="numeric" type="number" min="1" value="'+esc(played)+'"></td>'+
   '<td><input name="h_'+index+'_points" inputmode="numeric" type="number" min="0" value="'+esc(r?.points??'')+'"></td>'+
   '<td><input name="h_'+index+'_gf" inputmode="numeric" type="number" min="0" value="'+esc(r?.goals_for??'')+'"></td>'+
   '<td><input name="h_'+index+'_ga" inputmode="numeric" type="number" min="0" value="'+esc(r?.goals_against??'')+'"></td>'+
   '<td><input name="h_'+index+'_gd" inputmode="numeric" type="number" value="'+esc(r?.goal_difference??'')+'"></td>'+
  '</tr>';
 }).join('');
 return '<section class="glass panel staff-editor staff-history-bulk">'+title('CONFIGURAZIONE','Storico squadre')+
  help('Seleziona una stagione e compila le squadre in sequenza. TAB passa direttamente al campo successivo. Il massimo punti è calcolato come partite giocate × 3. Se inserisci GF e GS, la DR viene calcolata automaticamente; in alternativa puoi compilare solo DR.')+
  '<label class="staff-field history-year-select"><span>Annata</span><select data-staff-select="historyYear">'+
   years.map(y=>option(String(y),y+'/'+String(y+1).slice(-2),String(year))).join('')+'</select></label>'+
  '<form data-staff-form="history-bulk" class="staff-form"><div class="history-bulk-scroll"><table class="history-bulk-table"><thead><tr>'+
   '<th>Squadra</th><th>Liv.</th><th>Pos.</th><th>Squadre</th><th>PG</th><th>Pt</th><th>GF</th><th>GS</th><th>DR</th>'+
   '</tr></thead><tbody>'+rows+'</tbody></table></div>'+submit('Salva annata')+'</form></section>';
}
export function adminPage(ctx){
 if(!isStaff(ctx))return '<div class="empty">Gestione riservata allo staff autorizzato.</div>';
 const data=ctx.state.data||{},base=ctx.state.base||{},t=base.team||{};
 const S=memory.selected,seasons=base.seasons||[],comps=(data.competitions||[]).filter(c=>c?.phase_rules?.system_private_test!==true),opps=base.opponents||[],venues=base.venues||[],players=data.players||[],fixtures=data.fixtures||[];
 const unlinked=(data.matches||[]).filter(m=>!m.fixture_id);
 let form='';
 if(memory.area==='history')form=bulkHistoryPanel(ctx);
 if(memory.area==='team'){
  form=wrapForm('team','Identità squadra',
   '<div class="staff-team-layout">'+
    '<div class="staff-team-details">'+
     input('name','Nome completo',t.name,'text','required maxlength="100"')+
     input('short_name','Sigla',t.short_name,'text','required maxlength="12"')+
     input('home_venue_name','Nome campo',t.home_venue_name||'')+
     input('home_venue_street','Via / viale / strada',t.home_venue_street||'')+
     input('home_venue_city','Comune / località',t.home_venue_city||'')+
     input('home_venue_province','Provincia (sigla)',t.home_venue_province||'','text','maxlength="2" pattern="[a-zA-Z]{2}"')+
     btn('configure-kits','Configura maglie')+
     input('logo_url','URL stemma (alternativa)',t.logo_url||'','url')+
    '</div>'+
    '<div class="staff-team-brand">'+
     logoPicker(t.logo_url||'',[t.primary_color,t.secondary_color,t.accent_color],t.logo_shape||'rounded',true,t.logo_background_color)+
    '</div></div>',
   'La modifica dei dati ufficiali è soggetta ai permessi di squadra presenti in Supabase.');
 }
 if(memory.area==='seasons'){
  const selected=idOf(seasons,S.seasons);const fields=selectExisting('seasons',seasons,'name');
   form=wrapForm('seasons','Stagioni',fields+
   '<div class="staff-form-grid">'+input('name','Nome stagione',selected?.name||'','text','required')+
   input('start_date','Inizio',selected?.start_date||'','date','required')+
   input('end_date','Fine',selected?.end_date||'','date','required')+
   selection('status','Stato',[['future','Futura'],['archived','Archiviata']],selected?.status==='active'?'future':selected?.status||'future')+'</div>',
   'La stagione attiva non può essere disattivata da questo modulo. Usa «Imposta come attiva» per il passaggio atomico.')+
   (selected&&selected.status!=='active'?'<div class="staff-after">'+btn('activate-season','Imposta come stagione attiva')+'</div>':'');
 }
 if(memory.area==='competitions'){
  const c=idOf(comps,S.competitions);let settings=c?.discipline_rules||{};
  const appSeason=seasons.find(x=>x.id===ctx.state.season);
  const generalSeason=findGeneralSeason(data.generalSeasons,appSeason,t.id);
  const generalCandidates=(data.generalCompetitions||[]).filter(x=>x.season_id===generalSeason?.id);
  const chosenBridge=(data.competitionLinks||[]).find(x=>x.app_competition_id===c?.id);
  const tieOrder=(Array.isArray(settings.standings_tiebreakers)&&settings.standings_tiebreakers.length===4?settings.standings_tiebreakers:['gd','h2h','gf','gs']);
  const tieLabels={gd:'Differenza reti',h2h:'Scontri diretti · classifica avulsa',gf:'Gol fatti',gs:'Gol subiti'};
  const tieMarkup='<div class="staff-tiebreak"><strong>Parità punti · ordine criteri</strong><small>Trascina per modificare la priorità (oppure usa le frecce).</small><input type="hidden" name="standings_tiebreakers" value="'+esc(tieOrder.join(','))+'"><div data-tiebreak-list>'+tieOrder.map((key,i)=>'<div class="staff-tie-item" draggable="true" data-tie-key="'+esc(key)+'"><span class="staff-tie-grip">⠿</span><span>'+esc(tieLabels[key]||key)+'</span><button type="button" data-staff-tie-move="up" aria-label="Sposta in alto" '+(i===0?'disabled':'')+'>↑</button><button type="button" data-staff-tie-move="down" aria-label="Sposta in basso" '+(i===3?'disabled':'')+'>↓</button></div>').join('')+'</div></div>';
  form=wrapForm('competitions','Regolamenti delle competizioni',selectExisting('competitions',comps,'name')+
   '<div class="staff-form-grid">'+input('name','Denominazione',c?.name||'','text','required')+
   selection('kind','Categoria',[['league','Campionato'],['cup','Coppa'],['friendly','Amichevole'],['tournament','Torneo'],['other','Altro']],c?.kind||'league')+
   input('format','Formato',c?.format||'round_robin','text','required maxlength="80"')+
   input('tier_level','Livello (A1=1, A2=2, B=3; avanzamenti 3.1, 3.2)',c?.tier_level??'','number','step="0.001" min="0.001" max="999"')+
   input('group_code','Girone della prima fase (es. D / E)',c?.group_code||'','text','maxlength="12"')+
   selection('postseason_mode','Formula della fase successiva',[
    ['none','Nessuna prosecuzione'],['knockout','Eliminazione diretta'],
    ['league_then_final','Nuovo girone a 0 punti, poi eventuale finale']
   ],c?.postseason_mode||'none')+
   input('periods','Numero tempi',c?.periods??2,'number','min="1" max="6" required')+
   input('minutes_per_period','Minuti per tempo',c?.minutes_per_period??40,'number','min="1" max="120" required')+
   input('win_points','Punti vittoria',c?.win_points??3,'number','min="0" max="20" required')+
   input('draw_points','Punti pareggio',c?.draw_points??1,'number','min="0" max="20" required')+
   input('loss_points','Punti sconfitta',c?.loss_points??0,'number','min="0" max="20" required')+
   input('blue_duration','Blu: sospensione in minuti',settings.blue_duration_minutes||'','number','min="1" max="30"')+
   input('yellow_thresholds','Soglie diffida (es. 5,4,3,2)',Array.isArray(settings.yellow_thresholds)?settings.yellow_thresholds.join(','):'','text','maxlength="80"')+
   selection('knockout_two_legged','Eliminazione diretta',[['false','Gara secca'],['true','Andata e ritorno']],String(c?.knockout_two_legged??false))+
   selection('extra_time_enabled','Tempi supplementari',[['false','Disabilitati'],['true','Abilitati']],String(c?.extra_time_enabled??false))+
   input('extra_time_periods','Tempi supplementari: numero',c?.extra_time_periods??2,'number','min="1" max="4" required')+
   input('extra_time_minutes','Durata supplementare (minuti)',c?.extra_time_minutes??15,'number','min="1" max="45" required')+
   selection('penalties_enabled','Rigori dopo i supplementari',[['false','Disabilitati'],['true','Abilitati']],String(c?.penalties_enabled??false))+
   selection('playoff_playout_enabled','Playoff e playout',[['false','No'],['true','Sì']],String(c?.playoff_playout_enabled??false))+
   selection('general_competition_id','Competizione gestionale collegata',
    [['','Nessuna (blocco conservativo delle squalifiche attive)'],...generalCandidates.map(x=>[x.id,x.name])],
    chosenBridge?.general_competition_id||'')+'</div>'+( ['league','tournament','cup'].includes(c?.kind||'league')?tieMarkup:'' ),
   'Le competizioni conservano la propria durata e regole. Non vengono cancellati calendario o partite.');
  if(c){
   const linked=new Set((data.competitionOpponents||[]).filter(x=>x.competition_id===c.id).map(x=>x.opponent_id));
   const choices=opps.map(o=>'<label class="staff-check staff-participant">'+
    '<input type="checkbox" name="opponent_ids" value="'+esc(o.id)+'" '+(linked.has(o.id)?'checked disabled':'')+'>'+
    '<span>'+esc(o.name)+(linked.has(o.id)?' · già associata':'')+'</span></label>').join('');

   const parent=c;
   const children=comps.filter(x=>x.parent_competition_id===parent.id);
   const chosenPhase=idOf(children,S.phases);
   const configured=(data.phaseSources||[]).filter(x=>x.phase_competition_id===chosenPhase?.id);
   const sourceChoices=comps.filter(x=>x.season_id===ctx.state.season&&(!x.parent_competition_id||x.id===parent.id))
    .map(x=>[x.id,(x.tier_level!=null?x.tier_level+' · ':'')+x.name+(x.group_code?' · Girone '+x.group_code:'')]);
   const suggestedRole=chosenPhase?.phase_role||(parent.phase_format==='league_then_final'?'final':'playoff');
   const targetRank=suggestedRole==='consolation'||suggestedRole==='playout'?6:1;
   const sourceA=configured[0]?.source_competition_id||parent.id;
   const sourceB=configured[1]?.source_competition_id||'';
   const usedLevels=new Set(children.map(x=>Number(x.tier_level)));
   const levelStep=parent.parent_competition_id?0.01:0.1;
   let suggestedLevel=Number(parent.tier_level??3)+levelStep;
   while(usedLevels.has(Number(suggestedLevel.toFixed(3))))suggestedLevel+=levelStep;
   const phaseEditor=selectExisting('phases',children,'name')+
    '<div class="staff-form-grid">'+
    input('phase_name','Nome sottocompetizione',chosenPhase?.name||'', 'text','required maxlength="100"')+
    selection('phase_role','Tipo',[['playoff','Play Off'],['consolation','Torneo Primavera / consolazione'],
     ['playout','Play Out'],['final','Finale']],suggestedRole)+
    selection('phase_format','Formula',[['league','Girone nuovo: tutti da 0'],
     ['knockout','Eliminazione diretta'],['league_then_final','Girone nuovo + finale']],chosenPhase?.phase_format||(suggestedRole==='final'?'knockout':'league_then_final'))+
    input('phase_tier','Livello modificabile (es. 3.1, 3.2)',chosenPhase?.tier_level??suggestedLevel.toFixed(1),'number','step="0.001" min="0.001" max="999" required')+
    selection('phase_source_a','Girone di origine 1',sourceChoices,sourceA)+
    selection('phase_source_b','Girone di origine 2',[['','Da indicare quando censito'],...sourceChoices],sourceB)+
    input('phase_min_rank','Dalla posizione',configured[0]?.min_rank??targetRank,'number','min="1" max="100" required')+
    input('phase_max_rank','Alla posizione (vuoto = tutte le restanti)',configured[0]?.max_rank??(suggestedRole==='final'?2:targetRank===1?5:''),'number','min="1" max="100"')+
    '</div>'+
    '<p class="staff-help">Ogni sottocompetizione ha ID, calendario e classifica propri. Si riparte da zero: nessun punto o risultato della stagione regolare viene trasferito. Imposta entrambi i gironi sorgente prima di qualificare le squadre.</p>';
   form+=wrapForm('phase','Fasi collegate · Play Off / Primavera',phaseEditor,
    'Una fase può iniziare con un girone oppure direttamente a eliminazione; le fasi sono sempre collegate alla competizione madre.');
   if(chosenPhase){
    const entries=(data.phaseEntries||[]).filter(x=>x.phase_competition_id===chosenPhase.id);
    const sourceStatus=configured.map(source=>{
     const comp=comps.find(c=>c.id===source.source_competition_id);
     const matches=(data.fixtures||[]).filter(f=>f.competition_id===source.source_competition_id);
     const finished=matches.filter(f=>f.status==='finished'&&f.home_score!=null&&f.away_score!=null).length;
     return '<span>'+esc(comp?.name||'Girone sconosciuto')+': '+finished+'/'+matches.length+' partite concluse</span>';
    }).join('');
    const clubName=x=>x.team_id===t.id?t.name:(opps.find(o=>o.id===x.opponent_id)?.name||'Squadra non censita');
    const nameFromId=(tid,oid)=>clubName({team_id:tid,opponent_id:oid});
    const draft=phaseDraft?.phaseId===chosenPhase.id?phaseDraft.rows:null;
    const preview=draft?'<details class="phase-preview" open><summary>Bozza: '+draft.length+
     ' partite, '+new Set(draft.map(x=>x.round_no)).size+' giornate. Date non assegnate.</summary>'+
     '<div class="phase-draft-scroll">'+draft.map(x=>'<div class="staff-event-row">'+
      '<small>G'+x.round_no+'</small><span>'+esc(nameFromId(x.home_team_id,x.home_opponent_id))+
      ' — '+esc(nameFromId(x.away_team_id,x.away_opponent_id))+
      (x.previous_fixture_id?' · campo invertito':'')+'</span></div>').join('')+'</div></details>':'';
    form+='<section class="glass panel staff-phase-summary"><h3>Qualificazioni e calendario 2.0</h3>'+
     '<p class="staff-help">Qualificati confermati: <strong>'+entries.length+'</strong>. '+
     (configured.length<2&&chosenPhase.phase_role!=='final'?'Manca ancora il secondo girone sorgente. ':'')+
     'La classifica riparte da 0; nessuna gara viene ripresa dalla fase precedente.</p>'+
     '<div class="phase-sources-status">'+sourceStatus+'</div>'+
     '<div class="staff-after">'+btn('qualify-phase','Conferma qualificati dopo la Regular Season')+
     (chosenPhase.phase_format!=='knockout'?btn('draft-phase','Anteprima girone 2.0'):'')+'</div>'+
     (entries.length?'<p class="staff-help">Squadre: '+entries.map(clubName).map(esc).join(', ')+'</p>':'')+
     preview+'</section>';
   }
   form+=wrapForm('participants','Squadre partecipanti', 
    '<p class="staff-help">Le associazioni esistenti restano nello storico. Seleziona nuove avversarie da aggiungere senza rimuovere quelle già collegate.</p>'+
    '<div class="participant-grid">'+choices+'</div>',
    'L’aggiunta è transazionale. I risultati e le giornate esistenti non vengono alterati.');
  }
 }
 if(memory.area==='opponents'){
  const o=idOf(opps,S.opponents);
  form=wrapForm('opponents','Anagrafiche avversarie',
   '<div class="staff-club-selector">'+selectExisting('opponents',opps,'name')+'</div>'+
   '<div class="staff-team-layout">'+
    '<div class="staff-team-details">'+
     input('name','Nome',o?.name||'','text','required')+
     input('short_name','Sigla',o?.short_name||'','text','maxlength="15"')+
     input('home_venue_name','Nome campo',o?.home_venue_name||'')+
     input('home_venue_street','Via / viale / strada',o?.home_venue_street||'')+
     input('home_venue_city','Comune / località',o?.home_venue_city||'')+
     input('home_venue_province','Provincia (sigla)',o?.home_venue_province||'','text','maxlength="2" pattern="[a-zA-Z]{2}"')+
     btn('configure-kits','Configura maglie')+
     input('logo_url','Stemma (URL alternativo)',o?.logo_url||'','url')+
    '</div>'+
    '<div class="staff-team-brand">'+
     logoPicker(o?.logo_url||'',[o?.primary_color,o?.secondary_color,o?.accent_color],t.logo_shape||'rounded',false,o?.logo_background_color)+
    '</div></div>'+(o?clubHistoryFields(ctx,{opponentId:o.id}):help('Salva prima la nuova avversaria; poi potrai aggiungere lo storico delle stagioni precedenti.')),
   'Ogni avversaria mantiene la sua identità tra stagioni e competizioni.');
 }
 if(memory.area==='venues'){
  const venue=idOf(venues,S.venues);
  form=wrapForm('venues','Campi di gioco',
   selectExisting('venues',venues,'name')+
   '<div class="staff-form-grid">'+
    input('name','Nome campo',venue?.name||'','text','required maxlength="120"')+
    input('address_line','Indirizzo',venue?.address_line||'','text','maxlength="180"')+
    input('city','Comune / località',venue?.city||'','text','maxlength="100"')+
    input('province','Provincia',venue?.province||'','text','maxlength="2" pattern="[a-zA-Z]{2}"')+
    selection('surface_type','Superficie',[['','Non indicata'],['natural','Naturale'],['synthetic','Sintetico'],['hybrid','Ibrido']],venue?.surface_type||'')+
    selection('width_profile','Larghezza',[['','Non indicata'],['narrow','Stretto'],['standard','Standard'],['wide','Largo']],venue?.width_profile||'')+
    selection('length_profile','Lunghezza',[['','Non indicata'],['short','Corto'],['standard','Standard'],['long','Lungo']],venue?.length_profile||'')+
    selection('is_opponent_venue','Utilizzo',[['false','Campo proprio / neutro'],['true','Campo avversario']],String(venue?.is_opponent_venue??true))+
   '</div>',
   'Il profilo del campo entra nel pronostico solo quando esistono precedenti reali sufficienti su campi con caratteristiche simili. Nessun vantaggio viene assegnato a priori a sintetico, largo, lungo, stretto o corto.');
 }
 if(memory.area==='players'){
  const list=[...players].sort((a,b)=>String(a.last_name).localeCompare(String(b.last_name),'it'));
  const p=idOf(players,S.players);const r=data.roster?.find(x=>x.player_id===p?.id);
  const season=seasons.find(x=>x.id===ctx.state.season);
  const contract=(data.contracts||[]).filter(x=>x.player_id===p?.id&&x.season_id===ctx.state.season).sort((a,b)=>String(b.start_date).localeCompare(String(a.start_date)))[0];
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Rome',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const firstDay=p?(p.created_at?.slice(0,10)>season?.start_date?p.created_at.slice(0,10):season?.start_date):today;
  const starting=contract?.start_date||firstDay||today;
  const ending=contract?.end_date||season?.end_date||'';
  const previousPeriods=(data.contracts||[]).filter(x=>x.player_id===p?.id&&x.season_id===ctx.state.season).sort((a,b)=>String(a.start_date).localeCompare(String(b.start_date)));
  const periodHistory=previousPeriods.length?'<div class="staff-help"><strong>Periodi registrati:</strong> '+previousPeriods.map(x=>esc(x.start_date)+' → '+esc(x.end_date)).join(' · ')+'</div>':'';
  form=renderRosterRoles(ctx)+'<div class="staff-roster-bulk"><button type="button" class="staff-soft" data-staff-action="roster-export">Scarica XLSX rosa</button><button type="button" class="staff-soft" data-staff-action="roster-import">Importa XLSX modificato</button><input type="file" data-roster-file accept=".xlsx,.xls" hidden><small>Gli ID esistenti identificano i giocatori; lascia vuoto l’ID per aggiungerne uno.</small></div>'+wrapForm('players','Gestione anagrafica e rosa',
   selectExisting('players',list,'last_name')+
   '<div class="staff-form-grid">'+input('first_name','Nome',p?.first_name||'','text','required')+
   input('last_name','Cognome',p?.last_name||'','text','required')+
   input('birth_date','Data di nascita',p?.birth_date?.slice(0,10)||'','date')+
   selection('generic_role_manual','Ruolo',[['','Non specificato'],['P','Portiere'],['D','Difensore'],['C','Centrocampista'],['A','Attaccante']],p?.generic_role_manual||'')+
   selection('preferred_foot','Piede',[['','Non indicato'],['right','Destro'],['left','Sinistro'],['both','Ambidestro']],p?.preferred_foot||'')+
   input('height_cm','Altezza (cm)',p?.height_cm??'','number','min="100" max="245"')+
   selection('active','Nella rosa della stagione',[['true','Sì'],['false','No']],r?.active===false?'false':'true')+
   input('contract_start','In rosa dal',starting,'date','required')+
   input('contract_end','In rosa fino al',ending,'date','required')+
   selection('contract_mode','Periodo',[['edit','Modifica ultimo periodo'],['new','Aggiungi nuovo periodo']],p?'edit':'new')+'</div>'+renderRoleAffinityEditor(p?.id,data.roleAffinities||[],data.rolePositions||[])+periodHistory,
   'Le date delimitano le gare in cui il giocatore è convocabile. Fuori da questo periodo non compare fra disponibili o indisponibili. La modifica non cancella lo storico.');
 }
 if(memory.area==='users'){
  if(roleOf(ctx)!=='admin'){
   form='<section class="glass panel staff-editor">'+help('Gestione account riservata agli amministratori.')+'</section>';
  }else{
   const profiles=(data.profiles||[]).slice().sort((a,b)=>String(a.display_name||'').localeCompare(String(b.display_name||''),'it'));
   const requests=(data.passwordRequests||[]).filter(x=>x.status==='pending');
   form='<section class="glass panel staff-editor">'+title('ACCOUNT','Utenti registrati')+
    help('Identità gestite da Supabase Auth: password e token non sono consultabili.')+

    '<div class="staff-account-list">'+profiles.map(p=>{
      const record=(data.userRoles||[]).find(r=>r.user_id===p.id);
      if(!record)return '';
      const taken=new Set((data.userRoles||[]).filter(r=>r.user_id!==p.id&&r.player_id).map(r=>r.player_id));
      const options=(data.players||[]).filter(x=>!taken.has(x.id)).sort((a,b)=>String(a.last_name||'').localeCompare(String(b.last_name||''),'it')).map(x=>[x.id,(x.last_name||'')+' '+(x.first_name||'')]);
      return '<form class="account-admin-row" data-staff-form="account" data-user-id="'+esc(p.id)+'">'+
       '<div class="account-admin-title"><strong>'+esc(p.display_name||p.username||'Account')+'</strong>'+
       '<small>@'+esc(p.username||'—')+'</small></div><div class="staff-form-grid">'+
       selection('role','Ruolo',[['fan','Fan'],['player','Giocatore'],['coach','Allenatore'],['manager','Manager'],['admin','Admin']],record.role)+
       selection('player_id','Giocatore collegato',[['','Nessuno'],...options],record.player_id||'')+
       selection('active','Accesso',[['true','Attivo'],['false','Disattivato']],String(p.is_active))+
       '</div>'+submit('Salva account')+'</form>';
    }).join('')+
    (!profiles.length?'<p class="empty">Elenco non disponibile.</p>':'')+'</div></section>'+
    '<section class="glass panel staff-editor staff-requests">'+title('RECUPERO','Richieste di ripristino password')+
    help('La password temporanea viene generata sul server e mostrata una sola volta. Il profilo sarà obbligato a cambiarla.')+
    requests.map(r=>'<div class="staff-request"><div><b>'+esc(profiles.find(p=>p.id===r.user_id)?.display_name||'Utente')+'</b><small>'+
      esc(r.requested_at?new Date(r.requested_at).toLocaleDateString('it-IT'):'')+'</small></div><div class="staff-event-buttons">'+
      '<button type="button" class="staff-soft" data-staff-action="password-resolve" data-request-id="'+esc(r.id)+'">Approva</button>'+
      '<button type="button" class="staff-danger" data-staff-action="password-reject" data-request-id="'+esc(r.id)+'">Rifiuta</button></div></div>').join('')+
    (!requests.length?'<p class="staff-help">Nessuna richiesta in sospeso.</p>':'')+'</section>';
  }
 }
 if(memory.area==='import')form=importPanel(ctx);
 if(memory.area==='integrity')form=integrityPanel();
 if(memory.area==='availability'){
  const s=base.seasons.find(x=>x.id===ctx.state.season),general=findGeneralSeason(data.generalSeasons,s,t.id);
  if(!general){
   form='<section class="glass panel staff-editor"><h2>Stagione gestionale non associata</h2>'+
    help('Infortuni e squalifiche usano la tabella seasons, diversa da app_seasons. Occorrono squadra e denominazione stagione uguali e almeno 180 giorni sovrapposti; associazioni ambigue sono bloccate.')+'</section>';
  }else{
   const personChoices=players.map(x=>[x.id,(x.last_name||'')+' '+(x.first_name||'')])
    .sort((a,b)=>a[1].localeCompare(b[1],'it'));
   const inj=(data.injuries||[]).filter(x=>x.team_id===t.id),susp=(data.suspensions||[]).filter(x=>x.team_id===t.id);
   const oldIn=idOf(inj,S.injuries),oldSusp=idOf(susp,S.suspensions);
   const iLabel=inj.map(x=>({...x,label:(players.find(p=>p.id===x.player_id)?.last_name||'Giocatore')+' · '+x.injury_date+' · '+x.status}));
   const sLabel=susp.map(x=>({...x,label:(players.find(p=>p.id===x.player_id)?.last_name||'Giocatore')+' · '+x.issued_date+' · '+x.status}));
   form=wrapForm('injuries','Infortuni',selectExisting('injuries',iLabel,'label')+
    '<div class="staff-form-grid">'+selection('player_id','Giocatore',personChoices,oldIn?.player_id||'')+
    input('injury_date','Data infortunio',oldIn?.injury_date||'','date','required')+
    selection('status','Condizione',[['active','Infortunato'],['recovering','Recupero'],['fit','Disponibile'],['closed','Archiviato']],oldIn?.status||'active')+
    input('expected_return','Rientro stimato',oldIn?.expected_return||'','date')+
    input('actual_return','Rientro effettivo',oldIn?.actual_return||'','date')+
    input('public_summary','Descrizione pubblica',oldIn?.public_summary||'','text','maxlength="500"')+'</div>',
    'L’infortunio resta nello storico. La sua segnalazione non impedisce automaticamente la convocazione.')+
   wrapForm('suspensions','Squalifiche',selectExisting('suspensions',sLabel,'label')+
    '<div class="staff-form-grid">'+selection('player_id','Giocatore',personChoices,oldSusp?.player_id||'')+
    selection('suspension_type','Tipologia',[['red_card','Espulsione'],['yellow_accumulation','Diffida'],['disciplinary','Provvedimento'],['club','Club'],['other','Altro']],oldSusp?.suspension_type||'disciplinary')+
    input('issued_date','Data provvedimento',oldSusp?.issued_date||new Date().toISOString().slice(0,10),'date','required')+
    input('matches_count','Turni assegnati',oldSusp?.matches_count??1,'number','min="0" max="99" required')+
    input('matches_served','Turni scontati',oldSusp?.matches_served??0,'number','min="0" max="99" required')+
    selection('status','Stato',[['active','Attiva'],['served','Scontata'],['cancelled','Revocata']],oldSusp?.status||'active')+
    input('reason','Motivazione',oldSusp?.reason||'','text','maxlength="500"')+
    input('start_date','Dal',oldSusp?.start_date||'','date')+
    input('end_date','Al',oldSusp?.end_date||'','date')+'</div>',
    'Squalifica inserita nel modello gestionale esistente. Senza competizione associata vale per tutte quelle applicabili.');
  }
 }
 if(memory.area==='fixtures'){
  const own=fixtures.filter(x=>ctx.involvesTeam(x,base.team));
  const f=idOf(own,S.fixtures);
  const venueSelector=selection('registered_venue','Campo censito',[['','Inserimento manuale'],...venues.map(v=>[v.id,[v.name,v.city,v.address_line].filter(Boolean).join(' · ')])],'');
  const local=f?.kickoff_at?new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Rome',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(f.kickoff_at)).replace(' ','T'):'';
  form=wrapForm('fixtures','Calendario e risultati',
   selectExisting('fixtures',own.map(f=>({...f,name:(f.is_test?'[TEST] ':'')+f.home_team+' – '+f.away_team+' · '+(f.round_no??'')})),'name')+
   (!f?'<p class="staff-help">Nuova partita: scegli giornata, competizione, squadre, data e campo. Per molti incontri usa Importa CSV.</p>'+
   '<div class="staff-form-grid">'+
    selection('competition_id','Competizione',comps.map(c=>[c.id,c.name]),comps[0]?.id)+
    input('round_no','Giornata',1,'number','min="1" max="250" required')+
    selection('home_club_id','Squadra di casa',[[t.id,t.name],...opps.map(o=>[o.id,o.name])],t.id)+
    selection('away_club_id','Ospite',[[t.id,t.name],...opps.map(o=>[o.id,o.name])],opps[0]?.id)+
    input('kickoff_at','Data e ora (Italia)','', 'datetime-local','required')+
    venueSelector+input('venue_name','Campo','')+input('venue_address','Indirizzo','')+'</div>':
   '<div class="staff-form-grid">'+input('kickoff_at','Data e ora',local,'datetime-local','required')+
   venueSelector+input('venue_name','Campo',f.venue_name||'')+
   input('venue_address','Indirizzo',f.venue_address||'')+
   input('home_score','Gol casa',f.home_score??'','number','min="0" max="99"')+
   input('away_score','Gol ospite',f.away_score??'','number','min="0" max="99"')+
   selection('status','Stato',statuses,f.status)+'</div>'),
   'La fixture è la fonte ufficiale di calendario e risultati. Per modifiche durante il live usa il Match Center.');
 }
 const tabs='<div class="staff-switch" role="tablist">'+areas.filter(x=>x[0]!=='users'||roleOf(ctx)==='admin').map(([key,label])=>
 '<button type="button" role="tab" aria-selected="'+(key===memory.area)+'" data-staff-area="'+key+'" class="'+(key===memory.area?'selected':'')+'">'+label+'</button>').join('')+'</div>';
 return  tabs+(unlinked.length?'<div class="staff-link-warning" role="status"><strong>'+unlinked.length+' tabellino/i senza fixture collegata</strong><p>Le partite programmate vengono associate solo se dati e avversaria sono univoci. Quelle concluse con risultati discordanti richiedono revisione prima del collegamento.</p>'+unlinked.map(m=>'<div>'+esc(m.round_label||'Giornata non indicata')+' · '+esc(m.status)+' · '+esc(m.kickoff_at?.slice(0,10)||'Data assente')+'</div>').join('')+'</div>':'')+form+'<p class="staff-footnote">Moduli operativi di partita e convocazioni: apri un incontro dal calendario e scegli «Gestione».</p>';
}
const playerText=p=>matchPlayerLabel(p);
function picker(name,label,choices,value){return selection(name,label,choices,value)}
const statusOf=m=>String(m?.status||'scheduled');
function displayClock(m,competition){
 if(!m)return '';
 const periodLabel=m.is_test&&Number(m.live_period_no)>0?(m.live_period==='halftime'?'Intervallo · '+Number(m.live_period_no)+'° tempo concluso':Number(m.live_period_no)+'° tempo'):(m.live_period||'pre');
 return '<div class="clockline"><span class="status '+(m.status==='live'?'live':'end')+'">'+esc(m.status==='live'?'LIVE':m.status==='finished'?'FINALE':'PREPARTITA')+'</span><strong data-staff-clock data-seconds="'+Number(m.live_clock_seconds||0)+'" data-anchor="'+esc(m.live_clock_anchor||'')+'" data-running="'+Boolean(m.live_clock_running)+'" data-match="'+esc(m.id)+'" data-blue-min="'+Number(competition?.discipline_rules?.blue_duration_minutes||0)+'">00:00</strong><span>'+esc(periodLabel)+'</span></div>';
}
const callupReasons=[
 ['illness','Malattia','thermometer'],
 ['injury','Infortunio','cross'],
 ['suspension','Squalifica','red'],
 ['personal','Assente','person'],
 ['technical_choice','Escluso','minus']
];
function playerEligibleAt(data,row,kickoff){
 if(!kickoff||!Number.isFinite(Date.parse(kickoff)))return true;
 const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Rome',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(kickoff));
 const periods=(data.contracts||[]).filter(p=>p.player_id===row.player_id&&p.season_id===row.season_id);
 if(periods.length)return periods.some(p=>p.start_date<=day&&day<=p.end_date);
 return false;
}
function matchCallups(ctx,m){
 const data=ctx.state.data||{},current=ctx.state.matchData?.players||[];
 const roster=(data.roster||[]).map(r=>({...r,person:(data.players||[]).find(p=>p.id===r.player_id)}))
  .filter(r=>r.person&&playerEligibleAt({...data,seasonStart:ctx.state.base?.seasons?.find(s=>s.id===ctx.state.season)?.start_date},r,m.kickoff_at)).sort((a,b)=>String(a.person.last_name||'').localeCompare(String(b.person.last_name||''),'it'));
 const rows=roster.map(row=>{
  const saved=current.find(p=>p.player_id===row.player_id);
  const proposal=availabilityDefault({saved,injuries:data.injuries||[],suspensions:data.suspensions||[],
   playerId:row.player_id,fixtureDate:m.kickoff_at,priorSelections:data.priorSelections||[],
   matches:data.matches||[],matchId:m.id,disciplinaryEvents:data.disciplinaryEvents||[],
   competitionId:m.competition_id,competitionRules:(data.competitions||[]).find(c=>c.id===m.competition_id)?.discipline_rules||{},
   competitionLinks:data.competitionLinks||[]});
  const out=proposal.status==='absent',reason=out?proposal.reason||'technical_choice':'';
  const locked=m.status!=='scheduled'&&Boolean(saved?.started||Number(saved?.minutes_played)>0);
  const buttons=callupReasons.map(([key,label,icon])=>
   '<button type="button" class="callup-reason '+(reason===key?'selected':'')+'" data-callup-reason="'+key+'" title="'+label+'" aria-label="'+label+'" aria-pressed="'+(reason===key)+'" '+(locked?'disabled':'')+'>'+
    '<span class="callup-symbol callup-'+icon+'" aria-hidden="true">'+({thermometer:'🤒',cross:'✚',red:'🟥',person:'👤',minus:'🚫'}[icon])+'</span></button>').join('');
  return '<div class="callup-person" data-callup-player="'+esc(row.player_id)+'" data-out="'+out+'" data-locked="'+locked+'" data-persisted-status="'+(out?'absent':'available')+'" data-persisted-reason="'+esc(reason)+'">'+
   '<span class="callup-player-name">'+esc(playerText(row.person))+'</span>'+
   '<input type="hidden" name="selection" value="'+(out?'absent':'available')+'">'+
   '<input type="hidden" name="reason" value="'+esc(reason)+'">'+
   '<span class="callup-reasons">'+buttons+'</span>'+
   '</div>';
 }).join('');
 return '<section class="staff-subpanel">'+title('PREPARTITA','Convocazioni')+
  (mayEditCallups(ctx)&&m.status==='scheduled'?'<details class="callup-message-import"><summary>Importa da messaggio</summary><p class="staff-help">Incolla il messaggio completo. I non citati vengono esclusi dopo aver indicato il motivo.</p><textarea data-callup-message rows="7" placeholder="Incolla il messaggio"></textarea><button type="button" class="staff-soft" data-callup-import-action="preview">Analizza elenco</button><div data-callup-preview role="status"></div></details>':'')+
  (mayEditCallups(ctx)&&['scheduled','finished'].includes(m.status)?'<details class="callup-message-import"><summary>Importa da distinta</summary><p class="staff-help">PDF o foto (max 5 MB). Verifica partita, nominativi e numeri prima di salvare. Il documento non viene archiviato, ma viene elaborato da Gemini.</p><label class="staff-field">Carica distinta<input type="file" data-callup-sheet accept="application/pdf,image/jpeg,image/png,image/webp"></label><div class="staff-field">Incolla distinta<div data-callup-sheet-paste contenteditable="true" role="textbox" aria-label="Incolla distinta PDF, foto o testo" aria-multiline="true" spellcheck="false" tabindex="0" style="min-height:84px;padding:12px;border:1px dashed currentColor;border-radius:12px;white-space:pre-wrap;overflow-wrap:anywhere;-webkit-user-select:text;user-select:text"></div><small>PDF, foto o testo: tieni premuto nel riquadro e scegli Incolla, oppure trascina il documento qui.</small></div><button type="button" class="staff-soft" data-callup-import-action="sheet-paste">Incolla dagli appunti</button><p class="staff-help" data-callup-paste-status aria-live="polite"></p><button type="button" class="staff-soft" data-callup-import-action="sheet-clear">Svuota distinta</button><button type="button" class="staff-soft" data-callup-import-action="sheet-preview">Analizza distinta</button><div data-callup-preview role="status"></div></details>':'')+
 help('Ogni scelta viene salvata automaticamente. Tocca un’icona per assegnare o modificare la motivazione; tocca quella selezionata per reintegrare il giocatore.')+
 '<form data-staff-form="callups" data-callup-match="'+esc(m.id)+'"><div class="callup-columns">'+
 '<section class="callup-list"><h3>Disponibili <span data-callup-count="available"></span></h3><div data-callup-list="available"></div></section>'+
 '<section class="callup-list"><h3>Indisponibili <span data-callup-count="absent"></span></h3><div data-callup-list="absent"></div></section>'+
 '</div><div class="callup-store" data-callup-store>'+rows+'</div><p class="staff-help" role="status">Salvataggio automatico a ogni modifica.</p></form></section>';
}
export function assignLineupShirts(roster,data,match){
 const valid=v=>Number.isInteger(Number(v))&&Number(v)>=1&&Number(v)<=99;
 const prior=new Set((data.matches||[]).filter(m=>m.id!==match.id&&m.status==='finished'&&Date.parse(m.kickoff_at)<Date.parse(match.kickoff_at)).map(m=>String(m.id)));
 const history=new Map(),seen=new Set();
 for(const r of data.priorSelections||[]){
  if(!prior.has(String(r.match_id))||!valid(r.shirt_number)||!(Number(r.minutes_played)>0||r.started))continue;
  const id=String(r.player_id),n=Number(r.shirt_number),k=JSON.stringify([id,r.match_id,n]);
  if(seen.has(k))continue;seen.add(k);
  if(!history.has(id))history.set(id,new Map());
  const h=history.get(id),v=h.get(n)||{n,minutes:0,games:0};
  v.minutes+=Math.max(0,Number(r.minutes_played)||0);v.games++;h.set(n,v);
 }
 const result=new Map(),used=new Set();
 const compare=(a,b)=>b.minutes-a.minutes||b.games-a.games;
 const pending=roster.map(x=>{
  const id=String(x.player_id),h=history.get(id)||new Map();
  const saved=valid(x.saved?.shirt_number)?Number(x.saved.shirt_number):null;
  const ranked=[...h.values()].sort((a,b)=>compare(a,b)||a.n-b.n);
  return {id,h,saved,choices:[...new Set([...ranked.map(v=>v.n),...[x.shirt_number,x.person?.shirt_number].filter(valid).map(Number)])]};
 });
 const priority=n=>(a,b)=>compare(a.h.get(n)||{minutes:0,games:0},b.h.get(n)||{minutes:0,games:0})||a.id.localeCompare(b.id);
 for(const n of new Set(pending.map(x=>x.saved).filter(n=>n!==null))){
  const group=pending.filter(x=>x.saved===n).sort(priority(n));result.set(group[0].id,n);used.add(n);
 }
 const queue=pending.filter(x=>!result.has(x.id)).map(x=>({...x,index:0}));
 const claims=new Map();
 while(queue.length){
  const x=queue.shift();
  while(x.index<x.choices.length&&used.has(x.choices[x.index]))x.index++;
  if(x.index>=x.choices.length)continue;
  const n=x.choices[x.index++], incumbent=claims.get(n);
  if(!incumbent||priority(n)(x,incumbent)<0){claims.set(n,x);if(incumbent)queue.push(incumbent)}
  else queue.push(x);
 }
 for(const [n,x] of claims){result.set(x.id,n);used.add(n)}
 const remaining=pending.filter(x=>!result.has(x.id));
 for(const x of remaining){const n=Array.from({length:99},(_,i)=>i+1).find(n=>!used.has(n));if(n!==undefined){result.set(x.id,n);used.add(n)}}
 return result;
}

export function matchLineup(ctx,m){
 const data=ctx.state.data||{},players=data.players||[],current=ctx.state.matchData?.players||[];
 const roster=(data.roster||[]).map(x=>({...x,person:players.find(p=>p.id===x.player_id)}))
  .filter(x=>x.person&&playerEligibleAt({...data,seasonStart:ctx.state.base?.seasons?.find(s=>s.id===ctx.state.season)?.start_date},x,m.kickoff_at))
  .sort((a,b)=>String(a.person.last_name||'').localeCompare(String(b.person.last_name||''),'it')||String(a.person.first_name||'').localeCompare(String(b.person.first_name||''),'it'));
 const savedKits=collectionForClub(ctx.state.base?.team||{});
 const activeJersey=savedKits[m.match_kit_key]||savedKits.home||Object.values(savedKits)[0];
 const confirmed=current.some(p=>['available','absent','starter','bench'].includes(p.selection_status));
 const allowed=confirmed;
 const lineupRoster=roster.map(x=>{
  const saved=current.find(p=>p.player_id===x.player_id);
  const availability=availabilityDefault({saved,injuries:data.injuries||[],suspensions:data.suspensions||[],
   playerId:x.player_id,fixtureDate:m.kickoff_at,priorSelections:data.priorSelections||[],
   matches:data.matches||[],matchId:m.id,disciplinaryEvents:data.disciplinaryEvents||[],
   competitionId:m.competition_id,competitionRules:(data.competitions||[]).find(c=>c.id===m.competition_id)?.discipline_rules||{},
   competitionLinks:data.competitionLinks||[]});
  return {...x,saved,availability};
 }).filter(x=>x.availability.status!=='absent');
 const assigned=assignLineupShirts(lineupRoster,data,m);
 const fields=lineupRoster.slice().sort((a,b)=>(assigned.get(String(a.player_id))??100)-(assigned.get(String(b.player_id))??100)).map(x=>{
  const old=x.saved;
  // In Formazione every convocato not in the XI is a bench player, never a generic "available".
  const status=old?.selection_status==='starter'?'starter':'bench';
  const shirt=assigned.get(String(x.player_id))??'';
  const stat=(data.playerStats||[]).find(p=>p.player_id===x.player_id||p.id===x.player_id);
  const avg=stat?.avg_rating??stat?.rating_average??null;
  const rating=avg!==null&&Number.isFinite(Number(avg))?Number(avg).toFixed(1).replace('.',','):'—';
  const role=x.person.generic_role_manual||x.person.role||'—';
  const surname=String(x.person.last_name||'').trim();
  const initial=String(x.person.first_name||'').trim().slice(0,1);
  const compactName=(initial?initial+'. ':'')+surname;
  return '<div class="lineup-row" data-lineup-player="'+esc(x.player_id)+'" data-sort-role="'+esc(role)+'" data-sort-number="'+esc(shirt===''?'':shirt)+'" data-sort-name="'+esc(surname)+'" data-sort-rating="'+esc(avg??'')+'">'+
   '<span class="lineup-bench-col"><span class="lineup-bench" data-lineup-bench title="Panchina" aria-label="Panchina" '+(status==='starter'?'hidden':'')+'><svg class="lineup-bench-svg" viewBox="0 0 64 64" aria-hidden="true"><path fill="currentColor" d="M9 11a3 3 0 0 1 3-3h2a3 3 0 0 1 3 3v2h30v-2a3 3 0 0 1 3-3h2a3 3 0 0 1 3 3v27l3.5 5a2 2 0 0 1-1.7 3H7.2a2 2 0 0 1-1.7-3L9 38V11Zm8 8v19h6V19h-6Zm12 0v19h6V19h-6Zm12 0v19h6V19h-6ZM5 48h54a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-5l-1 7h-5l-1-7H17l-1 7h-5l-1-7H5a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2Z"/></svg></span></span>'+'<span class="lineup-role">'+esc(role)+'</span>'+
   '<button type="button" class="lineup-list-number" data-lineup-number aria-label="Modifica numero '+esc(compactName)+'">'+esc(shirt||'—')+'</button>'+
   '<button type="button" class="lineup-name" draggable="'+allowed+'" aria-label="Posiziona '+esc(playerText(x.person))+'" '+(allowed?'':'disabled')+'><strong>'+esc(compactName)+'</strong></button>'+
   '<span class="lineup-rating" title="Rating medio">'+esc(rating)+'</span>'+
   '<input type="hidden" name="status" value="'+esc(status)+'">'+
   '<input type="hidden" name="shirt" value="'+esc(shirt)+'">'+
   '<input type="hidden" name="slot" value="'+esc(old?.tactical_slot??'')+'">'+
   '<input type="hidden" name="reason" value="">'+
   '<input type="radio" name="captain" value="'+esc(x.player_id)+'" aria-label="Capitano '+esc(playerText(x.person))+'" '+(old?.is_captain?'checked':'')+' '+(allowed?'':'disabled')+'>'+
   '</div>';
 }).join('');
 return '<section class="staff-subpanel lineup-minimal">'+
 (allowed?'':'<p class="staff-help">Conferma prima le convocazioni nella relativa sezione per abilitare la formazione.</p>')+
 '<form data-staff-form="lineup" data-lineup-match="'+esc(m.id)+'" data-lineup-enabled="'+allowed+'" data-lineup-kit="'+esc(JSON.stringify(activeJersey))+'">'+
 '<div class="lineup-split"><div class="lineup-pitch-column">'+
 '<label class="lineup-formation-select"><select name="formation" aria-label="Modulo" '+(allowed?'':'disabled')+'>'+
 [...new Set([...formationModules,...(m.formation&&!formationModules.includes(m.formation)?[m.formation]:[])])].map(f=>option(f,f,m.formation||'4-4-2')).join('')+
 '</select></label>'+pitchMarkup()+'</div>'+
 '<div class="lineup-player-column"><div class="lineup-sort-head"><span class="lineup-sort-spacer" aria-hidden="true"></span>'+[['role','Ruolo'],['number','N°'],['name','Cognome'],['rating','Rating']].map(([key,label])=>'<button type="button" data-lineup-sort="'+key+'" aria-label="Ordina per '+label+'">'+label+'</button>').join('')+'</div><div class="lineup-rows">'+fields+'</div></div></div>'+
 (m.status==='finished'?'<div class="lineup-bench-reasons"><span class="lineup-reason-title">Panchinari non entrati</span>'+roster.filter(x=>{const r=current.find(p=>p.player_id===x.player_id);return r?.selection_status==='bench'&&!Number(r.minutes_played)&&!(ctx.state.matchData?.events||[]).some(e=>e.validation_status!=='rejected'&&e.event_type==='substitution'&&e.secondary_player_id===x.player_id)}).map(x=>{const r=current.find(p=>p.player_id===x.player_id);return '<div class="lineup-unused-row"><span>'+esc(playerText(x.person))+'</span><select data-unused-player="'+esc(x.player_id)+'" aria-label="Motivo mancato ingresso '+esc(playerText(x.person))+'">'+[['','—'],['illness','🤒 Malattia'],['injury','🩹 Infortunio'],['technical_choice','⚙ Scelta tecnica']].map(([v,l])=>option(v,l,r?.unused_sub_reason||'')).join('')+'</select></div>'}).join('')+'</div>':'')+
 '<div class="lineup-confirm"><button type="button" class="staff-submit" data-lineup-confirm '+(allowed?'':'disabled')+'>'+(m.lineup_confirmed_at?'Riconferma formazione ufficiale':'Salva · Conferma titolari')+'</button><span>'+(m.lineup_confirmed_at?'Ufficializzata':'Bozza autosalvata')+'</span></div>'+
 '<span class="lineup-save-status" data-lineup-save-status role="status" aria-live="polite"></span>'+
 '</form></section>';
}
function scoreForm(m){
 return '<form data-staff-form="score" class="live-score-editor"><label>Casa<input name="home_score" type="number" min="0" max="99" required value="'+esc(m.home_score??0)+'"></label><strong>:</strong><label>Ospite<input name="away_score" type="number" min="0" max="99" required value="'+esc(m.away_score??0)+'"></label>'+submit('Aggiorna risultato')+'</form>';
}
function matchRules(m,competition){
 return {...(competition||{}),
  periods:Number(m?.periods_override||competition?.periods||2),
  minutes_per_period:Number(m?.minutes_per_period_override||competition?.minutes_per_period||40),
  rolling_substitutions:Boolean(m?.rolling_substitutions)};
}
function liveControls(m,competition){
 let controls='';
 const rules=matchRules(m,competition);
 if(m.status==='scheduled')controls=btn('start','Avvia partita');
 else if(m.status==='live'&&m.is_test){
  const current=Math.max(1,Number(m.live_period_no||1));
  if(m.live_period==='halftime'){
   controls=current<rules.periods?btn('test-period-next','Avvia '+(current+1)+'° tempo'):btn('finish','Termina partita');
  }else{
   controls=btn(m.live_clock_running?'pause':'resume',m.live_clock_running?'Pausa cronometro':'Riprendi cronometro')+
    (current<rules.periods?btn('test-period-end','Fine '+current+'° tempo'):btn('finish','Termina partita'));
  }
 }else if(m.status==='live')controls=btn(m.live_clock_running?'pause':'resume',m.live_clock_running?'Pausa cronometro':'Riprendi cronometro')+
  btn('halftime','Intervallo')+btn('second_half','Secondo tempo')+btn('extra','Supplementari')+btn('penalties','Rigori')+btn('finish','Termina partita');
 else if(m.status==='finished')controls=btn('reopen','Riapri per correzioni');
 return '<div class="live-action-row">'+controls+'</div>';
}
function liveClockMinute(m,competition){
 if(!m?.live_clock_running)return null;
 const rules=matchRules(m,competition);
 const base=Number(m.live_clock_seconds||0),anchor=Date.parse(m.live_clock_anchor||'');
 const seconds=base+(Number.isFinite(anchor)?Math.max(0,Math.floor((Date.now()-anchor)/1000)):0);
 const periodKey=m.is_test&&m.live_period_no?Number(m.live_period_no):m.live_period;
 return periodRelativeMinute(Math.floor(seconds/60),periodKey,rules);
}

function liveClockSeconds(m){
 const base=Number(m?.live_clock_seconds||0),anchor=Date.parse(m?.live_clock_anchor||'');
 return base+(m?.live_clock_running&&Number.isFinite(anchor)?Math.max(0,Math.floor((Date.now()-anchor)/1000)):0);
}
function livePeriodName(m){
 const n=Math.max(1,Number(m?.live_period_no||1));
 if(m?.live_period==='halftime')return 'Intervallo';
 if(m?.live_period==='penalties')return 'Rigori';
 return n+'° tempo';
}
function livePlayers(ctx,m){
 const rows=ctx.state.matchData?.players||[],events=(ctx.state.matchData?.events||[])
  .filter(e=>e.validation_status!=='rejected')
  .slice().sort((a,b)=>(Number(a.minute??999)-Number(b.minute??999))||String(a.created_at||'').localeCompare(String(b.created_at||'')));
 const inField=new Set(rows.filter(r=>r.started||r.selection_status==='starter').map(r=>r.player_id));
 for(const e of events){
  if(e.team_side!=='team')continue;
  if(e.event_type==='substitution'){if(e.player_id)inField.delete(e.player_id);if(e.secondary_player_id)inField.add(e.secondary_player_id)}
  if(e.event_type==='red_card'&&e.player_id)inField.delete(e.player_id);
 }
 const people=ctx.state.data?.players||[];
 const all=rows.filter(r=>['starter','bench'].includes(r.selection_status)||r.started).map(r=>({...r,person:people.find(p=>p.id===r.player_id)})).filter(x=>x.person);
 const sorter=(a,b)=>(Number(a.tactical_slot??99)-Number(b.tactical_slot??99))||String(a.person.last_name||'').localeCompare(String(b.person.last_name||''),'it');
 return {field:all.filter(x=>inField.has(x.player_id)).sort(sorter),bench:all.filter(x=>!inField.has(x.player_id)).sort(sorter)};
}
function liveQuickButton(type,label,icon,disabled=false){
 return '<button type="button" class="live-quick live-quick-'+esc(type)+'" data-staff-action="live-event-open" data-live-event="'+esc(type)+'" '+(disabled?'disabled':'')+'>'+
  '<span class="live-quick-icon" aria-hidden="true">'+icon+'</span><span>'+esc(label)+'</span></button>';
}
function liveDraftSheet(ctx,m,rules,field,bench){
 const d=memory.liveDraft;if(!d)return '';
 const people=ctx.state.data?.players||[],person=id=>people.find(p=>p.id===id);
 if(d.kind==='recovery'){
  return '<div class="live-sheet-backdrop" data-staff-action="live-close"><section class="live-event-sheet" role="dialog" aria-modal="true" aria-label="Recupero">'+
   '<div class="live-sheet-handle"></div><div class="live-sheet-head"><h3>Recupero</h3><button type="button" data-staff-action="live-close" aria-label="Chiudi">×</button></div>'+
   '<form data-staff-form="live-recovery" class="live-sheet-form"><label class="staff-field"><span>Minuti di recupero</span><input name="minutes" inputmode="numeric" type="number" min="0" max="30" required value="'+esc(d.recovery??m.live_recovery_minutes??0)+'"></label>'+
   '<p class="live-sheet-note">Informativo: il cronometro continua oltre il tempo regolamentare e si ferma solo manualmente.</p>'+
   '<div class="live-sheet-actions"><button type="button" class="staff-soft" data-staff-action="live-close">Annulla</button><button type="submit" class="staff-submit">Salva recupero</button></div></form></section></div>';
 }
 const type=d.type||'goal',side=d.side||'team',selected=d.playerId||'';
 const minute=d.minute==null?'':d.minute,stoppage=Number(d.stoppage||0);
 const matchPlayers=(ctx.state.matchData?.players||[])
  .filter(row=>row.player_id&&row.selection_status!=='absent')
  .map(row=>({...row,person:people.find(p=>p.id===row.player_id)}))
  .filter(x=>x.person);
 const allPlayers=[...field,...bench,...matchPlayers].filter((x,i,a)=>x?.player_id&&a.findIndex(y=>y.player_id===x.player_id)===i);
 const fieldOptions=[['','Seleziona giocatore'],...field.map(x=>[x.player_id,playerText(x.person)])];
 const cardOptions=[['','Seleziona giocatore'],...allPlayers.map(x=>[x.player_id,playerText(x.person)])];
 const benchOptions=[['','Seleziona giocatore'],...bench.map(x=>[x.player_id,playerText(x.person)])];
 const assistOptions=[['','Nessun assist / da indicare'],...field.filter(x=>x.player_id!==selected).map(x=>[x.player_id,playerText(x.person)])];
 const labels={goal:'Gol',yellow_card:'Cartellino giallo',blue_card:'Cartellino blu',red_card:'Cartellino rosso',substitution:'Cambio'};
 const icons={goal:'⚽',yellow_card:'▮',blue_card:'▮',red_card:'▮',substitution:'↔'};
 const playerLabel=type==='substitution'?'Giocatore esce':type==='goal'?'Marcatore':'Giocatore';
 const secondary=type==='goal'?picker('secondary_player_id','Assist',assistOptions,''):
  type==='substitution'?picker('secondary_player_id','Giocatore entra',benchOptions,''):'';
 const reason=type==='substitution'?picker('substitution_reason','Motivo cambio',
  [['','Nessun motivo'],['tactical','Scelta tattica'],['injury','Infortunio'],['technical','Scelta tecnica'],['injury_prevention','Prevenzione infortunio'],['disciplinary_prevention','Prevenzione disciplinare'],['other','Altro']],''):'';
 const playerField=side==='team'?picker('player_id',playerLabel,
  ['yellow_card','blue_card','red_card'].includes(type)?cardOptions:fieldOptions,selected):'';
 const cardExtra=['yellow_card','blue_card','red_card'].includes(type)?
  '<div class="live-card-picker" role="group" aria-label="Tipo cartellino">'+
   [['yellow_card','Giallo','yellow'],['blue_card','Blu','blue'],['red_card','Rosso','red']].map(([k,label,color])=>
    '<button type="button" class="live-card-choice '+color+(type===k?' active':'')+'" data-staff-action="live-event-switch" data-live-event="'+k+'" aria-pressed="'+(type===k)+'"><i></i><span>'+label+'</span></button>'
   ).join('')+
  '</div>':'';
 return '<div class="live-sheet-backdrop" data-staff-action="live-close"><section class="live-event-sheet" role="dialog" aria-modal="true" aria-label="Aggiungi evento">'+
  '<div class="live-sheet-handle"></div><div class="live-sheet-head"><div><small>AGGIUNGI EVENTO</small><h3>'+esc(labels[type]||'Evento')+'</h3></div><button type="button" data-staff-action="live-close" aria-label="Chiudi">×</button></div>'+
  '<div class="live-type-strip">'+
   [['substitution','↔'],['goal','⚽'],['yellow_card','▮']].map(([k,i])=>'<button type="button" class="'+((k==='yellow_card'&&['yellow_card','blue_card','red_card'].includes(type))||type===k?'active':'')+'" data-staff-action="live-event-switch" data-live-event="'+k+'" aria-label="'+esc(k==='yellow_card'?'Cartellino':labels[k])+'">'+i+'</button>').join('')+
   '</div>'+
  '<form data-staff-form="event" class="staff-form live-sheet-form">'+
   '<input type="hidden" name="event_type" value="'+esc(type)+'"><input type="hidden" name="captured_at" value="'+esc(d.capturedAt||new Date().toISOString())+'">'+
   '<input type="hidden" name="period_key" value="'+esc(d.period||m.live_period_no||m.live_period||1)+'"><input type="hidden" name="minute_mode" value="now_estimated"><input type="hidden" name="count_score" value="on">'+
   '<div class="live-team-toggle"><label><input type="radio" name="team_side" value="team" '+(side==='team'?'checked':'')+'><span>Nostra squadra</span></label>'+
   '<label><input type="radio" name="team_side" value="opponent" '+(side==='opponent'?'checked':'')+'><span>Avversario</span></label></div>'+
   '<div class="live-sheet-grid"><label class="staff-field"><span>Tempo</span><input value="'+esc(livePeriodName(m))+'" disabled></label>'+
   '<label class="staff-field"><span>Minuto prenotato</span><input name="minute" inputmode="numeric" type="number" min="0" max="300" value="'+esc(minute)+'"></label>'+
   (stoppage>0?'<label class="staff-field"><span>Recupero</span><input name="stoppage_minute" inputmode="numeric" type="number" min="0" max="30" value="'+esc(stoppage)+'"></label>':'<input type="hidden" name="stoppage_minute" value="0">')+
   playerField+secondary+'</div>'+cardExtra+
   eventBaseMotivationMarkup(null,type,side)+eventAdvancedMarkup(null,type,side)+
   '<p class="live-sheet-note">Timestamp bloccato al tap: <strong>'+esc(d.clockLabel||'—')+'</strong>. Puoi completare i dati senza perdere il momento dell’evento.</p>'+
   '<div class="live-sheet-actions"><button type="button" class="staff-soft" data-staff-action="live-close">Annulla</button><button type="submit" class="staff-submit">Salva evento</button></div>'+
  '</form></section></div>';
}
function matchLive(ctx,m,competition){
 const rules=matchRules(m,competition),fixture=ctx.resolveMatch().fixture,staff=isStaff(ctx);
 const kickoff=Date.parse(fixture?.kickoff_at||'');
 const active=m.status==='live'||(m.status==='scheduled'&&Number.isFinite(kickoff)&&Date.now()>=kickoff-5*60000);
 const roster=livePlayers(ctx,m),seconds=liveClockSeconds(m);
 const recovery=Number(m.live_recovery_period_no)===Math.max(1,Number(m.live_period_no||1))?Number(m.live_recovery_minutes||0):0;
 const playerRows=roster.field.map(x=>{
  const shirt=x.shirt_number||'—',name=playerText(x.person);
  return '<div class="live-player-row"><span class="live-player-number">'+esc(shirt)+'</span><strong>'+esc(name)+'</strong>'+
   '<span class="live-player-actions">'+
    '<button type="button" data-staff-action="live-event-open" data-live-event="goal" data-live-player="'+esc(x.player_id)+'" aria-label="Gol '+esc(name)+'">⚽</button>'+
    '<button type="button" class="live-card-action" data-staff-action="live-event-open" data-live-event="yellow_card" data-live-player="'+esc(x.player_id)+'" aria-label="Cartellino '+esc(name)+'"><i></i></button>'+
    '<button type="button" data-staff-action="live-event-open" data-live-event="substitution" data-live-player="'+esc(x.player_id)+'" aria-label="Cambio '+esc(name)+'">↔</button>'+
   '</span></div>';
 }).join('');
 const eventNames={goal:'Gol',own_goal:'Autogol',penalty_scored:'Gol su rigore',penalty_missed:'Rigore sbagliato',yellow_card:'Ammonizione',red_card:'Espulsione',blue_card:'Cartellino blu',substitution:'Cambio',period_end:'Fine periodo',other:'Evento'};
 const recent=(ctx.state.matchData?.events||[]).filter(e=>e.validation_status!=='rejected').slice().reverse().slice(0,6).map(e=>{
  const who=e.player_id?playerText((ctx.state.data?.players||[]).find(p=>p.id===e.player_id)):'';
  const status=e.validation_status==='official'?'Confermato':e.validation_status==='disputed'?'Contestato':'Da confermare';
  const timing=e.minute==null?'Minuto da completare':
   e.payload?.minute_provisional===true?'Minuto stimato':
   e.timing_consistent===false?'Minuto da verificare':'';
  const votes=e.validation_status==='official'?'':(' · +'+Number(e.support_count||0)+' / −'+Number(e.dispute_count||0));
  const minute=displayEventMinute(e,rules,'—').replace('′',"'");
  return '<div class="live-recent-row"><span class="live-recent-minute">'+esc(minute)+'</span><div class="live-recent-main"><strong>'+esc(eventNames[e.event_type]||e.event_type)+(who?' · '+esc(who):'')+'</strong>'+
   '<small class="live-recent-meta '+(e.validation_status==='disputed'?'is-disputed':'')+'">'+esc(status+votes)+(timing?' · '+esc(timing):'')+'</small></div></div>';
 }).join('');
 let periodAction='',periodLabel='';
 if(staff){
  const currentPeriod=Math.max(1,Number(m.live_period_no||1));
  if(m.status==='scheduled'){periodAction='start';periodLabel='Inizio periodo'}
  else if(m.status==='live'&&m.live_clock_running){
   periodAction='end-period';
   periodLabel='Fine periodo';
  }else if(m.status==='live'){
   if(m.is_test&&m.live_period==='halftime'&&currentPeriod<rules.periods){periodAction='test-period-next';periodLabel='Inizio '+(currentPeriod+1)+'° tempo'}
   else if(m.is_test&&currentPeriod>=rules.periods){periodAction='finish';periodLabel='Termina partita'}
   else if(!m.is_test&&m.live_period==='halftime'){periodAction='second_half';periodLabel='Inizio 2° tempo'}
   else if(!m.is_test&&currentPeriod>=rules.periods){periodAction='finish';periodLabel='Termina partita'}
   else {periodAction='resume';periodLabel='Riprendi'}
  }
 }
 const clock='';
 const consoleHtml='<div class="live-fast-console">'+
   liveQuickButton('goal','Gol','⚽',!active)+liveQuickButton('yellow_card','Cartellino','▮',!active)+liveQuickButton('substitution','Cambio','↔',!active)+
   (staff?'<button type="button" class="live-quick live-quick-recovery" data-staff-action="live-recovery-open" '+(m.status!=='live'?'disabled':'')+'><span class="live-quick-icon">◴</span><span>Recupero</span></button>':'')+
   (staff?'<button type="button" class="live-quick live-quick-period" data-staff-action="'+esc(periodAction)+'" '+(!periodAction?'disabled':'')+'><span class="live-quick-icon">▶Ⅱ</span><span>'+esc(periodLabel||'Periodo')+'</span></button>':'')+
  '</div>';
 return '<section class="staff-subpanel live-mobile">'+clock+consoleHtml+
  '<p class="live-fast-help">Tocca un evento: minuto e timestamp vengono prenotati subito, poi completi i dettagli con calma.</p>'+
  '<section class="live-players"><div class="live-section-head"><h3>In campo <span>'+roster.field.length+'</span></h3><small>azioni rapide sul giocatore</small></div>'+
   '<div class="live-player-list">'+(playerRows||'<p class="staff-help">Nessun titolare disponibile. Conferma la formazione iniziale.</p>')+'</div>'+
   '<details class="live-bench"><summary>Panchina <span>'+roster.bench.length+'</span></summary><div>'+roster.bench.map(x=>'<span>'+esc(x.shirt_number||'—')+' · '+esc(playerText(x.person))+'</span>').join('')+'</div></details>'+
  '</section>'+
  '<section class="live-recent"><div class="live-section-head"><h3>Ultimi eventi</h3></div>'+(recent||'<p class="staff-help">Nessun evento registrato.</p>')+'</section>'+
  liveDraftSheet(ctx,m,rules,roster.field,roster.bench)+'</section>';
}

function matchEvents(ctx,m){const fixture=ctx.resolveMatch().fixture,competition=(ctx.state.data?.competitions||[]).find(c=>c.id===fixture?.competition_id),rules=matchRules(m,competition);return reviewPanel({match:m,fixture,competition:rules,events:ctx.state.matchData?.events||[],players:ctx.state.data?.players||[],editingEventId:reviewEditEvent,historyEventId:reviewHistoryEvent,historyEntries:reviewHistoryEntries,resultHistoryEntries:scoreAuditOpen?scoreAuditRows:null});}
export async function loadCsiReview(ctx){
 const fixture=ctx.resolveMatch().fixture;
 if(!fixture?.id){csiSnapshot=null;csiSourceEvents=[];return}
 const snapshots=await get('app_match_source_snapshots','select=*&fixture_id=eq.'+encodeURIComponent(fixture.id)+'&source=eq.csi&order=fetched_at.desc&limit=1');
 csiSnapshot=snapshots[0]||null;
 csiSourceEvents=csiSnapshot?await get('app_match_source_events','select=*&snapshot_id=eq.'+encodeURIComponent(csiSnapshot.id)+'&order=event_ordinal.asc'):[];
}
function matchCsiReview(ctx,m){
 const fixture=ctx.resolveMatch().fixture;
 const tmEvents=m?(ctx.state.matchData?.events||[]):(ctx.state.fixtureEvents||[]);
 const competition=(ctx.state.data?.competitions||[]).find(c=>c.id===fixture?.competition_id)||null;
 return csiReviewPanel({fixture,match:m,snapshot:csiSnapshot,sourceEvents:csiSourceEvents,tmEvents,players:ctx.state.data?.players||[],competition});
}

export function staffMatchSection(ctx,f,m,section){
 const staff=isStaff(ctx),liveContributor=section==='live'&&Boolean(ctx.state.identity?.user);
 if(!staff&&!liveContributor&&!(section==='callups'&&mayEditCallups(ctx)))return '';
 if(!['callups','lineup','live','events','tactics','verification'].includes(section))return '';
 if(section!=='verification'&&(!m||!m.fixture_id)&&['finished','live'].includes(f?.status))
  return '<section class="glass panel staff-root"><p class="data-warning">Tabellino operativo non collegato: verifica il collegamento prima di modificare la partita.</p></section>';
 if(section==='verification')return '<section class="staff-root staff-direct-section">'+matchCsiReview(ctx,m)+'</section>';
 if(!m||!m.fixture_id)return '<section class="glass panel staff-root">'+
  help('Per iniziare collega un unico tabellino operativo alla partita.')+btn('ensure','Prepara tabellino')+'</section>';
 const competition=(ctx.state.data?.competitions||[]).find(c=>c.id===f.competition_id);
 const content=section==='callups'?matchCallups(ctx,m):section==='lineup'?matchLineup(ctx,m):
  section==='live'?matchLive(ctx,m,competition):section==='tactics'?staffTacticsPanel(ctx,m):section==='verification'?matchCsiReview(ctx,m):matchEvents(ctx,m);
 return '<section class="staff-root staff-direct-section">'+content+'</section>';
}
export function staffMatchPanel(ctx,f,m){
 if(!isStaff(ctx))return '';
 if((!m||!m.fixture_id)&&['finished','live'].includes(f?.status))return '<section class="glass panel staff-root"><h2>Verifica collegamento partita</h2><p class="data-warning">Questa gara è già in corso o conclusa ma non ha un tabellino operativo collegato con certezza. Per evitare duplicazioni è necessario riconciliare manualmente risultati e provenienza dei dati.</p></section>';
 if(!m||!m.fixture_id)return '<section class="glass panel staff-root"><div class="staff-panel-heading"><div><span class="eyebrow">OPERAZIONI</span><h2>Prepara il Match Center</h2></div></div>'+
 help('Associa la partita ufficiale a un unico tabellino operativo, riutilizzando le registrazioni già esistenti quando la corrispondenza è univoca. Nessun dato storico viene duplicato.')+
 btn('ensure','Apri gestione di questa partita')+'</section>';
 const competition=(ctx.state.data?.competitions||[]).find(c=>c.id===f.competition_id);
 const tabs=[['callups','Convocazioni'],['lineup','Formazione'],['live','Live'],['events','Eventi'],['verification','Verifica / rettifica'],['tactics','Tattica']];
 const tabNav='<div class="staff-switch small-tabs" role="tablist">'+tabs.map(([k,v])=>
  '<button type="button" role="tab" aria-selected="'+(k===memory.matchTab)+'" class="'+(k===memory.matchTab?'selected':'')+'" data-staff-match-tab="'+k+'">'+v+'</button>').join('')+'</div>';
 const page=memory.matchTab==='callups'?matchCallups(ctx,m):memory.matchTab==='lineup'?matchLineup(ctx,m):memory.matchTab==='live'?matchLive(ctx,m,competition):memory.matchTab==='tactics'?staffTacticsPanel(ctx,m):memory.matchTab==='verification'?matchCsiReview(ctx,m):matchEvents(ctx,m);
 return '<section class="glass panel staff-root">'+tabNav+page+'<div class="staff-bottom-actions">'+btn('refresh-match','Aggiorna tabellino')+'</div></section>';
}
function dataForm(form){return Object.fromEntries(new FormData(form))}
function cleaned(o,fields){return Object.fromEntries(fields.map(k=>[k,o[k]===''?null:o[k]]))}
function numberOrNull(n){return n===''||n==null?null:Number(n)}
function clubVenuePayload(data){
 const province=String(data.home_venue_province||'').trim().toUpperCase();
 if(province&&!/^[A-Z]{2}$/.test(province))throw Error('Inserisci la sigla della provincia (due lettere)');
 const street=String(data.home_venue_street||'').trim();
 const city=String(data.home_venue_city||'').trim();
 return {home_venue_street:street||null,home_venue_city:city||null,
  home_venue_province:province||null,home_venue_address:[street,city+(province?' ('+province+')':'')].filter(Boolean).join(', ')||null};
}
function adminPayload(form,ctx){
 const data=dataForm(form),kind=form.dataset.staffForm,blank=memory.selected;
 if(kind==='team')return {table:'teams',id:null,payload:{...cleaned(data,['name','short_name','logo_url','primary_color','secondary_color','accent_color','logo_shape','logo_background_color','home_venue_name']),...clubVenuePayload(data)}};
 if(kind==='seasons')return {table:'app_seasons',id:blank.seasons||null,payload:cleaned(data,['name','start_date','end_date','status'])};
 if(kind==='competitions'){
  const rules={};
  const order=String(data.standings_tiebreakers||'').split(',').filter(Boolean);
  if(order.length===4&&new Set(order).size===4&&['gd','h2h','gf','gs'].every(x=>order.includes(x)))rules.standings_tiebreakers=order;
  if(data.blue_duration)rules.blue_duration_minutes=Number(data.blue_duration);
  if(String(data.yellow_thresholds||'').trim()){
   if(!/^\d{1,2}(\s*,\s*\d{1,2}){0,9}$/.test(String(data.yellow_thresholds).trim()))
    throw Error('Soglie diffida: usa numeri separati da virgole');
   rules.yellow_thresholds=String(data.yellow_thresholds).split(',').map(x=>Number(x.trim()));
   if(rules.yellow_thresholds.some(x=>x<1||x>30))throw Error('Soglie diffida non valide');
  }
  if(data.playoff_playout_enabled==='true'&&data.postseason_mode==='none')
   throw Error('Se abiliti playoff/playout devi scegliere una formula: eliminazione diretta o girone nuovo');
  return {table:'app_competitions',id:blank.competitions||null,payload:{
    ...cleaned(data,['name','kind','format','group_code','postseason_mode']),
    tier_level:numberOrNull(data.tier_level),periods:Number(data.periods),minutes_per_period:Number(data.minutes_per_period),
    win_points:Number(data.win_points),draw_points:Number(data.draw_points),loss_points:Number(data.loss_points),
    knockout_two_legged:data.knockout_two_legged==='true',
    extra_time_enabled:data.extra_time_enabled==='true',
    extra_time_periods:Number(data.extra_time_periods),extra_time_minutes:Number(data.extra_time_minutes),
    penalties_enabled:data.penalties_enabled==='true',
    playoff_playout_enabled:data.playoff_playout_enabled==='true',
    ... (Object.keys(rules).length?{discipline_rules:rules}:{})
  }};
 }
 if(kind==='opponents')return {table:'app_opponents',id:blank.opponents||null,payload:{...cleaned(data,['name','short_name','logo_url','primary_color','secondary_color','accent_color','logo_background_color','home_venue_name']),...clubVenuePayload(data)}};
 if(kind==='venues'){
  const province=String(data.province||'').trim().toUpperCase();
  if(province&&!/^[A-Z]{2}$/.test(province))throw Error('Provincia campo: usa due lettere');
  return {table:'venues',id:blank.venues||null,payload:{
   name:String(data.name||'').trim(),address_line:String(data.address_line||'').trim()||null,
   city:String(data.city||'').trim()||null,province:province||null,
   surface_type:data.surface_type||null,width_profile:data.width_profile||null,length_profile:data.length_profile||null,
   is_opponent_venue:data.is_opponent_venue==='true'
  }};
 }
 if(kind==='fixtures'){
  if(!blank.fixtures){
   const round=Number(data.round_no);
   if(!Number.isInteger(round)||round<1||round>250||!data.competition_id)throw Error('Competizione e giornata obbligatorie');
   const t=ctx.state.base.team,opponents=ctx.state.base.opponents||[];
   const allowed=[t,...opponents];
   const home=allowed.find(x=>x.id===data.home_club_id),away=allowed.find(x=>x.id===data.away_club_id);
   if(!home||!away||home.id===away.id)throw Error('Scegli due squadre diverse tramite gli identificativi registrati');
   const clubFields=(club,side)=>club.id===t.id?
    {[side+'_team_id']:club.id,[side+'_opponent_id']:null}:
    {[side+'_team_id']:null,[side+'_opponent_id']:club.id};
   return {table:'new-fixture',payload:{
    competition_id:data.competition_id,round_no:round,
    kickoff_at:parseKickoff(data.kickoff_at),home_team:home.name,
    away_team:away.name,
    ...clubFields(home,'home'),...clubFields(away,'away'),
    venue_name:data.venue_name||null,venue_address:data.venue_address||null
   }};
  }
  const d=cleaned(data,['venue_name','venue_address','status']);
  if(data.kickoff_at)d.kickoff_at=parseKickoff(data.kickoff_at);
  d.home_score=numberOrNull(data.home_score);d.away_score=numberOrNull(data.away_score);
  return {table:'app_competition_fixtures',id:blank.fixtures,payload:d};
 }
 return {table:null,id:null,payload:data};
}
const pendingFn=async(form,fn)=>{const button=form.querySelector('[type="submit"]');if(button){button.disabled=true;button.textContent='Salvataggio…'}try{return await fn()}finally{if(button){button.disabled=false;button.textContent='Salva'}}};
function delayedLiveSuggestion(fixture,competition,m=null){
 const rules=matchRules(m,competition);
 const length=Number(rules?.minutes_per_period);
 const kickoff=Date.parse(fixture?.kickoff_at||'');
 if(!Number.isFinite(length)||length<=0||!Number.isFinite(kickoff))return {period:'first_half',minute:0};
 const elapsed=Math.max(0,Math.floor((Date.now()-kickoff)/60000));
 if(elapsed>=length+15)return {period:'second_half',minute:Math.max(0,elapsed-length-15)};
 return {period:'first_half',minute:Math.min(length,elapsed)};
}
function clearLiveSheetPortal(){
 document.querySelectorAll('body > .live-sheet-backdrop').forEach(node=>node.remove());
}
function mountLiveSheet(){
 requestAnimationFrame(()=>{
  const candidates=[...document.querySelectorAll('.live-sheet-backdrop')];
  const backdrop=candidates.find(node=>node.parentElement!==document.body)||candidates.at(-1);
  document.querySelectorAll('body > .live-sheet-backdrop').forEach(node=>{if(node!==backdrop)node.remove()});
  if(backdrop&&backdrop.parentElement!==document.body)document.body.append(backdrop);
 });
}
async function reloadMatch(ctx){
 const m=ctx.resolveMatch().operational;
 if(m){
  const rows=await get('app_matches','select=*&id=eq.'+encodeURIComponent(m.id));
  if(rows.length){const i=ctx.state.data.matches.findIndex(x=>x.id===m.id);if(i<0)ctx.state.data.matches.push(rows[0]);else ctx.state.data.matches[i]=rows[0]}
  ctx.state.matchData=await ctx.loadMatchInfo(m.id);
 }
 const fixture=await get('app_competition_fixtures','select=*&id=eq.'+encodeURIComponent(ctx.state.match));
 if(fixture.length){const index=ctx.state.data.fixtures.findIndex(x=>x.id===ctx.state.match);if(index>=0)ctx.state.data.fixtures[index]=fixture[0]}
 ctx.render();
}
export async function staffClick(e,button,ctx){
 const preAction=button.dataset.staffAction;
 const liveUser=Boolean(ctx.state.identity?.user);
 if(liveUser&&['live-event-open','live-event-switch','live-close','live-recovery-open'].includes(preAction)){
  const m=ctx.resolveMatch().operational;if(!m)return true;
  if(preAction==='live-close'){
   if(button.classList?.contains('live-sheet-backdrop')&&e.target!==button)return false;
   memory.liveDraft=null;clearLiveSheetPortal();ctx.render();return true
  }
  if(preAction==='live-recovery-open'){
   if(!isStaff(ctx))return true;
   memory.liveDraft={kind:'recovery',recovery:Number(m.live_recovery_period_no)===Math.max(1,Number(m.live_period_no||1))?Number(m.live_recovery_minutes||0):0};ctx.render();mountLiveSheet();return true;
  }
  const competition=(ctx.state.data?.competitions||[]).find(x=>x.id===m.competition_id),rules=matchRules(m,competition);
  const seconds=liveClockSeconds(m),periodNo=Math.max(1,Number(m.live_period_no||1));
  const periodLength=Math.max(1,Number(rules?.minutes_per_period||40));
  const atHalftime=m.live_period==='halftime';
  const periodOffsetSeconds=(periodNo-1)*periodLength*60;
  const relativeSeconds=Math.max(0,seconds-periodOffsetSeconds);
  const isStoppage=!atHalftime&&relativeSeconds>periodLength*60;
  const relative=atHalftime?periodLength:(isStoppage?periodLength:Math.floor(relativeSeconds/60));
  const stoppage=atHalftime?0:(isStoppage?Math.max(1,Math.ceil((relativeSeconds-periodLength*60)/60)):0);
  if(preAction==='live-event-switch'&&memory.liveDraft){
   memory.liveDraft={...memory.liveDraft,type:button.dataset.liveEvent||memory.liveDraft.type};ctx.render();mountLiveSheet();return true;
  }
  memory.liveDraft={kind:'event',type:button.dataset.liveEvent||'goal',playerId:button.dataset.livePlayer||null,side:'team',
   capturedAt:new Date().toISOString(),minute:relative,stoppage,period:atHalftime?'halftime':(m.live_period_no||m.live_period||1),
   clockLabel:atHalftime?('Intervallo · '+periodLength+':00'):(stoppage>0?((periodNo*periodLength)+"'+"+stoppage+"'"):(String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0')))};
  ctx.render();mountLiveSheet();return true;
 }
 if(!isStaff(ctx))return false;
 if(button.dataset.staffArea){
  memory.area=button.dataset.staffArea;ctx.render();return true;
 }
 if(button.dataset.staffMatchTab){
  memory.matchTab=button.dataset.staffMatchTab;memory.liveDraft=null;
  if(memory.matchTab==='verification'){try{await loadCsiReview(ctx)}catch(error){ctx.toast('Verifica CSI non leggibile: '+error.message)}}
  ctx.render();return true;
 }
 const action=button.dataset.staffAction;if(!action)return false;
 if(action==='roster-export'){if(!isStaff(ctx))return true;try{await exportRoster(ctx)}catch(error){ctx.toast('Esportazione: '+error.message)}return true}
 if(action==='roster-import'){if(!isStaff(ctx))return true;document.querySelector('[data-roster-file]')?.click();return true}
 if(memory.busy)return true;
 memory.busy=true;button.disabled=true;
 try{
  const m=ctx.resolveMatch().operational;
  if(action==='recover-player'){
   if(m?.status!=='scheduled')throw Error('Il rientro può essere registrato solo prima della partita');
   const injury=(ctx.state.data?.injuries||[]).find(i=>i.id===button.dataset.injuryId);
   if(!injury||!['active','recovering'].includes(injury.status))throw Error('Infortunio non attivo');
   const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Rome',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(m.kickoff_at));
   const p=k=>parts.find(x=>x.type===k)?.value;
   const day=p('year')+'-'+p('month')+'-'+p('day');
   if(!window.confirm('Chiudere l’infortunio dal '+day+'? Verrà conservato nello storico.'))return true;
   await adminWrite('injuries','PATCH',{status:'fit',actual_return:day},{id:injury.id});
   await ctx.reloadAll();ctx.toast('Rientro registrato; aggiorna la convocazione se necessario');return true;
  }
  if(action==='configure-kits'){
   const own=memory.area==='team';
   const club=own?ctx.state.base?.team:(ctx.state.base?.opponents||[]).find(o=>o.id===memory.selected.opponents);
   if(!club?.id)throw Error('Salva prima la nuova avversaria, poi configura le maglie.');
   openKitConfigurator(club,async kits=>{
    const payload={kits};
    // Keep the existing first-team jersey consumers compatible with home kit.
    if(own){const first=kits.home||Object.values(kits)[0];payload.kit_style=first.style;payload.kit_primary_color=first.primary;
     payload.kit_secondary_color=first.secondary;payload.kit_number_color=first.number;}
    await adminWrite(own?'teams':'app_opponents','PATCH',payload,{id:club.id});
    await ctx.reloadAll();ctx.toast('Divise salvate per '+club.name);
   });
   return true;
  }
  if(action==='password-resolve'||action==='password-reject'){
   if(roleOf(ctx)!=='admin')throw Error('Operazione riservata agli amministratori');
   const approved=action==='password-resolve';
   if(!window.confirm(approved?'Approvare la richiesta e sostituire la password precedente?':'Rifiutare questa richiesta di recupero?'))return true;
   const result=await reviewPasswordRequest(button.dataset.requestId,approved?'resolve':'reject');
   await ctx.reloadAll();
   if(approved){
    const dialog=document.createElement('div');dialog.className='overlay staff-password-overlay';
    dialog.innerHTML='<section class="overlay-card" role="dialog" aria-modal="true" aria-label="Password provvisoria">'+
      '<span class="eyebrow">RECUPERO ACCOUNT</span><h2>Password temporanea</h2>'+
      '<p>Comunicala direttamente all’utente. Dopo la chiusura non potrà più essere visualizzata.</p>'+
      '<code class="staff-temporary"></code><div class="staff-temporary-actions">'+
      '<button class="staff-soft" data-copy type="button">Copia</button>'+
      '<button class="staff-submit" type="button" data-close>Chiudi</button></div></section>';
    const password=String(result.temporary_password||'');
    dialog.querySelector('code').textContent=password;
    dialog.addEventListener('click',e=>{
     if(e.target.closest('[data-close]'))dialog.remove();
     if(e.target.closest('[data-copy]'))navigator.clipboard?.writeText(password).catch(()=>{});
    });
    document.body.appendChild(dialog);
   }else ctx.toast('Richiesta rifiutata');
   return true;
  }
  if(action==='activate-season'){
   const id=memory.selected.seasons;if(!id)throw Error('Seleziona la stagione');
   if(!window.confirm('Attivare questa stagione? La precedente verrà archiviata.'))return true;
   await rpc('tm_app_activate_season',{p_season_id:id});
   await ctx.reloadAll();ctx.toast('Stagione attiva aggiornata');return true;
  }
  if(action==='ensure'){
   const id=await rpc('tm_app_ensure_match',{p_fixture_id:ctx.state.match});
   const rows=await get('app_matches','select=*&id=eq.'+encodeURIComponent(id));
   if(!rows.length)throw Error('Tabellino creato ma non leggibile');
   const index=ctx.state.data.matches.findIndex(x=>x.id===id);if(index>=0)ctx.state.data.matches[index]=rows[0];else ctx.state.data.matches.push(rows[0]);
   ctx.state.matchData=await ctx.loadMatchInfo(id);memory.matchTab='callups';ctx.render();ctx.toast('Tabellino operativo collegato');return true;
  }
  if(action==='qualify-phase'){
   const phaseId=memory.selected.phases;
   if(!phaseId)throw Error('Seleziona una sottocompetizione');
   if(!window.confirm('Confermare i qualificati? Serve la Regular Season definitiva di entrambi i gironi, senza parità irrisolte.'))return true;
   const count=await rpc('tm_app_apply_phase_qualifiers',{p_phase_id:phaseId});
   phaseDraft=null;
   await ctx.reloadAll();ctx.toast('Qualificazioni registrate: '+count+' squadre, senza risultati ereditati');
   return true;
  }
  if(action==='draft-phase'){
   const phaseId=memory.selected.phases;
   const data=ctx.state.data||{};
   const phase=(data.competitions||[]).find(x=>x.id===phaseId);
   if(!phase||phase.phase_format==='knockout')throw Error('La fase selezionata non è un girone');
   const entries=(data.phaseEntries||[]).filter(x=>x.phase_competition_id===phaseId);
   const sources=(data.phaseSources||[]).filter(x=>x.phase_competition_id===phaseId).map(x=>x.source_competition_id);
   if(!entries.length||sources.length<2)throw Error('Completa entrambi i gironi e conferma prima i qualificati');
   const draw=roundRobinDraft(entries,data.fixtures||[],sources);
   phaseDraft={phaseId,rows:draw};ctx.render();return true;
  }
  if(action==='audit-integrity'){integrityError='';try{integrityData=await rpc('tm_app_integrity_report')}catch(e){integrityError=e.message||String(e)}ctx.render();return true}
  if(action==='csi-approve-pending'){
   const ids=String(button.dataset.csiPendingIds||'').split(',').filter(id=>/^[0-9a-f-]{36}$/i.test(id));
   if(!ids.length)throw Error('Non ci sono eventi CSI da approvare');
   if(!window.confirm('Approvare tutti i '+ids.length+' eventi CSI? Diventeranno parte del tabellino e delle statistiche.'))return true;
   let completed=0;
   try{
    for(const id of ids){await rpc('tm_csi_review_event',{p_source_event_id:id,p_decision:'approve'});completed++}
   }finally{
    await loadCsiReview(ctx);
    await reloadMatch(ctx);
    if(!ctx.resolveMatch().operational)ctx.state.fixtureEvents=await get('app_match_events','select=*&fixture_id=eq.'+encodeURIComponent(ctx.state.match)+'&match_id=is.null&order=minute.asc.nullslast,created_at.asc&limit=250');
    ctx.render();
    ctx.toast('Approvati '+completed+' su '+ids.length+' eventi CSI');
   }
   return true;
  }
  if(action==='csi-event-approve'||action==='csi-event-reject'){
   const sourceId=button.dataset.csiSourceId;
   if(!/^[0-9a-f-]{36}$/i.test(String(sourceId||'')))throw Error('Evento CSI non valido');
   const decision=action==='csi-event-approve'?'approve':'reject';
   if(decision==='reject'&&!window.confirm('Scartare questo evento CSI dalla revisione?'))return true;
   const reviewResult=await rpc('tm_csi_review_event',{p_source_event_id:sourceId,p_decision:decision});
   await loadCsiReview(ctx);
   await reloadMatch(ctx);
   if(!ctx.resolveMatch().operational)ctx.state.fixtureEvents=await get('app_match_events','select=*&fixture_id=eq.'+encodeURIComponent(ctx.state.match)+'&match_id=is.null&order=minute.asc.nullslast,created_at.asc&limit=250');
   ctx.render();
   ctx.toast(decision==='approve'?(reviewResult?.merged_existing?'Evento CSI unificato con quello già presente':'Evento CSI approvato e inserito nel tabellino'):'Evento CSI scartato');
   return true;
  }
  if(action==='csi-check'){
   const fixture=ctx.resolveMatch().fixture;
   if(!fixture?.source_url)throw Error('URL CSI non disponibile per questa partita');
   const result=await runCsiCheck(fixture.id);
   await loadCsiReview(ctx);
   await reloadMatch(ctx);
   memory.matchTab='verification';
   ctx.toast(result.changed?'Nuovi dati CSI acquisiti · verifica richiesta':'CSI già aggiornato · nessuna variazione');
   return true;
  }
  if(action==='refresh-match'){await reloadMatch(ctx);return true}
  if(action==='review-edit'){reviewEditEvent=button.dataset.eventId;reviewHistoryEvent=null;ctx.render();return true;}
  if(action==='review-cancel-edit'){reviewEditEvent=null;ctx.render();return true;}
  if(action==='review-void'){
   if(!m)throw Error('Tabellino non disponibile');
   const eventId=button.dataset.eventId;
   if(!eventId)throw Error('Evento non identificato');
   if(!window.confirm('Annullare questo evento? Verrà mantenuto nello storico e non sarà più conteggiato.'))return true;
   await rpc('tm_app_match_action',{p_match_id:m.id,p_action:'void_event',p_payload:{event_id:eventId}});
   reviewEditEvent=null;reviewHistoryEvent=null;
   await reloadMatch(ctx);ctx.toast('Evento annullato');return true;
  }
  if(action==='review-history'){
   if(!m)throw Error('Tabellino non disponibile');
   const eventId=button.dataset.eventId;
   reviewHistoryEntries=await get('tm_app_event_revisions','select=id,reason,previous_record,next_record,created_at&match_id=eq.'+encodeURIComponent(m.id)+'&event_id=eq.'+encodeURIComponent(eventId)+'&order=created_at.desc&limit=100');
   reviewHistoryEvent=eventId;reviewEditEvent=null;ctx.render();return true;
  }
  if(action==='review-result-history'){
   if(!m)throw Error('Tabellino non disponibile');
   scoreAuditRows=await get('tm_app_result_reconciliations','select=id,old_home_score,old_away_score,new_home_score,new_away_score,created_at&match_id=eq.'+encodeURIComponent(m.id)+'&order=created_at.desc&limit=100');
   scoreAuditOpen=true;ctx.render();return true;
  }
  if(['review-result-confirm','review-result-reopen','review-result-align'].includes(action)){
   if(!m)throw Error('Tabellino non disponibile');
   const f=ctx.resolveMatch().fixture;
   const decision=action==='review-result-confirm'?'confirm':action==='review-result-reopen'?'reopen':'align_operational';
   const q=decision==='confirm'?'Confermi definitivamente il risultato della fixture?':decision==='reopen'?'Revocare la conferma e riaprire la verifica?':'Allineare solo il tabellino operativo al risultato ufficiale della fixture? Gli eventi non cambiano.';
   if(!window.confirm(q))return true;
   await rpc('tm_app_review_result',{p_match_id:m.id,p_action:decision,p_expected_home:f.home_score,p_expected_away:f.away_score});
   await reloadMatch(ctx);ctx.toast('Stato risultato aggiornato');return true;
  }
  if(action==='review-approve'||action==='review-reject'){
   if(!m)throw Error('Tabellino non disponibile');
   const eventId=button.dataset.eventId,expected=button.dataset.eventStatus;
   const decision=action==='review-approve'?'approve':'reject';
   const question=decision==='approve'?'Confermare questo evento come ufficiale? Se è un gol valido entrerà nel risultato ufficiale.':'Scartare logicamente questo evento? Resterà consultabile nello storico.';
   if(!window.confirm(question))return true;
   await rpc('tm_app_review_event',{p_match_id:m.id,p_event_id:eventId,p_decision:decision,p_expected_status:expected});
   await reloadMatch(ctx);ctx.toast(decision==='approve'?'Evento ufficializzato':'Evento scartato senza eliminazione');return true;
  }
  if(!m)throw Error('Apri prima la gestione del match');
  if(action==='start'){
   const fixture=ctx.resolveMatch().fixture;
   const competition=(ctx.state.data?.competitions||[]).find(x=>x.id===m.competition_id);
   const realtime=window.confirm('La partita sta iniziando adesso?\n\nOK = live da ora, timer da 0\nAnnulla = live iniziato prima');
   if(realtime){
    try{
     await rpc('tm_app_start_live_v2',{p_match_id:m.id,p_mode:'realtime',p_period:'first_half',p_approx_minute:0});
    }catch(error){
     if(/function|schema cache|not found|PGRST202/i.test(String(error?.message||error))){
      await rpc('tm_app_match_action',{p_match_id:m.id,p_action:'start',p_payload:{force_start:true}});
     }else throw error;
    }
    await reloadMatch(ctx);ctx.toast('LIVE avviato da ora');return true;
   }
   const suggestion=delayedLiveSuggestion(fixture,competition,m);
   const suggestedSecond=suggestion.period==='second_half';
   const useSuggestion=window.confirm('Stima automatica: '+(suggestedSecond?'2° tempo':'1° tempo')+', circa '+suggestion.minute+"'.\n\nOK = usa questa stima\nAnnulla = correggi periodo/minuto");
   let period=suggestion.period,approx=suggestion.minute;
   if(!useSuggestion){
    const second=window.confirm('Sei nel 2° tempo?\n\nOK = 2° tempo\nAnnulla = 1° tempo');
    period=second?'second_half':'first_half';
    const fallback=period===suggestion.period?suggestion.minute:0;
    const raw=window.prompt('Minuto approssimativo attuale del '+(second?'2°':'1°')+' tempo.',String(fallback));
    if(raw===null)return true;
    approx=Number(raw);
   }
   if(!Number.isInteger(approx)||approx<0||approx>180)throw Error('Minuto approssimativo non valido');
   try{
    await rpc('tm_app_start_live_v2',{p_match_id:m.id,p_mode:'delayed',p_period:period,p_approx_minute:approx});
   }catch(error){
    if(/function|schema cache|not found|PGRST202/i.test(String(error?.message||error)))
     throw Error('Funzione live non disponibile nella cache API. Ricarica una volta la pagina: lo schema Supabase è stato riallineato.');
    throw error;
   }
   await reloadMatch(ctx);ctx.toast('LIVE avviato · '+(period==='second_half'?'2°':'1°')+' tempo, '+approx+"' stimato");return true;
  }
  if(action==='finish'&&!window.confirm('Finalizzare la partita? Risultato e cronologia saranno ufficializzati.'))return true;
  if(action==='reopen'&&!window.confirm('Riaprire questa partita per correzioni?'))return true;
  if(action==='void'&&!window.confirm('Annullare questo evento e rettificare l’eventuale gol?'))return true;
  const payload=['void','approve'].includes(action)?{event_id:button.dataset.eventId}:
   action==='start'?
    {force_start:(()=>{const kickoff=Date.parse(ctx.resolveMatch().fixture?.kickoff_at||'');
      const delta=Date.now()-kickoff;
      return (delta< -30*60000||delta>4*3600000)?
        window.confirm('Partita fuori dall’orario previsto. Confermi l’avvio forzato del LIVE?'):false})()}:

   ['halftime','second_half','extra','penalties'].includes(action)?{period:action}:{};
  if(action==='start'){
   const kickoff=Date.parse(ctx.resolveMatch().fixture?.kickoff_at||'');
   if((Date.now()-kickoff< -30*60000||Date.now()-kickoff>4*3600000)&&!payload.force_start)return true;
  }
  const map={void:'void_event',approve:'approve_event'};
  if(action==='sync-blue'){const count=await rpc('tm_app_sync_blue',{p_match_id:m.id});await reloadMatch(ctx);ctx.toast(count>0?count+' rientri blu registrati':'Nessun rientro necessario');return true;}
  if(action==='end-period'){
   const ended=await rpc('tm_app_end_period',{p_match_id:m.id});
   await reloadMatch(ctx);
   ctx.toast('Periodo concluso · '+Number(ended?.score_home||0)+'-'+Number(ended?.score_away||0)+(Number(ended?.recovery_minutes||0)?' · recupero +'+Number(ended.recovery_minutes)+"'":''));
   return true;
  }
  if(action==='test-period-end'||action==='test-period-next'){
   await rpc('tm_app_test_period_action',{p_match_id:m.id,p_action:action==='test-period-end'?'end':'next'});
   await reloadMatch(ctx);ctx.toast(action==='test-period-end'?'Tempo concluso':'Tempo successivo avviato');return true;
  }
  if(['halftime','second_half','extra','penalties'].includes(action))
   await rpc('tm_app_set_period_v2',{p_match_id:m.id,p_period:action});
  else await rpc('tm_app_match_action',{p_match_id:m.id,p_action:map[action]||action,p_payload:payload});
  await reloadMatch(ctx);ctx.toast('Operazione registrata');
  return true;
 }catch(err){ctx.toast('Errore: '+(err.message||err));return true}
 finally{memory.busy=false;button.disabled=false}
}
export function staffSelect(element,ctx){
 if(!isStaff(ctx))return false;
 if(element.name==='registered_venue'){
  const v=(ctx.state.base?.venues||[]).find(v=>String(v.id)===element.value);
  const form=element.closest('form');
  if(v&&form){
   form.elements.namedItem('venue_name').value=v.name||'';
   form.elements.namedItem('venue_address').value=[v.address_line,[v.city,v.province?'('+v.province+')':''].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  }
  return true;
 }
 const key=element.dataset.staffSelect;if(!key)return false;
 memory.selected[key]=element.value;ctx.render();return true;
}
const callupWrites=new Map();
export async function persistCallupChange({matchId,playerId,status,reason},notify){
 if(!matchId||!playerId||!['available','absent'].includes(status))throw Error('Selezione convocazione non valida');
 const normalized=normalizedReason(status,reason);
 const key=matchId+':'+playerId;
 const previous=callupWrites.get(key)||Promise.resolve();
 const run=previous.catch(()=>{}).then(async()=>{
  await rpc('tm_app_save_callups',{p_match_id:matchId,p_rows:[{player_id:playerId,selection_status:status,unavailability_reason:normalized}]});
  const rows=await get('app_match_players','select=selection_status,unavailability_reason&match_id=eq.'+encodeURIComponent(matchId)+'&player_id=eq.'+encodeURIComponent(playerId));
  if(rows.length!==1||rows[0].selection_status!==status||(rows[0].unavailability_reason||null)!==normalized)
   throw Error('Il database non conferma la convocazione. Riprova.');
  return rows[0];
 });
 callupWrites.set(key,run);
 try{const result=await run;notify?.(null);return result}catch(error){notify?.(error);throw error}finally{if(callupWrites.get(key)===run)callupWrites.delete(key)}
}
let lineupWrite=Promise.resolve();
export function persistLineupSnapshot(snapshot,notify){
 const task=lineupWrite.catch(()=>{}).then(async()=>{
  if(!snapshot?.matchId||!snapshot.rows?.length)throw Error('Formazione incompleta');
  const n=snapshot.rows.filter(x=>x.selection_status==='starter').length;
  if(n>11)throw Error('Massimo undici titolari');
  const slots=snapshot.rows.filter(x=>x.tactical_slot!=null).map(x=>x.tactical_slot);
  if(new Set(slots).size!==slots.length)throw Error('Posizioni duplicate');
  await rpc('tm_app_save_formation',{p_match_id:snapshot.matchId,p_rows:snapshot.rows,p_formation:snapshot.formation});
  notify?.(null);
 });
 lineupWrite=task;
 return task.catch(e=>{notify?.(e);throw e});
}
export async function staffSubmit(e,ctx){
 const form=e.target,kind=form.dataset.staffForm;if(!kind)return false;
 e.preventDefault();
 const eventContribution=kind==='event'&&Boolean(ctx.state.identity?.user);
 if(!isStaff(ctx)&&!eventContribution)return true;
 try{
  if(kind==='amend-event'){
   const m=ctx.resolveMatch().operational;if(!m)throw Error('Partita non collegata');
   const ev=ctx.state.matchData?.events?.find(x=>x.id===form.dataset.eventId);
   if(!ev||ev.validation_status!==form.dataset.eventStatus)throw Error('Evento cambiato: ricarica la partita');
   const d=dataForm(form);
   const competition=(ctx.state.data?.competitions||[]).find(c=>c.id===m.competition_id);
   const relativeMinute=numberOrNull(d.minute);
   const cumulativeMinute=cumulativeMinuteFromPeriod(relativeMinute,ev.payload?.period_no||ev.payload?.period||(Number(ev.minute)>Number(competition?.minutes_per_period||40)?'second_half':'first_half'),matchRules(m,competition));
   const advanced=readEventAdvanced(form);
   const changes={event_type:d.event_type,team_side:d.team_side,
    player_id:d.team_side==='team'?d.player_id||null:null,
    secondary_player_id:d.team_side==='team'?d.secondary_player_id||null:null,
    minute:storedEventMinute(ev,cumulativeMinute,competition),stoppage_minute:numberOrNull(d.stoppage_minute),
    substitution_reason:d.event_type==='substitution'?(advanced.substitution_reason||ev.substitution_reason||null):null,notes:d.notes||''};
   await pendingFn(form,async()=>{
    await rpc('tm_app_amend_event',{p_match_id:m.id,p_event_id:ev.id,
     p_expected_status:ev.validation_status,p_changes:changes,p_reason:d.reason||''});
    await rpc('tm_app_set_event_details',{p_match_id:m.id,p_event_id:ev.id,p_details:{
     goal_details:advanced.goal_details,disciplinary_reason:advanced.disciplinary_reason,substitution_motivation:advanced.substitution_motivation}});
   });
   reviewEditEvent=null;reviewHistoryEvent=null;await reloadMatch(ctx);
   ctx.toast(roleOf(ctx)==='admin'?'Rettifica salvata e ufficializzata':'Rettifica salvata nello storico, da verificare');return true;
  }
  if(kind==='tactics'){
   const match=ctx.resolveMatch().operational;
   if(!match||match.status!=='live')throw Error('Variazioni tattiche disponibili solo durante il live');
   const info=tacticalPayload(form);
   await pendingFn(form,()=>rpc('tm_app_record_tactic',{
    p_match_id:match.id,p_minute:info.minute,p_formation:info.formation_to,
    p_positions:info.positions,p_notes:info.notes||null
   }));
   await reloadMatch(ctx);ctx.toast('Variazione tattica registrata');return true;
  }
  if(kind==='callups'){
   const m=ctx.resolveMatch().operational;if(!m)throw Error('Match da associare');
   const rows=[...form.querySelectorAll('[data-callup-player]')].map(el=>({player_id:el.dataset.callupPlayer,
    selection_status:el.querySelector('[name=selection]').value,
    unavailability_reason:normalizedReason(el.querySelector('[name=selection]').value,el.querySelector('[name=reason]').value)}));
   if(!rows.length)throw Error('Nessun giocatore da salvare: verifica la rosa della partita');
   await pendingFn(form,async()=>{
    const result=await rpc('tm_app_save_callups',{p_match_id:m.id,p_rows:rows});
    if(Number(result)!==rows.length)throw Error('Salvataggio incompleto: il server ha registrato '+result+' di '+rows.length+' giocatori');
    const saved=await get('app_match_players','select=player_id,selection_status,unavailability_reason&match_id=eq.'+encodeURIComponent(m.id)+'&limit=1000');
    const byId=new Map(saved.map(p=>[p.player_id,p]));
    const differences=rows.filter(p=>{const actual=byId.get(p.player_id);return !actual||actual.selection_status!==p.selection_status||(actual.unavailability_reason||null)!==(p.unavailability_reason||null)});
    if(differences.length)throw Error('Verifica fallita: '+differences.length+' convocazioni diverse dai dati salvati su Supabase');
   });
   await reloadMatch(ctx);ctx.toast('Convocazioni salvate e verificate: '+rows.length+' giocatori');return true;
  }
  if(kind==='lineup'){
   const m=ctx.resolveMatch().operational;if(!m)throw Error('Match da associare');
   if(!ctx.state.matchData?.players?.some(p=>['available','absent','starter','bench'].includes(p.selection_status)))throw Error('Conferma prima le convocazioni');
   const rows=[...form.querySelectorAll('[data-lineup-player]')].map(el=>{
    const query=name=>el.querySelector('[name="'+name+'"]').value;
    const st=query('status');
    return {player_id:el.dataset.lineupPlayer,selection_status:st,
     shirt_number:numberOrNull(query('shirt')),tactical_slot:st==='starter'?numberOrNull(query('slot')):null,
     is_captain:form.querySelector('[name=captain]:checked')?.value===el.dataset.lineupPlayer&&st==='starter',
     unavailability_reason:normalizedReason(st,query('reason')),unavailability_note:null};
   });
   const num=rows.filter(x=>x.selection_status==='starter').length;
   if(num>11)throw Error('Massimo undici titolari');
   if(new Set(rows.filter(x=>x.tactical_slot!=null).map(x=>x.tactical_slot)).size!==rows.filter(x=>x.tactical_slot!=null).length)throw Error('Slot tattici ripetuti');
   await pendingFn(form,()=>rpc('tm_app_save_formation',{p_match_id:m.id,p_rows:rows,p_formation:dataForm(form).formation||null}));
   await reloadMatch(ctx);ctx.toast('Formazione e panchina salvate');return true;
  }
  if(kind==='live-recovery'){
   if(!isStaff(ctx))throw Error('Operazione riservata allo staff');
   const m=ctx.resolveMatch().operational;if(!m)throw Error('Match da associare');
   const d=dataForm(form),minutes=Number(d.minutes);
   if(!Number.isInteger(minutes)||minutes<0||minutes>30)throw Error('Recupero non valido');
   await pendingFn(form,()=>rpc('tm_app_set_live_recovery',{p_match_id:m.id,p_minutes:minutes}));
   memory.liveDraft=null;clearLiveSheetPortal();await reloadMatch(ctx);ctx.toast(minutes?('Recupero: +'+minutes+"'"):'Recupero azzerato');return true;
  }
  if(kind==='event'){
   const m=ctx.resolveMatch().operational;if(!m)throw Error('Match da associare');
   const d=dataForm(form),advanced=readEventAdvanced(form),c=(ctx.state.data?.competitions||[]).find(c=>c.id===m.competition_id);
   const rules=matchRules(m,c);
   const period=d.period_key||((m.is_test&&m.live_period_no)?Number(m.live_period_no):m.live_period);
   const configuredMinutes=Number(rules?.minutes_per_period);
   if(!Number.isFinite(configuredMinutes)||configuredMinutes<=0)throw Error('Durata dei tempi non configurata');
   const relativeMinute=numberOrNull(d.minute);
   const minute=cumulativeMinuteFromPeriod(relativeMinute,period,rules);
   const timerMinute=m.live_clock_running?liveClockMinute(m,rules):null;
   const minuteOrigin=relativeMinute===null?
    (d.minute_mode==='past_unknown'?'past_unknown':'live_estimated'):
    (timerMinute!==null&&relativeMinute===timerMinute?'timer':'manual');
   const payload={event_type:d.event_type,team_side:d.team_side,
    player_id:d.team_side==='team'?d.player_id||null:null,
    secondary_player_id:d.team_side==='team'?d.secondary_player_id||null:null,
    minute,stoppage_minute:numberOrNull(d.stoppage_minute),
    substitution_reason:advanced.substitution_reason,notes:d.notes,payload:mergeEventAdvanced({},advanced),
    count_score:Boolean(d.count_score),captured_at:d.captured_at||new Date().toISOString(),
    minute_mode:d.minute_mode||'now_estimated',minute_origin:minuteOrigin,request_key:crypto.randomUUID()};
   if(payload.team_side==='team'&&['goal','yellow_card','blue_card','red_card'].includes(payload.event_type)&&!payload.player_id)
    throw Error('Seleziona il giocatore');
   if(payload.event_type==='substitution'&&!payload.player_id)throw Error('Indica chi esce');
   const duplicate=await rpc('tm_app_find_event_duplicate',{p_match_id:m.id,p_event:payload});
   let saved;
   if(duplicate?.candidate){
    const seconds=Number(duplicate.distance_seconds)||0;
    const merge=window.confirm('Evento simile già registrato '+seconds+' s fa.\n\nOK = unisci al precedente\nAnnulla = mantieni come evento separato');
    if(merge){
     saved=await pendingFn(form,()=>rpc('tm_app_merge_event_submission',{p_match_id:m.id,p_event_id:duplicate.event_id,p_event:payload}));
     memory.liveDraft=null;clearLiveSheetPortal();
     await reloadMatch(ctx);
     const conflicts=saved?.conflicts&&Object.keys(saved.conflicts).length;
     ctx.toast(conflicts?'Evento unificato · alcuni dati discordanti restano da verificare':'Evento unificato al precedente');
     return true;
    }
   }
   saved=await pendingFn(form,()=>rpc('tm_app_submit_live_event',{p_match_id:m.id,p_event:payload}));
   memory.liveDraft=null;clearLiveSheetPortal();
   await reloadMatch(ctx);
   ctx.toast(saved?.status==='official'?'Evento registrato e confermato':'Evento registrato · in attesa di conferma');
   return true;
  }
  if(kind==='score'){
   const m=ctx.resolveMatch().operational;if(!m)throw Error('Match da associare');
   const d=dataForm(form);const home=numberOrNull(d.home_score),away=numberOrNull(d.away_score);
   if(!Number.isInteger(home)||!Number.isInteger(away)||home<0||away<0)throw Error('Risultato non valido');
   await pendingFn(form,()=>rpc('tm_app_match_action',{p_match_id:m.id,p_action:'score',p_payload:{home_score:home,away_score:away}}));
   await reloadMatch(ctx);ctx.toast('Risultato aggiornato');return true;
  }
  if(kind==='injuries'||kind==='suspensions'){
   const d=dataForm(form),app=ctx.state.base.seasons.find(x=>x.id===ctx.state.season);
   const general=findGeneralSeason(ctx.state.data?.generalSeasons,app,ctx.state.base.team.id);
   if(!general)throw Error('La stagione gestionale non corrisponde alla stagione selezionata');
   const id=memory.selected[kind]||null;
   const fields=kind==='injuries'?
    ['status','injury_date','expected_return','actual_return','public_summary']:
    ['suspension_type','reason','issued_date','matches_count','matches_served','status','start_date','end_date'];
   const payload=cleaned(d,fields);
   if(kind==='suspensions'){
    payload.matches_count=Number(payload.matches_count);
    payload.matches_served=Number(payload.matches_served);
    if(payload.matches_served>payload.matches_count)throw Error('I turni scontati non possono superare gli assegnati');
   }
   if(!id){
    if(!d.player_id)throw Error('Indica il giocatore');
    Object.assign(payload,{team_id:ctx.state.base.team.id,season_id:general.id,player_id:d.player_id});
   }
   await pendingFn(form,()=>adminWrite(kind,id?'PATCH':'POST',payload,id?{id}:{}));
   await ctx.reloadAll();ctx.toast('Situazione aggiornata');return true;
  }
  if(kind==='participants'){
   const competitionId=memory.selected.competitions;
   if(!competitionId)throw Error('Seleziona una competizione');
   const ids=[...form.querySelectorAll('input[name="opponent_ids"]:checked:not(:disabled)')].map(x=>x.value);
   const output=await pendingFn(form,()=>rpc('tm_app_add_competition_opponents',{p_competition_id:competitionId,p_opponent_ids:ids}));
   await ctx.reloadAll();ctx.toast((output?.added??0)+' partecipanti aggiunti');return true;
  }
  if(kind==='history-bulk'){
   const year=Number(memory.selected.historyYear);
   if(!Number.isInteger(year))throw Error('Annata non valida');
   const rows=[...form.querySelectorAll('[data-history-bulk-row]')];
   let saved=0;
   await pendingFn(form,async()=>{
    for(let index=0;index<rows.length;index++){
     const row=rows[index],val=s=>String(form.elements['h_'+index+'_'+s]?.value||'').trim();
     const raw={tier:val('tier'),position:val('position'),total:val('total'),played:val('played'),points:val('points'),gf:val('gf'),ga:val('ga'),gd:val('gd')};
     const any=Object.values(raw).some(v=>v!=='');if(!any)continue;
     if([raw.tier,raw.position,raw.total,raw.played,raw.points].some(v=>v===''))throw Error('Completa livello, posizione, squadre, PG e punti per '+row.querySelector('.history-club')?.textContent);
     const tier=Number(raw.tier),position=Number(raw.position),total=Number(raw.total),played=Number(raw.played),points=Number(raw.points);
     const gf=raw.gf===''?null:Number(raw.gf),ga=raw.ga===''?null:Number(raw.ga);
     let gd=raw.gd===''?null:Number(raw.gd);
     if((gf===null)!==(ga===null))throw Error('Inserisci sia GF sia GS, oppure lasciali entrambi vuoti');
     if(gf!==null&&ga!==null)gd=gf-ga;
     if(!Number.isFinite(tier)||tier<=0||!Number.isInteger(position)||position<1||!Number.isInteger(total)||total<2||position>total||
        !Number.isInteger(played)||played<1||!Number.isInteger(points)||points<0||points>played*3||
        (gf!==null&&(!Number.isInteger(gf)||gf<0))||(ga!==null&&(!Number.isInteger(ga)||ga<0))||
        (gd!==null&&!Number.isInteger(gd)))throw Error('Valori non validi per '+row.querySelector('.history-club')?.textContent);
     const payload={season_start_year:year,tier_level:tier,final_position:position,total_positions:total,matches_played:played,
      points,max_points:played*3,goals_for:gf,goals_against:ga,goal_difference:gd,updated_at:new Date().toISOString(),
      team_id:row.dataset.teamId||null,opponent_id:row.dataset.opponentId||null};
     const id=row.dataset.historyId||null;
     await adminWrite('app_club_season_history',id?'PATCH':'POST',payload,id?{id}:{});
     saved++;
    }
   });
   await ctx.reloadAll();memory.area='history';memory.selected.historyYear=String(year);ctx.toast('Storico '+year+'/'+String(year+1).slice(-2)+' salvato: '+saved+' squadre');return true;
  }
  if(kind==='account'){
   if(roleOf(ctx)!=='admin')throw Error('Accesso riservato agli amministratori');
   const userId=form.dataset.userId;
   if(!userId)throw Error('Utente non identificato');
   const d=dataForm(form);
   await pendingFn(form,()=>rpc('tm_app_manage_account',{
    p_user_id:userId,p_role:d.role,
    p_player_id:d.player_id||null,p_set_player:true,p_active:d.active==='true'
   }));
   await ctx.reloadAll();ctx.toast('Permessi e collegamento giocatore aggiornati');return true;
  }
  if(kind==='phase'){
   const d=dataForm(form);
   const selected=(ctx.state.data?.competitions||[]).find(c=>c.id===memory.selected.competitions);
   if(!selected)throw Error('Seleziona prima una competizione madre');
   const parentId=selected.id;
   const role=d.phase_role,format=d.phase_format,sourceA=d.phase_source_a,sourceB=d.phase_source_b||null;
   const rankMin=Number(d.phase_min_rank),rankMax=numberOrNull(d.phase_max_rank);
   const tier=Number(d.phase_tier);
   if(!d.phase_name?.trim()||!Number.isInteger(rankMin)||rankMin<1||
    (rankMax!==null&&(!Number.isInteger(rankMax)||rankMax<rankMin))||
    !Number.isFinite(tier)||tier<=0||!sourceA||sourceA===sourceB)
     throw Error('Dati fase non validi: verifica livello, gironi e posizioni');
   const all=ctx.state.data?.competitions||[];
   const existing=all.find(x=>x.id===memory.selected.phases&&x.parent_competition_id===parentId);
   const phaseId=await pendingFn(form,()=>rpc('tm_app_save_subcompetition',{
     p_parent_id:parentId,p_phase_id:existing?.id||null,p_name:d.phase_name.trim(),
     p_phase_role:role,p_phase_format:format,p_tier_level:tier,
     p_source_a:sourceA,p_source_b:sourceB,p_rank_min:rankMin,p_rank_max:rankMax
   }));
   memory.selected.phases=phaseId;
   await ctx.reloadAll();ctx.toast('Sottocompetizione salvata: calendario e punteggi partono da zero');
   return true;
  }
  if(kind==='players'){
   const positions=ctx.state.data?.rolePositions||[];
   const roleProfile=collectRoleAffinityForm(form,positions);
   const d=dataForm(form),{contract_start,contract_end,contract_mode,natural_position,...raw}=d;
   for(const key of Object.keys(raw))if(key.startsWith('affinity__'))delete raw[key];
   if(!contract_start||!contract_end||contract_start>contract_end)throw Error('Periodo di appartenenza non valido');
   const selectedPosition=positions.find(x=>x.code===natural_position&&x.active!==false);
   if(roleProfile&&selectedPosition){
    const mapped=groupForPosition(selectedPosition.category);
    if(mapped)raw.generic_role_manual=mapped;
   }
   const payload={...raw,id:memory.selected.players||null,
    active:d.active==='true',height_cm:d.height_cm===''?null:Number(d.height_cm)};
   const playerId=await pendingFn(form,()=>rpc('tm_app_save_player',{p_season_id:ctx.state.season,p_data:payload}));
   await pendingFn(form,()=>rpc('tm_app_set_player_period',{p_season_id:ctx.state.season,p_player_id:playerId,p_start_date:contract_start,p_end_date:contract_end,p_period_id:contract_mode==='edit'?(ctx.state.data?.contracts||[]).filter(x=>x.player_id===playerId&&x.season_id===ctx.state.season).sort((a,b)=>String(b.start_date).localeCompare(String(a.start_date)))[0]?.id||null:null}));
   if(roleProfile)await pendingFn(form,()=>rpc('tm_app_save_player_roles',{p_season_id:ctx.state.season,p_player_id:playerId,p_roles:roleProfile}));
   memory.selected.players=playerId;
   await ctx.reloadAll();ctx.toast('Giocatore, periodo e ruoli aggiornati');return true;
  }
  const obj=adminPayload(form,ctx);
  if(!obj.table)throw Error('Modulo sconosciuto');
  if(['teams','app_opponents'].includes(obj.table))historyRows(form);
  if(obj.table==='new-fixture'){
   if(!(ctx.state.data?.competitions||[]).some(c=>c.id===obj.payload.competition_id))throw Error('Competizione non appartenente alla stagione');
   const {competition_id,...row}=obj.payload;
   if(!window.confirm('Inserire la nuova partita nel calendario ufficiale? Per amichevoli/test privati usa + Nuovo direttamente dal Calendario.'))return true;
   const result=await pendingFn(form,()=>rpc('tm_app_import_fixtures',{p_competition_id:competition_id,p_rows:[row],p_dry_run:false}));
   if(result?.new!==1)throw Error('Partita già presente nel calendario');
   await ctx.reloadAll();ctx.toast('Nuova partita inserita');return true;
  }
  if(obj.table==='teams')obj.id=ctx.state.base.team.id;
   if(['teams','app_opponents'].includes(obj.table)){
    const cropped=await prepareLogoForUpload(form);
    if(cropped)obj.payload.logo_url=await uploadClubBadge(cropped,ctx.state.base.team.id);
   }
  if(obj.table==='app_competitions'){
   const previous=ctx.state.data?.competitions?.find(c=>c.id===obj.id);
   if(obj.payload.discipline_rules)obj.payload.discipline_rules={...(previous?.discipline_rules||{}),...obj.payload.discipline_rules};
   if(!obj.id)obj.payload.season_id=ctx.state.season;
  }
  if(obj.table==='app_seasons'&&!obj.id)obj.payload.team_id=ctx.state.base.team.id;
  if(obj.table==='venues'&&!obj.id)obj.payload.team_id=ctx.state.base.team.id;
  if(obj.table==='app_seasons'&&obj.id&&obj.payload.status==='future'&&
   ctx.state.base.seasons.find(s=>s.id===obj.id)?.status==='active')
   throw Error('La stagione attiva può essere cambiata solo con «Imposta come attiva»');
  if(obj.table==='app_competition_fixtures'&&
   ['live','finished'].includes(obj.payload.status))
    throw Error('Per avviare/concludere una partita usa la console del Match Center');
  if(obj.table==='app_competition_fixtures'){
   await pendingFn(form,()=>rpc('tm_app_edit_fixture',{p_fixture_id:obj.id,p_changes:obj.payload}));
  }else{
   const written=await pendingFn(form,()=>adminWrite(obj.table,obj.id?'PATCH':'POST',obj.payload,obj.id?{id:obj.id}:{}));
   const savedRowId=obj.id||written?.[0]?.id||null;
   if(obj.table==='app_competitions'){
    const rowId=savedRowId;
    if(!rowId)throw Error('Competizione salvata, ma identificativo non restituito: riprova a collegarla');
    const linkId=String(dataForm(form).general_competition_id||'');
    await rpc('tm_app_link_competition',{p_app_id:rowId,p_general_id:linkId||null});
   }
   if(obj.table==='teams')await pendingFn(form,()=>persistClubHistory(form,{teamId:ctx.state.base.team.id}));
   if(obj.table==='app_opponents'&&savedRowId)await pendingFn(form,()=>persistClubHistory(form,{opponentId:savedRowId}));
  }
  await ctx.reloadAll();ctx.toast('Configurazione salvata');return true;
 }catch(err){ctx.toast('Errore: '+(err.message||err));return true}
}
let clockInterval,clockContext=null,syncBusy=false,lastSyncTime=0;
function tickClock(){
 const els=[...document.querySelectorAll('[data-staff-clock]')];if(!els.length)return;
 for(const el of els){
  const base=Number(el.dataset.seconds||0),anchor=Date.parse(el.dataset.anchor||'');
  const n=base+(el.dataset.running==='true'&&Number.isFinite(anchor)?Math.max(0,Math.floor((Date.now()-anchor)/1000)):0);
  const periodLength=Number(el.dataset.periodLen||0),periodNo=Math.max(1,Number(el.dataset.periodNo||1));
  const regulation=periodLength>0?periodLength*periodNo*60:0;
  if(regulation>0&&n>regulation){
   const extraSeconds=Math.max(0,n-regulation);
   const extraMin=Math.floor(extraSeconds/60),extraSec=extraSeconds%60;
   const regulationText=String(periodLength*periodNo).padStart(2,'0')+':00';
   const recoveryText=String(extraMin).padStart(2,'0')+':'+String(extraSec).padStart(2,'0');
   el.innerHTML='<span class="live-clock-regulation">'+regulationText+'</span><span class="live-clock-recovery-row"><span class="live-clock-plus">+ </span><span class="live-clock-recovery">'+recoveryText+'</span></span>';
  }else el.textContent=String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
  const label=el.parentElement?.querySelector?.('[data-staff-period-label]');
  if(label){
   const baseLabel=label.dataset.baseLabel||'';
   const declared=Number(label.dataset.recovery||0);
   label.textContent=baseLabel+(regulation>0&&n>regulation&&declared>0?' · RECUPERO +'+declared+"'":'');
  }
 }
 const el=els[0];
 if(el.dataset.running==='true' && Number(el.dataset.blueMin)>0 &&
    clockContext && !syncBusy && !document.hidden && Date.now()-lastSyncTime>20000){
   lastSyncTime=Date.now();syncBusy=true;
   rpc('tm_app_sync_blue',{p_match_id:el.dataset.match})
     .then(async count=>{if(count>0)await clockContext.refreshLive()})
     .catch(error=>console.warn('Rientro blu non verificato:',error.message))
     .finally(()=>{syncBusy=false});
 }
}
export function startStaffClock(ctx=null){
 clockContext=ctx&&isStaff(ctx)?ctx:null;
 if(clockInterval)return;
 clockInterval=setInterval(tickClock,1000);
 tickClock();
}

/* Riordino criteri di classifica: drag and drop desktop e frecce accessibili su touch. */
function syncTieList(list){
 const items=[...list.querySelectorAll('[data-tie-key]')],input=list.closest('form')?.querySelector('[name=standings_tiebreakers]');
 if(input)input.value=items.map(x=>x.dataset.tieKey).join(',');
 items.forEach((el,i)=>{el.querySelector('[data-staff-tie-move=up]').disabled=i===0;el.querySelector('[data-staff-tie-move=down]').disabled=i===items.length-1});
}
if(typeof document!=='undefined'){
document.addEventListener('input',event=>{
 const input=event.target.closest?.('.history-bulk-table input');if(!input)return;
 const row=input.closest('[data-history-bulk-row]'),form=row?.closest('form');if(!row||!form)return;
 const rows=[...form.querySelectorAll('[data-history-bulk-row]')],index=rows.indexOf(row);if(index<0)return;
 const gf=form.elements['h_'+index+'_gf'],ga=form.elements['h_'+index+'_ga'],gd=form.elements['h_'+index+'_gd'];
 if(input===gf||input===ga){
  const a=String(gf?.value||'').trim(),b=String(ga?.value||'').trim();
  if(a!==''&&b!==''&&Number.isFinite(Number(a))&&Number.isFinite(Number(b)))gd.value=String(Number(a)-Number(b));
 }
});
document.addEventListener('click',event=>{
 const btn=event.target.closest('[data-staff-tie-move]');if(!btn)return;
 const item=btn.closest('[data-tie-key]'),list=item?.parentElement;if(!list)return;
 if(btn.dataset.staffTieMove==='up'&&item.previousElementSibling)list.insertBefore(item,item.previousElementSibling);
 if(btn.dataset.staffTieMove==='down'&&item.nextElementSibling)list.insertBefore(item.nextElementSibling,item);
 syncTieList(list);
});
let draggedTie=null;
document.addEventListener('dragstart',event=>{const item=event.target.closest('[data-tie-key]');if(item){draggedTie=item;event.dataTransfer.effectAllowed='move'}});
document.addEventListener('dragover',event=>{const item=event.target.closest('[data-tie-key]');if(item&&draggedTie&&item!==draggedTie){event.preventDefault();event.dataTransfer.dropEffect='move'}});
document.addEventListener('drop',event=>{const item=event.target.closest('[data-tie-key]');if(item&&draggedTie&&item!==draggedTie){event.preventDefault();const list=item.parentElement;const rect=item.getBoundingClientRect();list.insertBefore(draggedTie,event.clientY<rect.top+rect.height/2?item:item.nextSibling);syncTieList(list)}draggedTie=null});
document.addEventListener('dragend',()=>{draggedTie=null});

}

export async function handleRosterSpreadsheetFile(file,ctx){if(!isStaff(ctx))return;try{await importRoster(file,ctx)}catch(error){ctx.toast('Importazione: '+error.message);window.alert(error.message)}}

export function mountRosterRoleMatrix(ctx){if(!isStaff(ctx))return;bindRoleMatrix({...ctx,rpcSaveRoles:(playerId,roles)=>rpc('tm_app_save_player_roles',{p_season_id:ctx.state.season,p_player_id:playerId,p_roles:roles})})}
