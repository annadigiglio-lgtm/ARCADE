'use strict';
const $ = id => document.getElementById(id);
const number = new Intl.NumberFormat('it-IT');
const euro = new Intl.NumberFormat('it-IT', {style:'currency',currency:'EUR'});
const COLSPAN={comparison:8,'stand-summaries':6,visits:4,contacts:4,renewal:5};
const COLUMNS={
  comparison:['Edizione','Stand','Padiglione','Superficie','Imponibile','Visite','Contatti','Ingressi'],
  'stand-summaries':['Stand','Imponibile','Visite','Contatti totali','Contatti utilizzabili','Costo per contatto'],
  visits:['Stand','Giorno','Ora','Visite'],
  contacts:['Stand','Raccolto il','Email','Interesse'],
  renewal:['Edizione','Stand','Area stimata','Prelazione','Stato'],
  entries:['Ora','Padiglione','Ingressi','Persone']
};
const TABLE_OF={
  comparison:'comparison-table',
  'stand-summaries':'stand-summaries-table',
  visits:'visits-table',
  contacts:'contacts-table',
  renewal:'renewal-table'
};
function setTableVisible(bodyId, visible) {
  const tableId=TABLE_OF[bodyId];
  if(!tableId) return;
  const table=$(tableId);
  table.hidden=!visible;
  // Hide the empty scroll container too, so no stray border remains.
  if(table.parentElement) table.parentElement.hidden=!visible;
}

let session = null;
let timer = null;
let pending = null;
let contactsPage = 0;
let demoTime = null;
let demoRunning = false;
let visitFilter = {giorno:'',codiceStand:''};
let visitOptions = {edition:null,days:[],stands:[]};
let shownEdition = null;

function message(text='') { $('message').textContent=text; }
const date = value => new Date(value).toLocaleString('it-IT', {timeZone:'Europe/Rome'});
const dayLabel = value => value ? new Date(`${value}T12:00:00+01:00`).toLocaleDateString('it-IT',{timeZone:'Europe/Rome'}) : '—';

function option(value, label) {
  const el=document.createElement('option');
  el.value=value; el.textContent=label;
  return el;
}
function tableRows(id, rows) {
  setTableVisible(id,true);
  const labels=COLUMNS[id]||[];
  $(id).replaceChildren(...rows.map(values=>{
    const tr=document.createElement('tr');
    values.forEach((value,index)=>{
      const td=document.createElement('td');
      if(labels[index]) td.setAttribute('data-label',labels[index]);
      td.textContent=value??'—';
      tr.append(td);
    });
    return tr;
  }));
}
function tableState(id, text, kind='loading') {
  setTableVisible(id,true);
  const tr=document.createElement('tr');
  tr.className='state-row '+kind;
  const td=document.createElement('td');
  td.colSpan=COLSPAN[id]||6;
  td.textContent=text;
  tr.append(td);
  $(id).replaceChildren(tr);
}
function clearPrivateData() {
  ['comparison','visits','contacts','renewal','stand-summaries'].forEach(id=>$(id).replaceChildren());
  ['comparison-empty','contacts-empty','renewal-empty','summaries-empty','empty'].forEach(id=>{
    const el=$(id); el.hidden=true; el.textContent='';
  });
  $('contacts-page').textContent=''; $('contacts-count').textContent='';
  $('visits-summary').textContent='';
  $('contacts-prev').disabled=true; $('contacts-next').disabled=true;
  $('hero-kpis').replaceChildren();
  $('hero-title').textContent='Edizione';
  $('hero-subtitle').textContent='';
}
function card(label,value,code) {
  const el=document.createElement('article'); el.className='card';
  if(code) { const tag=document.createElement('span'); tag.className='code'; tag.textContent=code; el.append(tag); }
  const title=document.createElement('h3'); title.textContent=label;
  const amount=document.createElement('strong'); amount.textContent=value==null ? '—' : number.format(value);
  el.append(title,amount); return el;
}
function kpi(label,value,isEuro=false) {
  const el=document.createElement('article'); el.className='kpi';
  const title=document.createElement('h3'); title.textContent=label;
  const amount=document.createElement('strong');
  amount.textContent=value==null ? '—' : isEuro ? euro.format(value) : number.format(value);
  el.append(title,amount); return el;
}
function kpiSkeleton() {
  const el=document.createElement('article'); el.className='kpi skeleton';
  const title=document.createElement('h3'); title.textContent=' ';
  const amount=document.createElement('strong'); amount.textContent='…';
  el.append(title,amount); return el;
}
function showLoading(edition) {
  $('hero-title').textContent=`Edizione ${edition}`;
  $('hero-subtitle').textContent='Caricamento dei tuoi dati…';
  $('hero-kpis').replaceChildren(kpiSkeleton(),kpiSkeleton(),kpiSkeleton(),kpiSkeleton());
  ['comparison','stand-summaries','visits','contacts','renewal'].forEach(id=>tableState(id,'Caricamento…'));
  $('contacts-count').textContent='Caricamento…';
  $('contacts-page').textContent='';
}
function sumColumn(rows,key) {
  const values=rows.map(r=>r[key]).filter(value=>value!=null);
  return values.length ? values.reduce((total,value)=>total+Number(value),0) : null;
}

function drawComparison(rows) {
  $('comparison-empty').hidden=rows.length>0;
  if(!rows.length) {
    $('comparison-empty').textContent='Nessun contratto firmato disponibile per il confronto.';
    $('comparison').replaceChildren();
    setTableVisible('comparison',false);
    return;
  }
  setTableVisible('comparison',true);
  $('comparison').replaceChildren(...rows.map(row=>{
    const tr=document.createElement('tr');
    [row.edizione,row.codiceStand,row.padiglione,
      row.mq==null?'—':number.format(row.mq),
      row.imponibile==null?'—':euro.format(row.imponibile),
      ...[row.visite,row.contatti,row.ingressiPadiglione].map(value=>value==null?'—':number.format(value))
    ].forEach((value,index)=>{const td=document.createElement('td');td.setAttribute('data-label',COLUMNS.comparison[index]);td.textContent=value;tr.append(td);});
    return tr;
  }));
}
function drawHero(summaries, edition) {
  shownEdition=edition;
  const stands=[...new Set(summaries.map(row=>row.codiceStand))];
  const pavilions=[...new Set(summaries.map(row=>row.padiglione).filter(Boolean))];
  $('hero-title').textContent=`Edizione ${edition}`;
  $('hero-subtitle').textContent=summaries.length
    ? `${stands.length===1?'Stand':'Stand'} ${stands.join(', ')}${pavilions.length?` · ${pavilions.length===1?'Padiglione':'Padiglioni'} ${pavilions.join(', ')}`:''}`
    : 'Nessun contratto firmato per questa edizione.';
  $('hero-kpis').replaceChildren(
    kpi('Visite',sumColumn(summaries,'visite')),
    kpi('Contatti',sumColumn(summaries,'contatti')),
    kpi('Contatti utilizzabili',sumColumn(summaries,'contattiConConsenso')),
    kpi('Imponibile',sumColumn(summaries,'imponibile'),true)
  );
}
function drawSummaries(rows) {
  if(!rows.length) {
    $('stand-summaries').replaceChildren();
    setTableVisible('stand-summaries',false);
    $('summaries-empty').hidden=false;
    $('summaries-empty').textContent='Nessun contratto firmato disponibile per questa edizione.';
    return;
  }
  tableRows('stand-summaries',rows.map(r=>[r.codiceStand,
    r.imponibile==null?'—':euro.format(r.imponibile),
    ...[r.visite,r.contatti,r.contattiConConsenso].map(value=>value==null?'—':number.format(value)),
    r.costoPerContatto==null?'—':euro.format(r.costoPerContatto)]));
  $('summaries-empty').hidden=true;
}
function drawVisits(rows, edition) {
  $('visits').replaceChildren(...rows.map(row=>{
    const tr=document.createElement('tr');
    [row.codiceStand,dayLabel(String(row.giorno)),
      new Date(row.ora).toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Rome'}),
      number.format(row.scansioni)].forEach((value,index)=>{const td=document.createElement('td');td.setAttribute('data-label',COLUMNS.visits[index]);td.textContent=value;tr.append(td);});
    return tr;
  }));
  $('empty').hidden=rows.length>0;
  setTableVisible('visits',rows.length>0);
  if(rows.length) {
    $('empty').textContent='';
    const total=rows.reduce((sum,row)=>sum+Number(row.scansioni),0);
    const days=[...new Set(rows.map(row=>String(row.giorno)))].sort();
    const period=days.length===1 ? dayLabel(days[0]) : `${dayLabel(days[0])} – ${dayLabel(days[days.length-1])}`;
    const filtered=visitFilter.giorno||visitFilter.codiceStand;
    $('visits-summary').textContent=`${number.format(total)} visite in ${rows.length} ore · ${period}${filtered?' · filtri attivi':''}`;
  } else {
    $('visits-summary').textContent='';
    $('empty').textContent=edition==='2024'
      ? 'Nel 2024 le visite agli stand non erano rilevate.'
      : (visitFilter.giorno||visitFilter.codiceStand)
        ? 'Nessuna visita per il giorno o lo stand selezionati. Prova ad azzerare i filtri.'
        : 'Nessuna visita disponibile per questa edizione.';
  }
}
function drawContacts(page) {
  if(!page.content.length) {
    $('contacts').replaceChildren();
    setTableVisible('contacts',false);
    $('contacts-empty').hidden=false;
    $('contacts-empty').textContent='Nessun contatto utilizzabile per questa edizione.';
  } else {
    tableRows('contacts',page.content.map(r=>[r.codiceStand,date(r.raccoltoIl),r.email,r.interesse]));
    $('contacts-empty').hidden=true;
  }
  $('contacts-count').textContent=page.totalElements ? `${number.format(page.totalElements)} contatti` : 'Nessun contatto';
  $('contacts-page').textContent=page.totalPages ? `Pagina ${page.page+1} di ${page.totalPages} · ${page.totalElements} contatti` : '0 contatti';
  $('contacts-prev').disabled=page.page<=0;
  $('contacts-next').disabled=page.page+1>=page.totalPages;
}
function drawRenewal(rows) {
  if(!rows.length) {
    $('renewal').replaceChildren();
    setTableVisible('renewal',false);
    $('renewal-empty').hidden=false;
    $('renewal-empty').textContent='Nessuna stima disponibile: potrebbe mancare il listino dell\'edizione successiva.';
    return;
  }
  tableRows('renewal',rows.map(r=>[r.edizioneRinnovo,r.codiceStand,
    r.prezzoAreaStimato==null?'Non disponibile':euro.format(r.prezzoAreaStimato),
    r.prelazioneFinoAl ? dayLabel(r.prelazioneFinoAl) : 'Da confermare',
    r.giaRinnovato?'Contratto o preventivo già presente':'Da valutare']));
  $('renewal-empty').hidden=true;
}
function drawTrend(rows) {
  const container=$('trend'); container.replaceChildren();
  if(!rows.length) { container.textContent='Nessun dato di andamento disponibile.'; return; }
  const ns='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 800 300'); svg.setAttribute('role','img');
  svg.setAttribute('aria-label','Andamento delle presenze stimate per padiglione');
  const pad={left:66,right:24,top:18,bottom:46};
  const plotWidth=800-pad.left-pad.right;
  const plotHeight=300-pad.top-pad.bottom;
  const baseline=pad.top+plotHeight;
  const start=Math.min(...rows.map(r=>Date.parse(r.istante)));
  const end=Math.max(...rows.map(r=>Date.parse(r.istante)));
  const max=Math.max(1,...rows.map(r=>r.presenti));
  const x=value=>pad.left+(Date.parse(value)-start)/Math.max(1,end-start)*plotWidth;
  const y=value=>pad.top+plotHeight-value/max*plotHeight;
  const make=(name,attrs,text,parent=svg)=>{
    const el=document.createElementNS(ns,name);
    for(const [key,value] of Object.entries(attrs)) el.setAttribute(key,value);
    if(text!=null) el.textContent=text;
    parent.append(el); return el;
  };
  const time=value=>new Date(value).toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Rome'});
  const inkMuted='#8ea0c8';
  const defs=make('defs',{});
  const colors=['#5b9dff','#a07bff','#67e8f9'];
  for(const fraction of [0,.5,1]) {
    make('line',{x1:pad.left,x2:800-pad.right,y1:y(max*fraction),y2:y(max*fraction),stroke:'#1e2a4a','stroke-dasharray':fraction===0?'':'4 6'});
    make('text',{x:pad.left-12,y:y(max*fraction)+4,'text-anchor':'end',fill:inkMuted,'font-size':11,'font-family':'system-ui, sans-serif'},number.format(Math.round(max*fraction)));
  }
  for(const fraction of [0,.5,1]) {
    const px=pad.left+fraction*plotWidth;
    make('line',{x1:px,x2:px,y1:pad.top,y2:baseline,stroke:'rgba(120,160,255,.08)'});
    make('text',{x:px,y:300-14,fill:inkMuted,'font-size':11,'font-family':'system-ui, sans-serif','text-anchor':fraction===0?'start':fraction===1?'end':'middle'},time(new Date(start+(end-start)*fraction).toISOString()));
  }
  const legend=document.createElement('div');legend.className='chart-legend';
  [...new Set(rows.map(r=>r.padiglione))].sort().forEach((pavilion,index)=>{
    const points=rows.filter(r=>r.padiglione===pavilion).sort((a,b)=>Date.parse(a.istante)-Date.parse(b.istante));
    const color=colors[index%colors.length];
    const gradientId=`trend-fill-${index}`;
    const gradient=make('linearGradient',{id:gradientId,x1:'0',y1:'0',x2:'0',y2:'1'},null,defs);
    make('stop',{offset:'0%','stop-color':color,'stop-opacity':'.26'},null,gradient);
    make('stop',{offset:'100%','stop-color':color,'stop-opacity':'0'},null,gradient);
    if(points.length) {
      const coords=points.map(row=>[x(row.istante),y(row.presenti)]);
      if(points.length>1) {
        const area=`M ${coords[0][0]},${coords[0][1]} `+coords.slice(1).map(([cx,cy])=>`L ${cx},${cy}`).join(' ')+` L ${coords[coords.length-1][0]},${baseline} L ${coords[0][0]},${baseline} Z`;
        make('path',{d:area,fill:`url(#${gradientId})`,stroke:'none'});
        make('polyline',{points:coords.map(([cx,cy])=>`${cx},${cy}`).join(' '),fill:'none',stroke:color,'stroke-width':2.5,'stroke-linejoin':'round','stroke-linecap':'round'});
      }
      const last=points[points.length-1];
      make('circle',{cx:x(last.istante),cy:y(last.presenti),r:3.5,fill:color,stroke:'#05060d','stroke-width':2});
    }
    const label=document.createElement('span');label.style.color=color;label.textContent=pavilion;legend.append(label);
  });
  container.append(legend,svg);
  const details=document.createElement('details'); const summary=document.createElement('summary');summary.textContent='Leggi i dati del grafico';details.append(summary);
  const table=document.createElement('table');const head=document.createElement('thead');const tr=document.createElement('tr');
  for(const title of ['Ora','Padiglione','Presenze']) { const th=document.createElement('th');th.scope='col';th.textContent=title;tr.append(th); }head.append(tr);table.append(head);
  const body=document.createElement('tbody');
  rows.forEach(row=>{const tr=document.createElement('tr');[time(row.istante),row.padiglione,number.format(row.presenti)].forEach((value,index)=>{const td=document.createElement('td');td.setAttribute('data-label',['Ora','Padiglione','Presenze'][index]);td.textContent=value;tr.append(td);});body.append(tr);});
  table.append(body);details.append(table);container.append(details);
}

function stopDemo() { demoRunning=false; $('demo-play').textContent='Avvia simulazione'; updateDemoBanner(); }
function updateDemoBanner() {
  $('demo-banner').hidden=!demoTime;
  if(demoTime) $('demo-banner-text').textContent=`20/12/2025 · ore ${demoTime}${demoRunning?' · in riproduzione':''}`;
}
function selectedDemoTime() {
  const value=$('demo-time').value;
  if(!/^\d{2}:\d{2}$/.test(value) || value<'09:00' || value>'19:00') throw new Error('Scegli un orario fra le 09:00 e le 19:00.');
  return value;
}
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

function resetVisitFilters() {
  visitFilter={giorno:'',codiceStand:''};
  visitOptions={edition:null,days:[],stands:[]};
  $('visit-day').replaceChildren(option('','Tutti i giorni'));
  $('visit-stand').replaceChildren(option('','Tutti gli stand'));
  $('visit-day').value=''; $('visit-stand').value='';
  $('visit-clear').disabled=true;
}
function populateVisitFilters(rows) {
  const edition=$('edition').value;
  const days=[...new Set(rows.map(row=>String(row.giorno)))].sort();
  const stands=[...new Set(rows.map(row=>row.codiceStand))].sort();
  visitOptions={edition,days,stands};
  if(!days.includes(visitFilter.giorno)) visitFilter.giorno='';
  if(!stands.includes(visitFilter.codiceStand)) visitFilter.codiceStand='';
  $('visit-day').replaceChildren(option('','Tutti i giorni'),...days.map(day=>option(day,dayLabel(day))));
  $('visit-stand').replaceChildren(option('','Tutti gli stand'),...stands.map(stand=>option(stand,stand)));
  $('visit-day').value=visitFilter.giorno;
  $('visit-stand').value=visitFilter.codiceStand;
  $('visit-clear').disabled=!(visitFilter.giorno||visitFilter.codiceStand);
}
function visitsPath(edition) {
  let path=`/espositore/me/visite?edizione=${encodeURIComponent(edition)}`;
  if(visitFilter.giorno) path+=`&giorno=${encodeURIComponent(visitFilter.giorno)}`;
  if(visitFilter.codiceStand) path+=`&codiceStand=${encodeURIComponent(visitFilter.codiceStand)}`;
  return path;
}
function friendly(error) { return error?.message || 'Dati non disponibili'; }

function logout() {
  stopDemo(); demoTime=null; contactsPage=0; resetVisitFilters(); clearPrivateData();
  shownEdition=null;
  session=null; clearTimeout(timer); pending?.abort();
  $('workspace').hidden=true; $('login-panel').hidden=false; $('logout').hidden=true;
  $('identity').textContent='Area riservata'; $('identity').title=''; $('pavilions').replaceChildren(); $('summary').replaceChildren(); $('visits').replaceChildren();
  $('demo-banner').hidden=true;
  message(''); $('username').focus();
}

async function refresh() {
  if(!session) return;
  clearTimeout(timer); pending?.abort();
  const controller=new AbortController(); pending=controller;
  const currentSession=session;
  $('refresh').disabled=true; message('');
  // Remove previous values so an error cannot leave old data looking current.
  ['pavilions','summary','visits','trend','entries'].forEach(id=>$(id).replaceChildren());
  $('empty').hidden=true;
  $('timestamp').textContent='Caricamento…';
  clearPrivateData();
  try {
    if(session.ruolo==='STAFF') {
      const suffix=demoTime ? `?istante=${encodeURIComponent(`2025-12-20T${demoTime}:00+01:00`)}` : '';
      const [rows,summary,trend,entries]=await Promise.all(['padiglioni','giornata','andamento','ingressi'].map(endpoint=>api(`/affluenza/${endpoint}${suffix}`,{},controller.signal)));
      if(session!==currentSession || pending!==controller) return;
      $('pavilions').replaceChildren(...rows.map(r=>card(r.nomePadiglione,r.presenti,r.padiglione)));
      $('summary').replaceChildren(card('Visitatori della giornata',summary.visitatori),card('Ingressi ai varchi',summary.ingressi),card('Picco di presenze',summary.piccoPresenti));
      drawTrend(trend);
      $('entries').replaceChildren(...entries.map(row=>{
        const tr=document.createElement('tr');
        [new Date(row.ora).toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Rome'}),row.padiglione,number.format(row.ingressi),number.format(row.persone)].forEach((value,index)=>{const td=document.createElement('td');td.setAttribute('data-label',COLUMNS.entries[index]);td.textContent=value;tr.append(td);});return tr;
      }));
      $('timestamp').textContent=rows.length ? `Dati riferiti al ${date(rows[0].istante)} · ${demoRunning?'Simulazione: +15 minuti ogni 5 secondi, oltre al tempo di caricamento':'Aggiornamento ogni 30 secondi'}` : 'Nessun padiglione disponibile';
      $('demo-status').textContent=demoTime ? `Simulazione storica · 20/12/2025 ore ${demoTime}${demoRunning?' · in riproduzione':''}` : 'Ora configurata dal servizio.';
      updateDemoBanner();
    } else {
      const edition=$('edition').value;
      if(visitOptions.edition && visitOptions.edition!==edition) resetVisitFilters();
      if(shownEdition!==edition) showLoading(edition);
      const needsOptions=visitOptions.edition!==edition;
      const tasks=[
        api(visitsPath(edition),{},controller.signal),
        api('/espositore/me/confronto',{},controller.signal),
        api(`/espositore/me/contatti?edizione=${edition}&page=${contactsPage}&size=20`,{},controller.signal),
        api('/espositore/me/rinnovo',{},controller.signal),
        api(`/espositore/me/riepiloghi?edizione=${edition}`,{},controller.signal),
        needsOptions ? api(`/espositore/me/visite?edizione=${edition}`,{},controller.signal) : Promise.resolve(null)
      ];
      const [visits,comparison,contacts,renewal,summaries,options]=await Promise.allSettled(tasks);
      if(session!==currentSession || pending!==controller) return;
      const failures=[];
      const fail=(reason)=>{ if(reason?.name!=='AbortError') failures.push(friendly(reason)); };

      if(summaries.status==='fulfilled') drawHero(summaries.value,edition);
      else if(summaries.reason?.name!=='AbortError') {
        $('hero-title').textContent=`Edizione ${edition}`;
        $('hero-subtitle').textContent='Riepilogo non disponibile.';
        $('hero-kpis').replaceChildren(kpi('Dati non disponibili',null));
        fail(summaries.reason);
      }

      if(comparison.status==='fulfilled') drawComparison(comparison.value);
      else if(comparison.reason?.name!=='AbortError') { tableState('comparison',friendly(comparison.reason),'error'); $('comparison-empty').hidden=true; fail(comparison.reason); }

      if(summaries.status==='fulfilled') drawSummaries(summaries.value);
      else if(summaries.reason?.name!=='AbortError') { tableState('stand-summaries',friendly(summaries.reason),'error'); $('summaries-empty').hidden=true; }

      if(visits.status==='fulfilled') drawVisits(visits.value,edition);
      else if(visits.reason?.name!=='AbortError') { tableState('visits',friendly(visits.reason),'error'); $('visits-summary').textContent=''; $('empty').hidden=true; fail(visits.reason); }

      if(contacts.status==='fulfilled') drawContacts(contacts.value);
      else if(contacts.reason?.name!=='AbortError') { tableState('contacts',friendly(contacts.reason),'error'); $('contacts-page').textContent=''; $('contacts-count').textContent='Non disponibili'; $('contacts-prev').disabled=true; $('contacts-next').disabled=true; $('contacts-empty').hidden=true; fail(contacts.reason); }

      if(renewal.status==='fulfilled') drawRenewal(renewal.value);
      else if(renewal.reason?.name!=='AbortError') { tableState('renewal',friendly(renewal.reason),'error'); $('renewal-empty').hidden=true; fail(renewal.reason); }

      if(options.status==='fulfilled' && options.value) populateVisitFilters(options.value);
      else if(options.status==='rejected' && options.reason?.name!=='AbortError') fail(options.reason);

      if(failures.length) message(failures.length===1 ? failures[0] : `Alcuni dati non sono disponibili: ${failures[0]}`);
      $('timestamp').textContent=`Edizione ${edition} · Ultimo aggiornamento ${new Date().toLocaleTimeString('it-IT')}${(visitFilter.giorno||visitFilter.codiceStand)?' · filtri attivi':''}`;
    }
  } catch(error) {
    if(error.name!=='AbortError' && pending===controller) {
      stopDemo(); controller.abort(); clearPrivateData();
      ['pavilions','summary','trend','entries'].forEach(id=>$(id).replaceChildren());
      message(error.message); $('timestamp').textContent='Dati non disponibili: riprova con Aggiorna dati.';
    }
  } finally {
    if(pending===controller) {
      pending=null; $('refresh').disabled=false;
      if(session?.ruolo==='STAFF') timer=setTimeout(()=>{
        if(demoRunning && demoTime) {
          const [h,m]=demoTime.split(':').map(Number); const next=Math.min(h*60+m+15,19*60);
          demoTime=`${String(Math.floor(next/60)).padStart(2,'0')}:${String(next%60).padStart(2,'0')}`;
          $('demo-time').value=demoTime;
          if(next===19*60) stopDemo();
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
    $('staff').hidden=!staff; $('exhibitor').hidden=staff;
    $('area-label').textContent=staff?'OPERAZIONI FIERA':'AREA ESPOSITORE';
    $('page-title').textContent=staff?'Il festival, adesso.':'Il tuo stand, in numeri.';
    $('identity').textContent=staff?'Staff ARCADE':session.idEspositore;
    $('identity').title=staff?'Staff ARCADE':`Espositore ${session.idEspositore}`;
    contactsPage=0; resetVisitFilters();
    await refresh();
  } catch(error) { message(error.message); }
  finally { $('login-button').disabled=false; }
});
$('logout').addEventListener('click',logout);
$('refresh').addEventListener('click',refresh);
$('edition').addEventListener('change',()=>{contactsPage=0;resetVisitFilters();refresh();});
$('visit-day').addEventListener('change',()=>{visitFilter.giorno=$('visit-day').value;refresh();});
$('visit-stand').addEventListener('change',()=>{visitFilter.codiceStand=$('visit-stand').value;refresh();});
$('visit-clear').addEventListener('click',()=>{resetVisitFilters();refresh();});
$('contacts-prev').addEventListener('click',()=>{if(contactsPage>0) { contactsPage--; refresh(); }});
$('contacts-next').addEventListener('click',()=>{contactsPage++; refresh();});
$('demo-apply').addEventListener('click',()=>{try { demoTime=selectedDemoTime();stopDemo();refresh(); } catch(error) { message(error.message); }});
$('demo-play').addEventListener('click',()=>{
  if(demoRunning) {stopDemo();refresh();return;}
  try {demoTime=selectedDemoTime();if(demoTime==='19:00') {demoTime='09:00';$('demo-time').value=demoTime;}demoRunning=true;$('demo-play').textContent='Pausa';updateDemoBanner();refresh();} catch(error) {message(error.message);}
});
$('demo-reset').addEventListener('click',()=>{stopDemo();demoTime=null;updateDemoBanner();refresh();});
