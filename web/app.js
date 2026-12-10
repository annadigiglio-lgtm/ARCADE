'use strict';
const $ = id => document.getElementById(id);
const number = new Intl.NumberFormat('it-IT');
const euro = new Intl.NumberFormat('it-IT', {style:'currency',currency:'EUR'});
function drawComparison(rows,edition) {
  $('comparison-empty').hidden=rows.length>0;
  $('comparison-table').hidden=!rows.length;
  $('comparison').replaceChildren(...rows.map(row=>{
    const tr=document.createElement('tr');
    if(String(row.edizione)===edition) tr.className='current-edition';
    [row.edizione,row.codiceStand,row.padiglione,
      row.mq==null?'—':`${number.format(row.mq)} m²`,
      row.imponibile==null?'—':euro.format(row.imponibile),
      ...[row.visite,row.contatti,row.ingressiPadiglione].map(value=>value==null?'—':number.format(value))
    ].forEach(value=>{const td=document.createElement('td');td.textContent=value;tr.append(td);});
    return tr;
  }));
}
function drawExhibitorOverview(summaries) {
  const hasStands=summaries.length>0;
  $('summaries-empty').hidden=hasStands;
  $('exhibitor-metrics').hidden=!hasStands;
  $('stand-details').hidden=summaries.length<2;
  $('overview-stands').hidden=!hasStands;
  if(!hasStands) return;
  $('overview-stands').textContent=summaries.length===1
    ? `Stand ${summaries[0].codiceStand}`
    : `${number.format(summaries.length)} stand con contratto firmato`;
  const total=field=>summaries.reduce((sum,row)=>sum+Number(row[field] ?? 0),0);
  const known=field=>summaries.filter(row=>row[field]!=null).length;
  const coverage=field=>{
    const count=known(field);
    return count>0 && count<summaries.length ? `Dati disponibili per ${count} stand su ${summaries.length}` : '';
  };
  const costs=known('imponibile');
  const visits=known('visite');
  const contacts=known('contatti');
  const collected=total('contatti');
  const usable=known('contattiConConsenso');
  const costPerContact=costs===summaries.length && contacts===summaries.length && collected>0
    ? euro.format(total('imponibile')/collected) : '—';
  const metrics=[
    ['Costo IVA esclusa',costs ? euro.format(total('imponibile')) : '—',coverage('imponibile')],
    ['Visite agli stand',visits ? number.format(total('visite')) : '—',visits ? coverage('visite') : 'Non rilevate'],
    ['Contatti raccolti',contacts ? number.format(collected) : '—',
      [usable ? `${number.format(total('contattiConConsenso'))} utilizzabili` : '',coverage('contatti')].filter(Boolean).join(' · ') || (contacts ? '' : 'Non rilevati')],
    ['Costo per contatto',costPerContact,costPerContact==='—' ? 'Dati insufficienti per il calcolo' : 'Sui contatti raccolti']
  ];
  $('exhibitor-metrics').replaceChildren(...metrics.map(([label,value,note])=>{
    const item=document.createElement('div');
    const term=document.createElement('dt'); term.textContent=label;
    const amount=document.createElement('dd'); amount.textContent=value;
    item.append(term,amount);
    if(note) {
      const description=document.createElement('dd'); description.className='exhibitor-metric-note'; description.textContent=note;
      item.append(description);
    }
    return item;
  }));
  tableRows('stand-summaries',summaries.map(row=>[
    row.codiceStand,row.imponibile==null?'—':euro.format(row.imponibile),
    ...[row.visite,row.contatti,row.contattiConConsenso].map(value=>value==null?'—':number.format(value)),
    row.costoPerContatto==null?'—':euro.format(row.costoPerContatto)
  ]));
}
const romeDay = new Intl.DateTimeFormat('sv-SE', {timeZone:'Europe/Rome'});
const romeTime = new Intl.DateTimeFormat('it-IT', {timeZone:'Europe/Rome',hour:'2-digit',minute:'2-digit'});
const readableDay = new Intl.DateTimeFormat('it-IT', {dateStyle:'long',timeZone:'Europe/Rome'});
const hourlyNumber = new Intl.NumberFormat('it-IT', {useGrouping:'always'});
let session = null;
let timer = null;
let pending = null;
let unusableContacts = [];
let contactFacets = [];
const selectedContactDays = new Set();
let contactRequest = null;
const contactsPageSize = 5;
let historicalDays = null;
let historicalDay = null;
let demoTime = null;
let demoRunning = false;
let hourlyData = null;
let trendData = null;
let exhibitorVisits = [];
let visibleVisits = [];
let visitsRequest = null;
let passageDetail = null;
let passagesRequest = null;
function stopDemo() { demoRunning=false; $('demo-play').textContent='Riproduci la giornata'; }
function selectStaffDay(day, time) {
  stopDemo();
  historicalDay=day;
  demoTime=day ? time ?? day.apertura : null;
  $('historical-controls').hidden=!day;
  $('demo-time-hint').hidden=!day;
  showTimeError();
  if(day) {
    showDemoTime();
    $('demo-time-hint').textContent=`Orario italiano · Dalle ${day.apertura} alle ${day.chiusura}`;
  }
  $('staff-day-help').textContent=day
    ? 'Scegli un’ora per vedere le presenze stimate e gli ingressi registrati fino a quel momento. La riproduzione avanza di 15 minuti per volta.'
    : historicalDays.size
      ? 'Dati della giornata corrente, aggiornati ogni 30 secondi. Nel menu trovi anche le giornate passate con ingressi registrati.'
      : 'Dati della giornata corrente, aggiornati ogni 30 secondi. Nessuna giornata storica disponibile.';
}
function showCalendar({giornate,riferimento}) {
  historicalDays=new Map(giornate.map(day=>[day.giorno,day]));
  const select=$('staff-day');
  select.replaceChildren(new Option('Oggi',''),...giornate.map(day=>
    new Option(readableDay.format(new Date(day.giorno+'T12:00:00Z')),day.giorno)));
  const reference=new Date(riferimento);
  const day=historicalDays.get(romeDay.format(reference));
  const time=romeTime.format(reference);
  select.value=day?.giorno ?? '';
  selectStaffDay(day,day && time>=day.apertura && time<=day.chiusura ? time : undefined);
  select.disabled=false;
}
function clearPrivateData() {
  visitsRequest?.abort();
  visitsRequest=null;
  exhibitorVisits=[];
  visibleVisits=[];
  $('visit-status').hidden=true;
  $('exhibitor-visits').hidden=true;
  $('overview-stands').hidden=true;
  $('exhibitor-metrics').hidden=true;
  $('stand-details').hidden=true;
  $('stand-details').open=false;
  $('comparison-table').hidden=true;
  ['comparison','exhibitor-metrics','visit-trend','visit-highlights','contacts','renewal','stand-summaries'].forEach(id=>$(id).replaceChildren());
  ['comparison-empty','contacts-empty','renewal-empty','summaries-empty'].forEach(id=>$(id).hidden=true);
  contactRequest?.abort();
  contactRequest=null;
  unusableContacts=[];
  contactFacets=[];
  selectedContactDays.clear();
  $('contact-days').open=false;
  $('contact-days').hidden=true;
  $('contact-day-options').replaceChildren();
  $('contact-type').value='all';
  $('contact-clear').disabled=true;
  for(const id of ['contact-stand','contact-age','contact-interest']) $(id).replaceChildren();
  $('contacts-filter-help').hidden=true;
  $('contact-filters').hidden=true;
  $('contact-finder').hidden=true;
  $('contacts-unusable').hidden=true;
  $('unusable-list').replaceChildren();
  $('contact-results').textContent='';
  $('contacts-summary').hidden=true;
  $('contact-dialog').close();
  $('contact-details').replaceChildren();
  $('contacts-page').textContent='';
  $('contacts-pagination').hidden=true;
  $('contacts-prev').disabled=true; $('contacts-next').disabled=true;
}
function tableRows(id,rows) {
  $(id).replaceChildren(...rows.map(values=>{
    const tr=document.createElement('tr');
    values.forEach(value=>{const td=document.createElement('td');td.textContent=value??'—';tr.append(td);});
    return tr;
  }));
}
function selectedDemoTime() {
  const parts=$('demo-time').value.trim().match(/^(\d{1,2})[:.](\d{2})$/);
  const value=parts ? `${parts[1].padStart(2,'0')}:${parts[2]}` : '';
  if(!value || Number(parts[2])>59 || value<historicalDay.apertura || value>historicalDay.chiusura) {
    throw new Error(`Scegli un orario fra le ${historicalDay.apertura} e le ${historicalDay.chiusura}.`);
  }
  return value;
}
function showTimeError(text='') {
  $('demo-time-error').textContent=text;
  $('demo-time-error').hidden=!text;
  $('demo-time').setAttribute('aria-invalid',String(Boolean(text)));
}
function showDemoTime() {
  $('demo-time').value=demoTime;
  $('demo-earlier').disabled=demoTime<=historicalDay.apertura;
  $('demo-later').disabled=demoTime>=historicalDay.chiusura;
}
function timeMinutes(value) {
  const [hours,minutes]=value.split(':').map(Number);
  return hours*60+minutes;
}
function shiftDemoTime(offset) {
  if(!historicalDay) return;
  const min=timeMinutes(historicalDay.apertura);
  const max=timeMinutes(historicalDay.chiusura);
  const next=Math.max(min,Math.min(timeMinutes(demoTime)+offset,max));
  demoTime=`${String(Math.floor(next/60)).padStart(2,'0')}:${String(next%60).padStart(2,'0')}`;
  showDemoTime();
}
function applyDemoTime(automatic=false) {
  if(!historicalDay) return;
  try {
    const time=selectedDemoTime();
    $('demo-time').value=time;
    showTimeError();
    if(time===demoTime && (automatic || pending)) return;
    stopDemo();
    demoTime=time;
    showDemoTime();
    refresh();
  } catch(error) {
    showTimeError(error.message);
  }
}
function message(text='') { $('message').textContent=text; }
async function api(path, options={}, signal) {
  const requestSession=session;
  const timeout=AbortSignal.timeout(30000);
  const response=await fetch(path, { ...options, signal:signal?AbortSignal.any([signal,timeout]):timeout, headers:{'Content-Type':'application/json', ...(session ? {Authorization:`Bearer ${session.accessToken}`} : {})}, cache:'no-store' });
  const body=await response.json().catch(()=>({message:'Risposta del server non valida'}));
  if (!response.ok) {
    if(response.status===401 && session && session===requestSession) logout();
    throw new Error(body.message || 'Impossibile recuperare i dati');
  }
  return body;
}
function card(label,value,code,description) {
  const el=document.createElement('article'); el.className='card';
  if(code) { const tag=document.createElement('span'); tag.className='code'; tag.textContent=code; el.append(tag); }
  const title=document.createElement('h3'); title.textContent=label;
  const amount=document.createElement('strong'); amount.textContent=value==null ? '—' : number.format(value);
  el.append(title,amount);
  if(description) {
    const note=document.createElement('p'); note.className='card-note'; note.textContent=description; el.append(note);
  }
  return el;
}
function drawHourly() {
  if(!hourlyData) return;
  const {entries,pavilions,instant}=hourlyData;
  const metric=$('hourly-metric').value;
  const byGate=$('hourly-group').value==='varco';
  const columns=byGate
    ? [...new Set(entries.map(row=>row.codiceVarco))].sort().map(gate=>({key:gate,label:gate.replace('-', ' ')}))
    : pavilions.map(row=>({key:row.padiglione,label:`${row.padiglione} · ${row.nomePadiglione}`}));
  const hasEntries=entries.some(row=>row.ora!=null);
  $('hourly-help').textContent=metric==='ingressi'
    ? 'Ogni lettura valida conta un passaggio. Per esempio, un biglietto famiglia da quattro persone vale un passaggio. Seleziona un numero per vedere le letture.'
    : 'Un biglietto famiglia da quattro persone conta quattro persone a ogni lettura. Chi passa più volte può essere contato più volte. Seleziona un numero per vedere le letture.';
  $('hourly-empty').hidden=hasEntries;
  $('hourly-table').hidden=!hasEntries;

  const header=document.createElement('tr');
  for(const label of ['Fascia oraria',...columns.map(column=>column.label),'Totale']) {
    const th=document.createElement('th'); th.scope='col'; th.textContent=label; header.append(th);
  }
  $('entries-head').replaceChildren(header);

  const hours=new Map();
  for(const row of entries) {
    if(row.ora==null) continue;
    const start=Date.parse(row.ora);
    if(!hours.has(start)) hours.set(start,new Map());
    const key=byGate ? row.codiceVarco : row.padiglione;
    const counts=hours.get(start);
    counts.set(key,(counts.get(key) ?? 0)+Number(row[metric]));
  }
  $('entries').replaceChildren(...Array.from(hours,([start,counts])=>{
    const tr=document.createElement('tr');
    const end=start+60*60*1000;
    const partial=end>instant;
    const label=document.createElement('th'); label.scope='row';
    const interval=`${romeTime.format(start)}–${romeTime.format(Math.min(end,instant))}`;
    label.textContent=interval;
    if(partial) {
      const note=document.createElement('small'); note.textContent='Fascia parziale'; label.append(note);
    }
    tr.append(label);
    const values=columns.map(column=>counts.get(column.key) ?? 0);
    const totals=[...values,values.reduce((sum,count)=>sum+count,0)];
    for(const [index,value] of totals.entries()) {
      const td=document.createElement('td');
      const column=columns[index];
      const formatted=hourlyNumber.format(value);
      if(value>0) {
        const button=document.createElement('button');
        button.type='button'; button.className='hourly-count'; button.textContent=formatted;
        button.setAttribute('aria-label',`Dettaglio ${column?.label ?? 'di tutti i padiglioni'}, ${interval}, ${formatted} ${metric==='ingressi' ? 'passaggi' : 'persone nei passaggi'}`);
        const filter=column ? {[byGate ? 'varco' : 'padiglione']:column.key} : {};
        button.addEventListener('click',()=>openPassages({start,instant,filter,interval,label:column?.label}));
        td.append(button);
      } else {
        td.textContent=formatted;
      }
      tr.append(td);
    }
    return tr;
  }));
}
function openPassages(detail) {
  clearTimeout(timer);
  passageDetail=detail;
  $('passages-period').textContent=`${readableDay.format(detail.start)} · ${detail.interval} · ${detail.label ?? 'Tutti i padiglioni'}`;
  $('passages-dialog').showModal();
  loadPassages(0);
}
async function loadPassages(page) {
  const detail=passageDetail;
  if(!detail) return;
  passagesRequest?.abort();
  const controller=new AbortController();
  passagesRequest=controller;
  const query=new URLSearchParams({ora:new Date(detail.start).toISOString(),istante:new Date(detail.instant).toISOString(),page});
  for(const [key,value] of Object.entries(detail.filter)) query.set(key,value);
  $('passages-prev').disabled=true;
  $('passages-next').disabled=true;
  $('passages-status').textContent='Caricamento…';
  $('passages-rows').replaceChildren();
  try {
    const rows=await api('/affluenza/passaggi?'+query,{},controller.signal);
    if(passagesRequest!==controller) return;
    const readTime=new Intl.DateTimeFormat('it-IT',{timeZone:'Europe/Rome',hour:'2-digit',minute:'2-digit',second:'2-digit'});
    tableRows('passages-rows',rows.slice(0,50).map(row=>[
      readTime.format(new Date(row.rilevatoIl)),row.codiceVarco,row.codiceBiglietto,number.format(row.persone)
    ]));
    $('passages-status').textContent=rows.length ? `Pagina ${page+1}` : 'Nessun passaggio in questa fascia.';
    detail.page=page;
    $('passages-prev').disabled=page===0;
    $('passages-next').disabled=rows.length<=50;
  } catch(error) {
    if(passagesRequest!==controller) return;
    $('passages-status').textContent=error.message;
    $('passages-prev').disabled=detail.page===undefined || detail.page===0;
    $('passages-next').disabled=detail.page===undefined;
  }
}
function drawTrend() {
  if(!trendData) return;
  const byGate=$('trend-group').value==='varco';
  const {pavilions,gates,instant}=trendData;
  const groupLabel=byGate ? 'Varco' : 'Padiglione';
  const valueLabel=byGate ? 'Passaggi' : 'Presenze stimate';
  $('trend-help').textContent=byGate
    ? 'Letture valide dei biglietti per varco, in fasce di cinque minuti. L’ultima fascia conta le letture fino all’orario mostrato.'
    : 'Presenze stimate per padiglione, dall’apertura all’istante mostrato, ogni cinque minuti.';
  let rows=pavilions.map(row=>({time:Date.parse(row.istante),group:row.padiglione,value:row.presenti}));
  if(byGate) {
    const gateNames=[...new Set(gates.map(row=>row.codiceVarco))].sort();
    const counts=new Map();
    for(const row of gates) {
      if(row.ora==null) continue;
      const time=Date.parse(row.ora);
      if(!counts.has(time)) counts.set(time,new Map());
      counts.get(time).set(row.codiceVarco,row.ingressi);
    }
    const step=5*60*1000;
    rows=[];
    for(let time=Math.min(...counts.keys());time<=instant;time+=step) {
      for(const gate of gateNames) {
        rows.push({time,group:gate.replace('-', ' '),value:counts.get(time)?.get(gate) ?? 0});
      }
    }
  }
  drawTimeChart($('trend'),rows,groupLabel,valueLabel);
}
function drawTimeChart(container,rows,groupLabel,valueLabel,detailLabel='Leggi i dati del grafico') {
  container.replaceChildren();
  if(!rows.length) { container.textContent='Nessun dato di andamento disponibile.'; return; }
  const ns='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 800 280'); svg.setAttribute('role','img');
  svg.setAttribute('aria-label',`${valueLabel} per ${groupLabel.toLowerCase()}`);
  const start=Math.min(...rows.map(r=>r.time));
  const end=Math.max(...rows.map(r=>r.time));
  const max=Math.max(1,...rows.map(r=>r.value));
  const x=value=>65+(value-start)/Math.max(1,end-start)*710;
  const y=value=>225-value/max*200;
  const element=(name,attrs,text)=>{const el=document.createElementNS(ns,name);for(const [key,value] of Object.entries(attrs)) el.setAttribute(key,value);if(text!=null) el.textContent=text;svg.append(el);return el;};
  for(const fraction of [0,.5,1]) {
    element('line',{x1:65,x2:775,y1:y(max*fraction),y2:y(max*fraction),stroke:'var(--line)'});
    element('text',{x:55,y:y(max*fraction)+5,'text-anchor':'end',fill:'var(--muted)','font-size':12},number.format(Math.round(max*fraction)));
  }
  const legend=document.createElement('div');legend.className='chart-legend';
  const colors=['var(--accent)','var(--warm)','#9ecbb2','#e3a8b1'];
  [...new Set(rows.map(r=>r.group))].sort().forEach((group,index)=>{
    const points=rows.filter(r=>r.group===group).sort((a,b)=>a.time-b.time);
    const color=colors[index%colors.length];
    element('polyline',{points:points.map(r=>`${x(r.time)},${y(r.value)}`).join(' '),fill:'none',stroke:color,'stroke-width':3,'stroke-linejoin':'round'});
    if(points.length===1) element('circle',{cx:x(points[0].time),cy:y(points[0].value),r:4,fill:color});
    const label=document.createElement('span');label.style.color=color;label.textContent=group;legend.append(label);
  });
  const time=value=>new Date(value).toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Rome'});
  const minute=60*1000;
  const [startHour,startMinute]=time(start).split(':').map(Number);
  const localMidnight=Math.floor(start/minute)*minute-(startHour*60+startMinute)*minute;
  for(const [layout,maxIntervals] of [['regular',10],['compact',3]]) {
    const axis=document.createElementNS(ns,'g');
    axis.setAttribute('class',`time-axis time-axis-${layout}`);
    axis.setAttribute('fill','var(--muted)');
    const span=end-start;
    const steps=[15,30,60,120,180,360,720].map(minutes=>minutes*minute);
    const step=steps.find(interval=>span<=interval*maxIntervals) ?? steps.at(-1);
    const ticks=[start];
    for(let tick=localMidnight+Math.ceil((start-localMidnight)/step)*step;tick<end;tick+=step) {
      if(tick-start>=step/2 && end-tick>=step/2) ticks.push(tick);
    }
    if(end!==start) ticks.push(end);
    for(const tick of ticks) {
      const label=document.createElementNS(ns,'text');
      label.setAttribute('x',x(tick));
      label.setAttribute('y',255);
      label.setAttribute('text-anchor',tick===start ? 'start' : tick===end ? 'end' : 'middle');
      label.textContent=time(tick);
      axis.append(label);
    }
    svg.append(axis);
  }
  container.append(legend,svg);
  const details=document.createElement('details'); const summary=document.createElement('summary');summary.textContent=detailLabel;details.append(summary);
  const table=document.createElement('table');const head=document.createElement('thead');const tr=document.createElement('tr');
  for(const title of ['Ora italiana',groupLabel,valueLabel]) { const th=document.createElement('th');th.scope='col';th.textContent=title;tr.append(th); }head.append(tr);table.append(head);
  const body=document.createElement('tbody');
  rows.forEach(row=>{const tr=document.createElement('tr');[time(row.time),row.group,number.format(row.value)].forEach(value=>{const td=document.createElement('td');td.textContent=value;tr.append(td);});body.append(tr);});
  table.append(body);
  const tableWrap=document.createElement('div'); tableWrap.className='table-wrap'; tableWrap.append(table);
  details.append(tableWrap);container.append(details);
}
function drawExhibitorVisits() {
  const day=$('visit-day').value;
  const selectedStand=$('visit-stand').value;
  const rows=visibleVisits;
  if(!rows.length) {
    $('visit-highlights').replaceChildren(); $('visit-trend').replaceChildren();
    $('visit-status').textContent='Nessuna visita registrata per la selezione.';
    $('visit-status').hidden=false;
    return;
  }
  $('visit-status').hidden=true;
  const total=!$('visit-group').disabled && !selectedStand && $('visit-group').value==='total';
  const stands=total ? ['Tutti gli stand'] : [...new Set(rows.map(row=>row.codiceStand))].sort();
  const hourMs=60*60*1000;
  const hourOfDay=time=>Number(romeTime.format(time).slice(0,2));
  const firstTime=Date.parse(rows[0].ora);
  const origin=firstTime-hourOfDay(firstTime)*hourMs;
  const hours=new Map();
  for(const row of rows) {
    const recorded=Date.parse(row.ora);
    const time=day ? recorded : origin+hourOfDay(recorded)*hourMs;
    if(!hours.has(time)) hours.set(time,new Map());
    const counts=hours.get(time);
    const stand=total ? stands[0] : row.codiceStand;
    counts.set(stand,(counts.get(stand) ?? 0)+Number(row.scansioni));
  }
  const points=[];
  const lastHour=Math.max(...hours.keys());
  for(let time=Math.min(...hours.keys());time<=lastHour;time+=60*60*1000) {
    for(const stand of stands) {
      points.push({time,group:stand,value:hours.get(time)?.get(stand) ?? 0});
    }
  }
  drawTimeChart($('visit-trend'),points,'Stand','Visite','Mostra il dettaglio ora per ora');
  let visits=0;
  let peak=0;
  let peakHour;
  for(const [hour,counts] of [...hours].sort(([first],[second])=>first-second)) {
    const hourlyVisits=[...counts.values()].reduce((sum,count)=>sum+count,0);
    visits+=hourlyVisits;
    if(hourlyVisits>peak) {
      peak=hourlyVisits;
      peakHour=hour;
    }
  }
  const highlights=[
    [day ? 'Visite nella giornata' : 'Visite nelle giornate rilevate',number.format(visits)],
    ['Fascia con più visite',peakHour===undefined ? '—' : `${romeTime.format(peakHour)}–${romeTime.format(peakHour+60*60*1000)}`],
    ['Visite nella fascia di punta',number.format(peak)]
  ];
  $('visit-highlights').replaceChildren(...highlights.map(([label,value])=>{
    const item=document.createElement('div');
    const term=document.createElement('dt'); term.textContent=label;
    const description=document.createElement('dd'); description.textContent=value;
    item.append(term,description);
    return item;
  }));
}
function readVisits(edition,filters,signal) {
  const params=new URLSearchParams({edizione:edition});
  for(const [key,value] of Object.entries(filters)) if(value) params.set(key,value);
  return api('/espositore/me/visite?'+params,{},signal);
}
function updateVisitControls() {
  const stand=$('visit-stand');
  const multipleStands=stand.children.length>2;
  const showGrouping=multipleStands && !stand.value;
  $('visit-stand-filter').hidden=!multipleStands;
  stand.disabled=!multipleStands;
  $('visit-group-filter').hidden=!showGrouping;
  $('visit-group').disabled=!showGrouping;
  $('visit-clear').disabled=!($('visit-day').value || stand.value);
}
async function applyVisitFilters() {
  visitsRequest?.abort();
  visitsRequest=null;
  const giorno=$('visit-day').value;
  const codiceStand=$('visit-stand').value;
  updateVisitControls();
  if(!giorno && !codiceStand) {
    visibleVisits=exhibitorVisits;
    drawExhibitorVisits();
    return;
  }
  const controller=new AbortController();
  visitsRequest=controller;
  $('visit-status').textContent='Caricamento delle visite…';
  $('visit-status').hidden=false;
  $('visit-highlights').replaceChildren(); $('visit-trend').replaceChildren();
  try {
    const rows=await readVisits($('edition').value,{giorno,codiceStand},controller.signal);
    if(visitsRequest===controller) {
      visibleVisits=rows;
      drawExhibitorVisits();
    }
  } catch(error) {
    if(visitsRequest===controller && error.name!=='AbortError') {
      visibleVisits=[];
      $('visit-status').textContent=error.message;
    }
  } finally {
    if(visitsRequest===controller) visitsRequest=null;
  }
}
function drawContacts(summaries,contacts,unusable,facets) {
  const reported=summaries.filter(row=>row.contatti!=null);
  const collected=reported.reduce((sum,row)=>sum+Number(row.contatti),0);
  $('contacts-summary').hidden=false;
  $('collected-count').textContent=reported.length ? number.format(collected) : 'Non rilevati';
  $('usable-count').textContent=reported.length || contacts.totalElements ? number.format(contacts.totalElements) : 'Non rilevati';
  unusableContacts=unusable;
  contactFacets=facets;
  drawContactDays();
  const stands=[...new Set(reported.map(row=>row.codiceStand))].sort();
  const select=$('contact-stand');
  select.replaceChildren(new Option('Tutti gli stand',''),...stands.map(stand=>new Option(stand,stand)));
  select.value='';
  select.disabled=stands.length<2;
  $('contact-filters').hidden=!reported.length && !contacts.totalElements;
  $('contacts-empty').hidden=!$('contact-filters').hidden;
  $('contact-finder').hidden=$('contact-filters').hidden;
  updateContactFacets();
  drawUnusableContacts();
  drawContactResults(contacts);
}
function drawContactDays() {
  const days=contactFacets.filter(row=>row.tipo==='giorno').map(row=>row.valore).sort();
  $('contact-days').hidden=!days.length;
  $('contact-day-options').replaceChildren(...days.map(day=>{
    const label=document.createElement('label');
    const checkbox=document.createElement('input'); checkbox.type='checkbox'; checkbox.checked=selectedContactDays.has(day);
    const date=document.createElement('span'); date.textContent=readableDay.format(new Date(day+'T12:00:00Z'));
    checkbox.addEventListener('change',()=>{
      if(checkbox.checked) selectedContactDays.add(day);
      else selectedContactDays.delete(day);
      return filterContacts();
    });
    label.append(checkbox,date);
    return label;
  }));
}
function updateContactFacets() {
  const stand=$('contact-stand').value;
  const type=$('contact-type').value;
  for(const [id,kind,allLabel] of [
    ['contact-age','fasciaEta','Tutte le fasce'],
    ['contact-interest','interesse','Tutti gli interessi']
  ]) {
    const select=$(id);
    const previous=select.value;
    const values=[...new Set(contactFacets
      .filter(row=>row.tipo===kind && (!stand || row.codiceStand===stand))
      .map(row=>row.valore))].sort((a,b)=>a.localeCompare(b,'it',{numeric:true}));
    select.replaceChildren(new Option(allLabel,''),...values.map(value=>new Option(value,value)));
    select.value=values.includes(previous) ? previous : '';
    select.disabled=type==='unusable' || values.length===0;
  }
  const hasDemographicFilter=Boolean($('contact-age').value || $('contact-interest').value);
  const selectedDays=selectedContactDays.size;
  const dayCount=$('contact-day-options').children.length;
  $('contact-days-label').textContent=!selectedDays || selectedDays===dayCount ? 'Tutte le giornate'
    : selectedDays===1 ? readableDay.format(new Date([...selectedContactDays][0]+'T12:00:00Z'))
      : `${number.format(selectedDays)} giornate selezionate`;
  $('contact-clear').disabled=!(type!=='all' || stand || hasDemographicFilter || selectedDays);
  $('contacts-filter-help').hidden=type!=='unusable' && !(type==='all' && hasDemographicFilter);
}
function drawUnusableContacts(counts=unusableContacts) {
  const type=$('contact-type').value;
  const stand=$('contact-stand').value;
  const rows=counts.filter(row=>!stand || row.codiceStand===stand);
  const reasons={
    minorenni:'Minorenni',
    eta_non_disponibile:'Età non disponibile',
    senza_consenso:'Senza consenso marketing',
    senza_email:'Senza email'
  };
  $('contacts-unusable').hidden=$('contact-filters').hidden || type==='usable' || (type==='all' && !rows.length);
  $('unusable-empty').textContent='Nessun contatto non utilizzabile per la selezione.';
  $('unusable-empty').hidden=rows.length>0;
  $('unusable-list').replaceChildren(...rows.map(row=>{
    const item=document.createElement('li');
    item.className='contact-aggregate';
    const reason=document.createElement('span'); reason.textContent=reasons[row.motivo] ?? 'Motivo non disponibile';
    const name=document.createElement('span'); name.className='contact-stand'; name.textContent=`Stand ${row.codiceStand}`;
    const count=document.createElement('strong');
    count.textContent=`${number.format(row.totale)} ${Number(row.totale)===1 ? 'contatto' : 'contatti'}`;
    item.append(reason,name,count);
    return item;
  }));
}
function drawContactResults(contacts) {
  $('contacts').replaceChildren(...contacts.content.map(row=>{
    const item=document.createElement('li');
    const button=document.createElement('button'); button.type='button'; button.className='contact-row';
    const email=document.createElement('span'); email.className='contact-email'; email.textContent=row.email;
    const stand=document.createElement('span'); stand.className='contact-stand'; stand.textContent=`Stand ${row.codiceStand}`;
    const action=document.createElement('span'); action.className='contact-action'; action.textContent='Apri dettaglio';
    button.append(email,stand,action);
    button.addEventListener('click',()=>openContact(row));
    item.append(button);
    return item;
  }));
  $('contacts-pagination').hidden=contacts.totalPages<=1;
  if(contacts.content.length) {
    const first=contacts.page*contactsPageSize+1;
    const last=first+contacts.content.length-1;
    $('contact-results').textContent=`Contatti ${number.format(first)}–${number.format(last)} di ${number.format(contacts.totalElements)}`;
  } else {
    $('contact-results').textContent='Nessun contatto utilizzabile per la selezione.';
  }
  $('contacts-page').textContent=`Pagina ${contacts.page+1} di ${contacts.totalPages}`;
  $('contacts-prev').dataset.page=contacts.page-1;
  $('contacts-next').dataset.page=contacts.page+1;
  $('contacts-prev').disabled=contacts.page<=0;
  $('contacts-next').disabled=contacts.page+1>=contacts.totalPages;
}
function readContacts(edition,page,filters,signal) {
  const params=new URLSearchParams({edizione:edition,page,size:contactsPageSize});
  for(const [key,value] of Object.entries(filters)) if(value) params.set(key,value);
  for(const day of selectedContactDays) params.append('giorni',day);
  return api('/espositore/me/contatti?'+params,{},signal);
}
async function filterContacts(page=0) {
  if(!session || $('contact-filters').hidden) return;
  contactRequest?.abort();
  contactRequest=null;
  updateContactFacets();
  const edition=$('edition').value;
  const type=$('contact-type').value;
  const showUsable=type!=='unusable';
  const fetchUnusable=type!=='usable' && selectedContactDays.size>0;
  $('contact-finder').hidden=!showUsable;
  drawUnusableContacts(fetchUnusable ? [] : unusableContacts);
  if(fetchUnusable) {
    $('contacts-unusable').hidden=false;
    $('unusable-empty').textContent='Caricamento contatti…';
  }
  if(!showUsable && !fetchUnusable) return;
  const controller=new AbortController();
  contactRequest=controller;
  if(showUsable) {
    $('contacts').replaceChildren();
    $('contacts-pagination').hidden=true;
    $('contact-results').textContent='Caricamento contatti…';
  }
  const filters={
    stand:$('contact-stand').value,
    fasciaEta:$('contact-age').value,
    interesse:$('contact-interest').value
  };
  const params=new URLSearchParams({edizione:edition});
  for(const day of selectedContactDays) params.append('giorni',day);
  const [usable,unusable]=await Promise.allSettled([
    showUsable ? readContacts(edition,page,filters,controller.signal) : null,
    fetchUnusable ? api('/espositore/me/contatti/non-utilizzabili?'+params,{},controller.signal) : null
  ]);
  if(contactRequest!==controller) return;
  contactRequest=null;
  if(showUsable) {
    if(usable.status==='fulfilled') drawContactResults(usable.value);
    else $('contact-results').textContent=usable.reason.message;
  }
  if(fetchUnusable) {
    if(unusable.status==='fulfilled') drawUnusableContacts(unusable.value);
    else $('unusable-empty').textContent=unusable.reason.message;
  }
}
function drawRenewal(rows) {
  $('renewal-empty').hidden=rows.length>0;
  $('renewal').replaceChildren(...rows.map(row=>{
    const article=document.createElement('article');
    article.className='renewal-card';
    const header=document.createElement('div'); header.className='renewal-card-heading';
    const stand=document.createElement('h3'); stand.textContent=`Stand ${row.codiceStand}`;
    const status=document.createElement('span'); status.className='badge';
    status.textContent=row.giaRinnovato ? 'Contratto o preventivo presente' : 'Da valutare';
    header.append(stand,status);
    const edition=document.createElement('p'); edition.className='muted'; edition.textContent=`Edizione ${row.edizioneRinnovo}`;
    const metrics=document.createElement('dl'); metrics.className='renewal-metrics';
    const price=row.prezzoAreaStimato==null ? 'Non disponibile' : euro.format(row.prezzoAreaStimato);
    const deadline=row.prelazioneFinoAl ? readableDay.format(new Date(row.prelazioneFinoAl+'T12:00:00Z')) : 'Da confermare';
    for(const [label,value] of [['Costo stimato dello spazio',price],['Scadenza proposta per la prelazione',deadline]]) {
      const field=document.createElement('div');
      const term=document.createElement('dt'); term.textContent=label;
      const description=document.createElement('dd'); description.textContent=value;
      field.append(term,description);
      metrics.append(field);
    }
    article.append(header,edition,metrics);
    return article;
  }));
}
function openContact(row) {
  const collected=new Date(row.raccoltoIl);
  const fields=[
    ['Email',row.email],
    ['Stand',row.codiceStand],
    ['Raccolto il',`${readableDay.format(collected)} alle ${romeTime.format(collected)}`],
    ['Interesse',row.interesse],
    ['Fascia d’età',row.fasciaEta],
    ['Provincia',row.provincia]
  ];
  $('contact-details').replaceChildren(...fields.map(([label,value])=>{
    const item=document.createElement('div');
    const term=document.createElement('dt'); term.textContent=label;
    const description=document.createElement('dd'); description.textContent=value || 'Non indicato';
    item.append(term,description);
    return item;
  }));
  $('contact-dialog').showModal();
}
function logout() {
  $('section-menu').open=false;
  for(const item of document.querySelectorAll('[data-staff-result-link]')) item.hidden=true;
  passagesRequest?.abort(); passagesRequest=null; passageDetail=null;
  $('passages-dialog').close();
  $('passages-rows').replaceChildren();
  trendData=null; $('trend-group').value='padiglione';
  $('edition').replaceChildren(); $('edition').value=''; $('edition').disabled=true;
  $('edition-help').textContent='';
  for(const id of ['visit-day','visit-stand']) { $(id).replaceChildren(); $(id).value=''; }
  $('visit-group').value='stand';
  hourlyData=null; $('hourly-metric').value='ingressi'; $('hourly-group').value='padiglione';
  stopDemo(); historicalDays=null; historicalDay=null; demoTime=null; clearPrivateData();
  $('staff-day').replaceChildren(new Option('Oggi',''));
  $('historical-controls').hidden=true;
  $('demo-time-hint').hidden=true;
  showTimeError();
  $('staff-day-help').textContent='';
  $('comparison').replaceChildren(); $('comparison-empty').hidden=true;
  session=null; clearTimeout(timer); pending?.abort();
  $('workspace').hidden=true; $('login-panel').hidden=false; $('logout').hidden=true;
  $('identity').textContent='Area riservata'; $('pavilions').replaceChildren(); $('summary').replaceChildren();
  message(''); $('username').focus();
}
async function refresh() {
  if(!session) return;
  clearTimeout(timer); pending?.abort();
  const controller=new AbortController(); pending=controller;
  const currentSession=session;
  $('refresh').disabled=true; message('');
  trendData=null;
  // Remove previous values so errors cannot leave old data looking current.
  $('pavilions').replaceChildren(); $('summary').replaceChildren(); $('trend').replaceChildren(); $('entries').replaceChildren(); $('empty').hidden=true;
  $('timestamp').textContent='Caricamento…';
  $('staff-timestamp').textContent='Caricamento…';
  $('staff-results').hidden=true;
  $('today-empty').hidden=true;
  clearPrivateData();
  $('comparison').replaceChildren(); $('comparison-empty').hidden=true;
  try {
    if(session.ruolo==='STAFF') {
      if(!historicalDays) {
        $('staff-day').disabled=true;
        const calendar=await api('/affluenza/calendario',{},controller.signal);
        if(session!==currentSession || pending!==controller) return;
        showCalendar(calendar);
      }
      const day=historicalDay;
      const instant=day
        ? `${day.giorno}T${demoTime}:00${day.offset}`
        : (await api('/affluenza/adesso',{},controller.signal)).istante;
      if(session!==currentSession || pending!==controller) return;
      const suffix=`?istante=${encodeURIComponent(instant)}`;
      const [rows,summary,trend,entries,gateTrend]=await Promise.all([
        ...['padiglioni','giornata','andamento','ingressi-varchi'].map(endpoint=>api(`/affluenza/${endpoint}${suffix}`,{},controller.signal)),
        api(`/affluenza/ingressi-varchi${suffix}&cinqueMinuti=true`,{},controller.signal)
      ]);
      if(session!==currentSession || pending!==controller) return;
      const shown=new Date(instant);
      $('staff-timestamp').textContent=`${day ? 'Storico' : 'Oggi'} · ${readableDay.format(shown)} · ore ${romeTime.format(shown)}${demoRunning ? ' · Riproduzione in corso' : ''}`;
      if(!day && Number(summary.ingressi)===0) {
        for(const item of document.querySelectorAll('[data-staff-result-link]')) item.hidden=true;
        $('today-empty').hidden=false;
        return;
      }
      $('staff-results').hidden=false;
      $('pavilions').replaceChildren(...rows.map(r=>card(r.nomePadiglione,r.presenti,r.padiglione)));
      $('summary-period').textContent=`${readableDay.format(shown)} · Dati fino alle ${romeTime.format(shown)} (ora italiana)`;
      $('summary').replaceChildren(
        card('Visitatori entrati',summary.visitatori,null,
          'Persone associate ai biglietti letti ai varchi. Ogni biglietto conta una volta nella giornata, anche se viene letto più volte. Un biglietto famiglia può valere più persone.'),
        card('Passaggi ai varchi',summary.ingressi,null,
          'Letture valide dei biglietti ai varchi di tutti i padiglioni. Lo stesso biglietto può contare più volte, per esempio quando passa da un padiglione all’altro.'),
        card('Picco di presenze stimate',summary.piccoPresenti,null,
          'Massimo numero stimato di persone presenti nello stesso momento nei tre padiglioni insieme. La stima viene calcolata ogni 5 minuti.'
          +(summary.piccoIstante ? ` Picco alle ${romeTime.format(new Date(summary.piccoIstante))}.` : ''))
      );
      trendData={pavilions:trend,gates:gateTrend,instant:shown.getTime()};
      drawTrend();
      hourlyData={entries,pavilions:rows,instant:shown.getTime()};
      drawHourly();
      for(const item of document.querySelectorAll('[data-staff-result-link]')) item.hidden=false;
    } else {
      const select=$('edition');
      const previousEdition=select.value;
      const previousDay=$('visit-day').value;
      const previousStand=$('visit-stand').value;
      const comparison=await api('/espositore/me/confronto',{},controller.signal);
      if(session!==currentSession || pending!==controller) return;
      const editions=[...new Set(comparison.map(row=>String(row.edizione)))].sort((a,b)=>Number(b)-Number(a));
      const edition=editions.includes(previousEdition) ? previousEdition : editions[0];
      select.replaceChildren(...editions.map(year=>new Option(year,year)));
      select.disabled=!edition;
      $('edition-help').textContent=edition ? '' : 'Questo account non ha edizioni con contratti firmati.';
      $('edition-help').hidden=Boolean(edition);
      if(!edition) {
        drawComparison(comparison);
        $('timestamp').textContent='';
        $('contacts-empty').hidden=false;
        $('renewal-empty').hidden=false;
        return;
      }
      select.value=edition;
      const [rows,contacts,renewal,summaries,unusable,facets]=await Promise.all([
        readVisits(edition,{},controller.signal).then(data=>({data}),error=>({error})),
        readContacts(edition,0,{},controller.signal),
        api('/espositore/me/rinnovo',{},controller.signal),
        api(`/espositore/me/riepiloghi?edizione=${edition}`,{},controller.signal),
        api(`/espositore/me/contatti/non-utilizzabili?edizione=${edition}`,{},controller.signal),
        api(`/espositore/me/contatti/filtri?edizione=${edition}`,{},controller.signal)
      ]);
      if(session!==currentSession || pending!==controller) return;
      drawComparison(comparison,edition);
      drawExhibitorOverview(summaries);
      drawContacts(summaries,contacts,unusable,facets);
      drawRenewal(renewal);
      exhibitorVisits=rows.data ?? [];
      const days=[...new Set(exhibitorVisits.map(row=>row.giorno))].sort();
      const stands=[...new Set(exhibitorVisits.map(row=>row.codiceStand))].sort();
      const daySelect=$('visit-day');
      const standSelect=$('visit-stand');
      daySelect.replaceChildren(new Option('Tutte le giornate',''),...days.map(day=>new Option(readableDay.format(new Date(day+'T12:00:00Z')),day)));
      standSelect.replaceChildren(new Option('Tutti gli stand',''),...stands.map(stand=>new Option(stand,stand)));
      $('exhibitor-visits').hidden=!days.length;
      if(days.length) {
        daySelect.value=edition===previousEdition && (!previousDay || days.includes(previousDay)) ? previousDay : days[0];
        standSelect.value=edition===previousEdition && stands.includes(previousStand) ? previousStand : '';
        updateVisitControls();
        visibleVisits=exhibitorVisits.filter(row=>(!daySelect.value || row.giorno===daySelect.value)
          && (!standSelect.value || row.codiceStand===standSelect.value));
        drawExhibitorVisits();
      }
      $('empty').hidden=exhibitorVisits.length>0;
      $('empty').textContent=rows.error ? 'Visite non disponibili. Riprova con Aggiorna dati.'
        : edition==='2024' ? 'Nel 2024 le visite agli stand non erano rilevate.' : 'Nessuna visita disponibile per questa edizione.';
      $('timestamp').textContent='';
    }
  } catch(error) {
    if(error.name!=='AbortError' && pending===controller) {
      for(const item of document.querySelectorAll('[data-staff-result-link]')) item.hidden=true;
      stopDemo(); controller.abort(); clearPrivateData();
      ['pavilions','summary','trend','entries'].forEach(id=>$(id).replaceChildren());
      message(error.message);
      $(currentSession.ruolo==='STAFF' ? 'staff-timestamp' : 'timestamp').textContent='Dati non disponibili. Riprova con “Aggiorna dati”.';
    }
  } finally {
    if(pending===controller) {
      pending=null; $('refresh').disabled=false;
      if(session?.ruolo==='STAFF' && (demoRunning || !historicalDay)) timer=setTimeout(()=>{
        if(demoRunning) {
          shiftDemoTime(15);
          if(demoTime===historicalDay.chiusura) stopDemo();
        }
        refresh();
      },demoRunning?5000:30000);
    }
  }
}
$('login-form').addEventListener('submit',async event=>{
  event.preventDefault(); $('login-button').disabled=true; message('');
  try {
    const result=await api('/auth/login',{method:'POST',body:JSON.stringify({username:$('username').value,password:$('password').value})});
    $('password').value='';
    if(!['STAFF','ESPOSITORE'].includes(result.ruolo)) throw new Error('Questa area è dedicata a staff ed espositori.');
    session=result; $('login-panel').hidden=true; $('workspace').hidden=false; $('logout').hidden=false;
    const staff=session.ruolo==='STAFF';
    $('staff').hidden=!staff; $('exhibitor').hidden=staff; $('timestamp').hidden=staff;
    $('staff-section-links').hidden=!staff; $('exhibitor-section-links').hidden=staff;
    $('area-label').textContent=staff?'OPERAZIONI FIERA':'AREA ESPOSITORE';
    $('page-title').textContent=staff?'Affluenza del festival':'Risultati dei tuoi stand';
    $('identity').textContent=staff?'Staff ARCADE':`Espositore ${session.idEspositore}`;
    await refresh();
  } catch(error) { message(error.message); }
  finally { $('login-button').disabled=false; }
});
$('logout').addEventListener('click',logout);
const sectionMenu=$('section-menu');
const sectionNav=$('section-nav');
const sectionNavObserver=new IntersectionObserver(([entry])=>{
  const docked=entry.boundingClientRect.bottom<12;
  if(docked && !sectionNav.classList.contains('section-nav-docked')) {
    sectionNav.style.setProperty('--section-nav-height',`${sectionNav.offsetHeight}px`);
  }
  sectionNav.classList.toggle('section-nav-docked',docked);
},{rootMargin:'-12px 0px 0px'});
sectionNavObserver.observe($('section-nav-start'));
sectionMenu.addEventListener('click',event=>{
  const link=event.target.closest('a');
  if(!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const target=$(link.hash.slice(1));
  if(target.closest('[hidden]')) {
    event.preventDefault();
    return;
  }
  sectionMenu.open=false;
  target.tabIndex=-1;
  target.focus({preventScroll:true});
});
sectionMenu.addEventListener('keydown',event=>{
  if(event.key!=='Escape' || !sectionMenu.open) return;
  event.preventDefault();
  sectionMenu.open=false;
  sectionMenu.querySelector('summary').focus();
});
document.addEventListener('click',event=>{
  if(sectionMenu.open && !sectionMenu.contains(event.target)) sectionMenu.open=false;
});
$('refresh').addEventListener('click',refresh);
$('hourly-metric').addEventListener('change',drawHourly);
$('hourly-group').addEventListener('change',drawHourly);
$('trend-group').addEventListener('change',drawTrend);
$('passages-prev').addEventListener('click',()=>loadPassages(passageDetail.page-1));
$('passages-next').addEventListener('click',()=>loadPassages(passageDetail.page+1));
$('passages-dialog').addEventListener('close',()=>{
  passagesRequest?.abort(); passagesRequest=null; passageDetail=null;
  $('passages-rows').replaceChildren();
  if(session && (demoRunning || !historicalDay)) timer=setTimeout(refresh,demoRunning?5000:30000);
});
$('edition').addEventListener('change',refresh);
for(const id of ['visit-day','visit-stand']) $(id).addEventListener('change',applyVisitFilters);
$('visit-clear').addEventListener('click',()=>{
  $('visit-day').value=''; $('visit-stand').value='';
  applyVisitFilters();
});
$('visit-group').addEventListener('change',()=>{if(!visitsRequest) drawExhibitorVisits();});
$('contact-dialog').addEventListener('close',()=>$('contact-details').replaceChildren());
for(const id of ['contact-type','contact-stand','contact-age','contact-interest']) {
  $(id).addEventListener('change',()=>filterContacts());
}
$('contact-clear').addEventListener('click',()=>{
  $('contact-type').value='all';
  for(const id of ['contact-stand','contact-age','contact-interest']) $(id).value='';
  selectedContactDays.clear();
  $('contact-days').open=false;
  drawContactDays();
  return filterContacts();
});
for(const id of ['contacts-prev','contacts-next']) {
  $(id).addEventListener('click',()=>{
    $('contact-type').focus({preventScroll:true});
    filterContacts(Number($(id).dataset.page));
  });
}
$('demo-apply').addEventListener('click',()=>applyDemoTime());
for(const [id,offset] of [['demo-earlier',-15],['demo-later',15]]) {
  $(id).addEventListener('click',()=>{
    stopDemo();
    shiftDemoTime(offset);
    showTimeError();
    refresh();
  });
}
$('demo-time').addEventListener('input',()=>{
  if(demoRunning) {
    stopDemo();
    clearTimeout(timer);
  }
  showTimeError();
});
$('demo-time').addEventListener('change',()=>applyDemoTime(true));
$('demo-time').addEventListener('keydown',event=>{
  if(event.key==='Enter') {
    event.preventDefault();
    applyDemoTime();
  }
});
$('demo-play').addEventListener('click',()=>{
  if(demoRunning) {stopDemo();refresh();return;}
  try {
    demoTime=selectedDemoTime();
    if(demoTime===historicalDay.chiusura) demoTime=historicalDay.apertura;
    showDemoTime();
    showTimeError();
    demoRunning=true;
    $('demo-play').textContent='Metti in pausa';
    refresh();
  } catch(error) {showTimeError(error.message);}
});
$('staff-day').addEventListener('change',()=>{
  selectStaffDay(historicalDays.get($('staff-day').value));
  refresh();
});
