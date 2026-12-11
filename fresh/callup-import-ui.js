import {readDigitalCsi} from './csi-sheet-parser.js?v=20261211sheet5';
import {normalizeCallupName,parseCallupMessage} from './callup-message.js';
import {rpc,get,publishOfficialCallups,readCallupSheet} from './api.js';
const reasons=[['illness','Malattia'],['injury','Infortunio'],['suspension','Squalifica'],['personal','Assenza giocatore'],['technical_choice','Scelta tecnica']];
const allowed=ctx=>['admin','manager','coach','player'].includes(ctx.state.identity?.role?.role)&&ctx.state.identity?.profile?.is_active!==false;

const teamKey=value=>normalizeCallupName(value).replace(/\b(?:asd|a s d|ac|a c|ssd|s s d|calcio|fc|f c|polisportiva)\b/g,'').replace(/\s+/g,' ').trim();
const sameTeam=(a,b)=>{const x=teamKey(a),y=teamKey(b);return !!x&&x===y};
function sheetPreview(doc,fixture,team,roster,output,matchId){
 const home=fixture?.home_team,away=fixture?.away_team;
 const reversed=sameTeam(doc.homeTeam,away)&&sameTeam(doc.awayTeam,home);
 if(!reversed&&!(sameTeam(doc.homeTeam,home)&&sameTeam(doc.awayTeam,away)))throw Error('Partita non corrispondente: distinta '+doc.homeTeam+' – '+doc.awayTeam+'; attesa '+home+' – '+away+'. Verifica anche eventuali abbreviazioni.');
 const own=fixture.home_team_id===team?.id?home:fixture.away_team_id===team?.id?away:null;
 if(!own)throw Error('Squadra di appartenenza non identificata.');
 const sections=(Array.isArray(doc.teams)?doc.teams:[]).filter(x=>sameTeam(x.team,own));
 if(sections.length!==1||!Array.isArray(sections[0].players)||!sections[0].players.length||sections[0].players.length>100)throw Error('Elenco della propria squadra non identificato. Attesa: '+own+'; sezioni rilevate: '+(doc.teams||[]).map(x=>String(x.team||'senza intestazione')+' ('+(Array.isArray(x.players)?x.players.length:0)+' giocatori)').join(', ')+'.');
 output.replaceChildren();
 const append=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;output.append(el);return el};
 append('p',(doc.source==='csi-digital'?'Lettura digitale CSI · ':'Distinta: ')+doc.homeTeam+' – '+doc.awayTeam+' · '+own);
 const kickoff=new Date(fixture.kickoff_at);
 const parts=Object.fromEntries(new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Rome',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(kickoff).map(p=>[p.type,p.value]));
 const expectedDate=parts.year+'-'+parts.month+'-'+parts.day,expectedTime=parts.hour+':'+parts.minute;
 const warnings=[];
 if(reversed)warnings.push('Casa/trasferta invertite: controllare il calendario.');
 if(!doc.date)warnings.push('Data non rilevata.');else if(doc.date!==expectedDate)warnings.push('Data: '+expectedDate+' → '+doc.date);
 if(!doc.time)warnings.push('Orario non rilevato.');else if(doc.time!==expectedTime)warnings.push('Orario: '+expectedTime+' → '+doc.time);
 if(!doc.venue)warnings.push('Campo non rilevato.');else if(![fixture.venue_name,fixture.venue_address].some(v=>v&&normalizeCallupName(v)===normalizeCallupName(doc.venue)))warnings.push('Campo: '+(fixture.venue_name||'non impostato')+' → '+doc.venue);
 if(warnings.length){append('p','Verifiche suggerite (eventuali rettifiche nella scheda Info): '+warnings.join(' · ')).className='data-warning';const label=append('label','');const check=document.createElement('input');check.type='checkbox';check.dataset.sheetVerified='';label.append(check,document.createTextNode(' Ho verificato le differenze e confermo la partita.'));}
 const list=document.createElement('div');output.append(list);
 for(const p of sections[0].players){
 const row=document.createElement('label');row.className='staff-field';row.textContent=String(p.name||'Nome illeggibile');
 const select=document.createElement('select');select.dataset.sheetPlayer='';
 select.add(new Option('Associa giocatore',''));
 for(const player of roster)select.add(new Option([player.last_name,player.first_name].filter(Boolean).join(' '),player.id));
 const matches=roster.filter(x=>{const f=normalizeCallupName(x.first_name),l=normalizeCallupName(x.last_name),n=normalizeCallupName(p.name);return !!n&&[l,l+' '+f,f+' '+l,l+' '+f[0],f[0]+' '+l].includes(n)});
 if(matches.length===1)select.value=matches[0].id;
 const number=document.createElement('input');number.type='number';number.min='1';number.max='99';number.step='1';number.placeholder='Maglia';number.dataset.sheetNumber='';if(Number.isInteger(p.number)&&p.number>=1&&p.number<=99)number.value=String(p.number);
 row.append(select,number);list.append(row);
 }
 const review=append('button','Verifica convocati e assenze');review.type='button';review.className='staff-soft';review.dataset.callupImportAction='sheet-review';review.dataset.matchId=matchId;
}
function renderConfirmation(output,roster,included,matchId,numbers=null){
 const summary=document.createElement('p');summary.textContent='Convocati: '+roster.filter(p=>included.has(p.id)).map(p=>(numbers?'#'+numbers[p.id]+' ':'')+[p.last_name,p.first_name].filter(Boolean).join(' ')).join(', ');output.append(summary);
 for(const p of roster.filter(p=>!included.has(p.id))){
 const label=document.createElement('label');label.className='staff-field';label.textContent=[p.last_name,p.first_name].filter(Boolean).join(' ')+' · Motivazione';
 const select=document.createElement('select');select.dataset.importPlayer=p.id;select.add(new Option('Seleziona motivo',''));for(const [key,name] of reasons)select.add(new Option(name,key));label.append(select);output.append(label);
 }
 const submit=document.createElement('button');submit.type='button';submit.className='staff-submit';submit.dataset.callupImportAction='save';submit.dataset.included=JSON.stringify([...included]);submit.dataset.matchId=matchId;if(numbers)submit.dataset.sheetNumbers=JSON.stringify(numbers);submit.textContent='Conferma e salva convocazioni';output.append(submit);
}

const pastedSheets=new WeakMap();
const pasteTypes=['application/pdf','image/jpeg','image/png','image/webp'];
const setPasteStatus=(panel,message)=>{const el=panel.querySelector('[data-callup-paste-status]');if(el)el.textContent=message};
function clearSheet(panel){
 pastedSheets.delete(panel);
 const input=panel.querySelector('[data-callup-sheet]'),area=panel.querySelector('[data-callup-sheet-paste]');
 if(input)input.value='';if(area)area.textContent='';
 setPasteStatus(panel,'');
}
async function normalizePastedFile(file){
 if(!file?.size||file.size>5*1024*1024)throw Error('Dimensione massima 5 MB');
 const b=new Uint8Array(await file.slice(0,16).arrayBuffer());
 const magic=String.fromCharCode(...b);
 const type=magic.startsWith('%PDF-')?'application/pdf':b[0]===137&&magic.slice(1,4)==='PNG'?'image/png':b[0]===255&&b[1]===216?'image/jpeg':magic.startsWith('RIFF')&&magic.slice(8,12)==='WEBP'?'image/webp':null;
 if(!type)throw Error('Il contenuto degli appunti non è un PDF, JPG, PNG o WebP valido');
 return file.type===type?file:new Blob([file],{type});
}
async function storePastedFile(panel,file){
 const normalized=await normalizePastedFile(file);if(!panel.isConnected)return;
 clearSheet(panel);pastedSheets.set(panel,normalized);
 setPasteStatus(panel,'Distinta incollata: '+(normalized.type==='application/pdf'?'PDF':'immagine')+' · '+Math.ceil(normalized.size/1024)+' KB');
 panel.querySelector('[data-callup-preview]')?.replaceChildren();
}
function storePastedText(panel,value){
 clearSheet(panel);panel.querySelector('[data-callup-sheet-paste]').textContent=value;
 setPasteStatus(panel,'Testo pronto per l’analisi');panel.querySelector('[data-callup-preview]')?.replaceChildren();
}
function clipboardFile(data){
 return Array.from(data?.files||[])[0]||Array.from(data?.items||[]).filter(i=>i.kind==='file').map(i=>i.getAsFile()).find(Boolean);
}
export function installCallupMessageImport(getContext){
 const zone=e=>e.target.closest?.('[data-callup-sheet-paste]');
 const receive=async(e,data)=>{
  const area=zone(e);if(!area)return;
  const panel=area.closest('details');if(!panel)return;
  e.preventDefault();
  const file=clipboardFile(data),types=Array.from(data?.types||[]);
  try{
   if(file){await storePastedFile(panel,file);return}
   const value=data?.getData('text/plain')||'';
   if(value.trim()&&!/^(file:|blob:)/i.test(value.trim())){storePastedText(panel,value);return}
   setPasteStatus(panel,'Il browser non ha consegnato il file. Formati disponibili: '+(types.join(', ')||'nessuno')+'. Usa Carica distinta se il PDF non è esposto da iOS.');
  }catch(err){setPasteStatus(panel,err.message)}
 };
 document.addEventListener('paste',e=>{if(zone(e))void receive(e,e.clipboardData)},true);
 document.addEventListener('dragover',e=>{if(zone(e))e.preventDefault()});
 document.addEventListener('drop',e=>{if(zone(e))void receive(e,e.dataTransfer)});
 document.addEventListener('input',e=>{
  const area=zone(e);if(!area)return;
  const panel=area.closest('details');if(!panel)return;
  pastedSheets.delete(panel);const input=panel.querySelector('[data-callup-sheet]');if(input)input.value='';
  setPasteStatus(panel,area.innerText.trim()?'Testo pronto per l’analisi':'');panel.querySelector('[data-callup-preview]')?.replaceChildren();
 });
 document.addEventListener('change',e=>{
  const input=e.target.closest?.('[data-callup-sheet]');if(!input?.files?.length)return;
  const panel=input.closest('details');if(!panel)return;
  pastedSheets.delete(panel);const area=panel.querySelector('[data-callup-sheet-paste]');if(area)area.textContent='';
  setPasteStatus(panel,'');panel.querySelector('[data-callup-preview]')?.replaceChildren();
 });
 document.addEventListener('click',async e=>{
  const button=e.target.closest('[data-callup-import-action]');if(!button)return;
  const ctx=getContext();
  if(!allowed(ctx))return;
  const form=document.querySelector('form[data-staff-form="callups"]');
  const output=button.closest('details')?.querySelector('[data-callup-preview]');
  if(!form||!output)return;
  const roster=[...form.querySelectorAll('[data-callup-player]')].map(row=>{
   const player=(ctx.state.data?.players||[]).find(p=>p.id===row.dataset.callupPlayer)||{};
   return {...player,id:row.dataset.callupPlayer,locked:row.dataset.locked==='true'};
  });
  const match=ctx.resolveMatch().operational;
  const action=button.dataset.callupImportAction;
  const sheetMode=action.startsWith('sheet-')||(action==='save'&&Boolean(button.dataset.sheetNumbers));
  if(!match||!(sheetMode?['scheduled','finished'].includes(match.status):match.status==='scheduled')){output.textContent=sheetMode?'Importazione da distinta consentita prima o dopo la partita, non durante.':'Importazione da messaggio consentita solo prima della partita.';return}
  const panel=button.closest('details');
  if(action==='sheet-clear'){clearSheet(panel);output.replaceChildren();return}
  if(action==='sheet-paste'){
   const area=panel.querySelector('[data-callup-sheet-paste]');
   let types=[];
   try{
    if(navigator.clipboard?.read){
     const items=await navigator.clipboard.read();
     if(!panel.isConnected)return;
     types=items.flatMap(item=>item.types);
     for(const item of items){
      const type=item.types.find(t=>pasteTypes.includes(t)||/pdf|octet-stream/i.test(t));
      if(type){await storePastedFile(panel,await item.getType(type));return}
     }
     for(const item of items){if(item.types.includes('text/plain')){const value=await (await item.getType('text/plain')).text();if(value.trim()&&!/^(file:|blob:)/i.test(value.trim())){storePastedText(panel,value);return}}}
    }else if(navigator.clipboard?.readText){const value=await navigator.clipboard.readText();if(value.trim()&&panel.isConnected&&!/^(file:|blob:)/i.test(value.trim())){storePastedText(panel,value);return}}
   }catch(err){if(panel.isConnected)setPasteStatus(panel,'Accesso diretto agli appunti non riuscito: '+err.message)}
   if(panel.isConnected){area.focus();setPasteStatus(panel,'Tieni premuto nel riquadro e scegli Incolla dal menu iOS. Formati esposti dal browser: '+(types.join(', ')||'nessuno rilevato')+'.')}
   return;
  }
  if(action==='sheet-preview'){
   const file=panel.querySelector('[data-callup-sheet]')?.files?.[0]||pastedSheets.get(panel)||panel.querySelector('[data-callup-sheet-paste]')?.innerText.trim();
   if(!file){output.textContent='Carica o incolla una distinta PDF, immagine o testo.';return}
   const matchId=form.dataset.callupMatch,fixture=ctx.resolveMatch().fixture,team=ctx.state.base?.team;
   button.disabled=true;output.textContent='Lettura della distinta in corso…';
   try{let doc=null;if(typeof file!=='string'&&(file.type==='application/pdf'||/\.pdf$/i.test(file.name||''))){try{doc=await readDigitalCsi(file)}catch{}}if(!doc)doc=await readCallupSheet(matchId,file);if(!output.isConnected||ctx.resolveMatch().operational?.id!==matchId)return;sheetPreview(doc,fixture,team,roster,output,matchId)}
   catch(error){output.textContent=error.message}
   finally{clearSheet(panel);button.disabled=false}
   return;
  }
  if(button.dataset.callupImportAction==='sheet-review'){
   if(button.dataset.matchId!==form.dataset.callupMatch)return;
   const check=output.querySelector('[data-sheet-verified]');
   if(check&&!check.checked){ctx.toast('Conferma le differenze della partita');return}
   const numbers={},used=new Set();
   for(const select of output.querySelectorAll('[data-sheet-player]')){
    const id=select.value,n=Number(select.parentElement.querySelector('[data-sheet-number]').value);
    if(!roster.some(p=>p.id===id)||Object.hasOwn(numbers,id)||!Number.isInteger(n)||n<1||n>99||used.has(n)){ctx.toast('Associa ogni giocatore e verifica numeri univoci da 1 a 99');return}
    numbers[id]=n;used.add(n);
   }
   const included=new Set(Object.keys(numbers));
   if(!included.size){ctx.toast('Nessun convocato riconosciuto');return}
   const protectedPlayers=(ctx.state.matchData?.players||[]).filter(p=>p.started||['starter','bench'].includes(p.selection_status)||Number(p.minutes_played)>0);
   const omitted=roster.filter(p=>!included.has(p.id)&&(p.locked||protectedPlayers.some(x=>x.player_id===p.id)));
   if(omitted.length){ctx.toast('Distinta incompleta: '+omitted.map(p=>[p.last_name,p.first_name].filter(Boolean).join(' ')).join(', '));return}
   const conflicts=protectedPlayers.filter(p=>included.has(p.player_id)&&p.shirt_number!=null&&Number(p.shirt_number)!==numbers[p.player_id]);
   if(conflicts.length){ctx.toast('Numeri diversi dalla formazione registrata: '+conflicts.map(p=>{const x=roster.find(r=>r.id===p.player_id);return [x?.last_name,x?.first_name].filter(Boolean).join(' ')+' (#'+p.shirt_number+' → #'+numbers[p.player_id]+')'}).join(', ')+'. Rettifica prima la formazione.');return}
   output.replaceChildren();renderConfirmation(output,roster,included,form.dataset.callupMatch,numbers);return;
  }
  if(button.dataset.callupImportAction==='preview'){
   if((ctx.state.matchData?.players||[]).some(p=>p.started||['starter','bench'].includes(p.selection_status)||Number(p.minutes_played)>0)){output.textContent='La formazione è già stata inserita. Per evitare di alterarla, modifica le disponibilità manualmente.';return}
   const result=parseCallupMessage(document.querySelector('[data-callup-message]')?.value,roster);
   output.replaceChildren();
   const problem=result.error||[...result.unknown,...result.ambiguous].join(', ');
   if(problem){const el=document.createElement('p');el.className='data-warning';el.textContent='Lista non valida. '+problem;output.append(el);return}
   const included=new Set(result.matched.map(p=>p.id));
   if(roster.some(p=>p.locked&&!included.has(p.id))){output.textContent='Esclusione incompatibile con giocatori già scesi in campo.';return}
   renderConfirmation(output,roster,included,form.dataset.callupMatch);
   return;
  }
  if(button.dataset.callupImportAction!=='save')return;
  const matchId=form.dataset.callupMatch, included=new Set(JSON.parse(button.dataset.included||'[]'));
  if(button.dataset.matchId!==matchId||match.id!==matchId)return;
  const numbers=button.dataset.sheetNumbers?JSON.parse(button.dataset.sheetNumbers):null;
  const selected=[...output.querySelectorAll('select[data-import-player]')];
  if(selected.some(s=>!s.value)||selected.length+included.size!==roster.length){ctx.toast('Indica la motivazione per ogni escluso');return}
  const rows=roster.map(p=>({player_id:p.id,selection_status:included.has(p.id)?'available':'absent',unavailability_reason:included.has(p.id)?null:selected.find(s=>s.dataset.importPlayer===p.id)?.value,...(numbers&&included.has(p.id)?{shirt_number:numbers[p.id]}:{})}));
  if(rows.some(r=>r.selection_status==='absent'&&!r.unavailability_reason))return;
  button.disabled=true;
  try{
   const existing=await get('app_match_players','select=player_id,selection_status,started,minutes_played,shirt_number,unavailability_reason&match_id=eq.'+encodeURIComponent(matchId)+'&limit=200');
   const protectedPlayers=existing.filter(p=>p.started||['starter','bench'].includes(p.selection_status)||Number(p.minutes_played)>0);
   if(!numbers&&protectedPlayers.length)throw Error('Formazione già inserita: importazione da messaggio bloccata');
   if(numbers&&protectedPlayers.some(p=>rows.some(r=>r.player_id===p.player_id&&(r.selection_status==='absent'||(p.shirt_number!=null&&Number(p.shirt_number)!==r.shirt_number)))))throw Error('La distinta è in conflitto con la formazione registrata');
   await rpc('tm_app_save_callups',{p_match_id:matchId,p_rows:rows});
   const saved=await get('app_match_players','select=player_id,selection_status,unavailability_reason,shirt_number&match_id=eq.'+encodeURIComponent(matchId)+'&limit=200');
   if(rows.some(r=>{const prev=protectedPlayers.find(p=>p.player_id===r.player_id);return !saved.some(s=>s.player_id===r.player_id&&s.selection_status===(prev?.selection_status||r.selection_status)&&(s.unavailability_reason||null)===((prev?prev.unavailability_reason:r.unavailability_reason)||null)&&(!Object.hasOwn(r,'shirt_number')||Number(s.shirt_number)===r.shirt_number))}))throw Error('Verifica dei dati salvati non riuscita');
   let aiPublished=true;
   try{await publishOfficialCallups(matchId)}catch(error){
    aiPublished=false;console.warn('Convocazioni salvate, ma pubblicazione AI non registrata:',error);
   }
   await ctx.reloadAll();
   ctx.state.matchData=await ctx.loadMatchInfo(matchId);
   ctx.render();
   ctx.toast('Convocati importati: '+included.size+' · esclusi: '+selected.length+(aiPublished?'':' · Aggiornamento AI non registrato'));
  }catch(error){button.disabled=false;ctx.toast('Importazione non salvata: '+error.message)}
 });
}
