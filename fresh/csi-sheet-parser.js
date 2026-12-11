// CSI digital sheet parser. Coordinates are PDF points, with Y increasing upwards.
export function parseCsiPage(items){
 const clean=s=>String(s||'').replace(/\s+/g,' ').trim();
 const norm=s=>clean(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const cells=items.filter(i=>i.str?.trim()&&i.transform).map(i=>({s:clean(i.str),x:i.transform[4],y:i.transform[5],w:i.width||0}));
 const lines=[];
 for(const cell of cells.sort((a,b)=>b.y-a.y||a.x-b.x)){
  let line=lines.find(l=>Math.abs(l.y-cell.y)<2.5);
  if(!line){line={y:cell.y,c:[]};lines.push(line)}line.c.push(cell);
 }
 for(const l of lines){l.c.sort((a,b)=>a.x-b.x);l.s=l.c.map(c=>c.s).join(' ')}
 const all=lines.map(l=>l.s).join('\n');
 if(!/Centro Sportivo Italiano|Comitato CSI/i.test(all))return null;
 const header=lines.find(l=>/Cognome e nome/i.test(l.s)&&/Data nascita/i.test(l.s));
 if(!header)return null;
 const staff=lines.find(l=>l.y<header.y&&/Ruolo squadra/i.test(l.s));
 if(!staff)return null;
 const nameCell=header.c.find(c=>/Cognome/i.test(c.s)),birthCell=header.c.find(c=>/Data nascita|Data/i.test(c.s));
 if(!nameCell||!birthCell)return null;
 const top=lines.filter(l=>l.y>header.y).map(l=>l.s).join('\n');
 const home=top.match(/Squadra ospitante:\s*(.*?)\s*Squadra ospite:/i)?.[1];
 const away=top.match(/Squadra ospite:\s*([^\n]+)/i)?.[1];
 const owner=lines.filter(l=>l.y>header.y).flatMap(l=>l.c).map(c=>c.s.match(/^(.+?)\s*\(\d{4,}\)/)?.[1]).find(Boolean)||top.match(/(?:^|\n)([^\n]+?)\s*\(\d{4,}\)(?:\s|$)/)?.[1];
 const date=top.match(/Gara del giorno:\s*(\d{2})\/(\d{2})\/(\d{4})/i);
 const time=top.match(/alle ore:\s*(\d{1,2}:\d{2})/i)?.[1];
 const venue=top.match(/Localit[aà]:\s*\*?\s*([\s\S]*?)(?=Orario consegna distinta:|$)/i)?.[1]?.replace(/Colore maglia:[^\n]*/i,'');
 if(!home||!away||!owner||!date)return null;
 const players=[];const pending=[];
 const table=lines.filter(l=>l.y<header.y-2&&l.y>staff.y+2);
 for(const l of table){
  const n=l.c.find(c=>c.x<nameCell.x-8&&/^\d{1,2}$/.test(c.s));
  const names=l.c.filter(c=>c.x>=nameCell.x-8&&c.x<birthCell.x-8&&/\p{L}/u.test(c.s)).map(c=>c.s);
  if(n){players.push({number:Number(n.s),name:names.join(' '),y:l.y});}
  else if(names.length){pending.push({name:names.join(' '),y:l.y})}
 }
 for(const p of pending){const nearest=players.slice().sort((a,b)=>Math.abs(a.y-p.y)-Math.abs(b.y-p.y))[0];if(!nearest||Math.abs(nearest.y-p.y)>12)return null;nearest.name=p.y>nearest.y?p.name+' '+nearest.name:nearest.name+' '+p.name}
 if(players.length<1||players.length>20||players.some(p=>!p.name||p.number<1||p.number>99)||new Set(players.map(p=>p.number)).size!==players.length)return null;
 return {source:'csi-digital',homeTeam:clean(home),awayTeam:clean(away),date:date[3]+'-'+date[2]+'-'+date[1],time:time||null,venue:clean(venue)||null,teams:[{team:clean(owner),players:players.map(({number,name})=>({number,name:clean(name)}))}]};
}
export async function readDigitalCsi(file){
 const pdfjs=await import('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs');
 pdfjs.GlobalWorkerOptions.workerSrc='https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';
 const task=pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false});
 try{const doc=await task.promise;if(doc.numPages!==1)return null;const page=await doc.getPage(1);return parseCsiPage((await page.getTextContent()).items)}finally{await task.destroy()}
}
