export function recoverIdentity(fixture,payload,rawUrl){
 if(payload.home.name&&payload.away.name)return payload;
 const code=String(fixture.match_code||'').trim().toUpperCase();
 if(!code||String(payload.code||'').trim().toUpperCase()!==code)throw Error('Codice gara mancante o non corrispondente: impossibile recuperare le squadre');
 const path=value=>String(value||'').match(/^https:\/\/live\.centrosportivoitaliano\.it(\/\d+\/Calcio-a-11\/[^/?#]+\/[^/?#]+\/P[A-Z0-9]+)\/?(?:[?#].*)?$/i)?.[1]||null;
 const expected=path(fixture.source_url),actual=path(rawUrl);
 if(!expected||expected!==actual||expected.split('/').pop().toUpperCase()!=='P'+code)throw Error('Link CSI non corrispondente: impossibile recuperare le squadre');
 if(!fixture.home_team||!fixture.away_team)throw Error('Squadre non configurate nel calendario');
 return {...payload,home:{...payload.home,name:payload.home.name||fixture.home_team},away:{...payload.away,name:payload.away.name||fixture.away_team}};
}
