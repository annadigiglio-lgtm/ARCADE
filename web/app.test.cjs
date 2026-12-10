// Frontend behavior checks using the actual HTML ids and DOM-compatible stubs.
const {readFileSync}=require('node:fs');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const html=readFileSync(__dirname+'/index.html','utf8');
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(x=>x[1]);
assert.equal(new Set(ids).size,ids.length,'HTML ids must be unique');
function element(tag='div') {
 return {tag,children:[],textContent:'',value:'',hidden:false,disabled:false,style:{},dataset:{},listeners:{},
 append(...nodes){this.children.push(...nodes);},replaceChildren(...nodes){this.children=nodes;},
 setAttribute(){},focus(){},showModal(){},close(){},closest(){return this;},addEventListener(name,fn){this.listeners[name]=fn;}};
}
const els=Object.fromEntries(ids.map(id=>[id,element()]));
els['demo-time'].value='11:55'; els.edition.value='2025';
let scheduled;
const context={Option:function(text,value){this.textContent=text;this.value=value;},Intl,Date,URLSearchParams,AbortController,AbortSignal,console,
 setTimeout(fn){scheduled=fn;return 1;},clearTimeout(){scheduled=null;},
 IntersectionObserver:class {observe(){}},
 document:{getElementById(id){assert.ok(els[id],`Unknown HTML id ${id}`);return els[id];},createElement:element,createElementNS:(_,tag)=>element(tag),
 addEventListener(){},querySelectorAll(){return [];}},
 fetch:async path=>({ok:true,status:200,json:async()=>path.includes('/giornata')?{visitatori:0,ingressi:0,piccoPresenti:0}:[]})};
vm.createContext(context);vm.runInContext(readFileSync(__dirname+'/app.js','utf8'),context);
const run=s=>vm.runInContext(s,context);
(async()=>{
 run('drawComparison([{edizione:2024,codiceStand:"<script>",padiglione:"P1",mq:10,imponibile:100,visite:null,contatti:0,ingressiPadiglione:20}])');
 assert.equal(els.comparison.children[0].children[5].textContent,'\u2014');
 assert.equal(els.comparison.children[0].children[6].textContent,'0');
 assert.equal(els.comparison.children[0].children[1].textContent,'<script>');
 run('drawComparison([])');assert.equal(els['comparison-empty'].hidden,false);
 run(`drawExhibitorOverview([
   {codiceStand:'P1-A01',imponibile:500,visite:10,contatti:5,contattiConConsenso:4},
   {codiceStand:'P2-A01',imponibile:250,visite:null,contatti:null,contattiConConsenso:null}
 ])`);
 const metrics=els['exhibitor-metrics'].children;
 assert.equal(metrics[1].children[1].textContent,'10');
 assert.match(metrics[1].children[2].textContent,/1 stand su 2/);
 assert.equal(metrics[2].children[1].textContent,'5');
 assert.equal(metrics[3].children[1].textContent,'—');
 assert.equal(els['stand-details'].hidden,false);
 run(`drawExhibitorOverview([{codiceStand:'P1-A01',imponibile:500,visite:10,contatti:5,contattiConConsenso:4}])`);
 assert.equal(els['stand-details'].hidden,true);
 assert.equal(els['exhibitor-metrics'].hidden,false);

 run(`drawContacts([{codiceStand:'TEST',contatti:14,contattiConConsenso:11},{codiceStand:'OLD',contatti:null}],{totalElements:11,totalPages:2,page:0,content:[
   {codiceStand:"TEST",raccoltoIl:"2025-12-20T10:00:00+01:00",email:"<img src=x>",provincia:"TO"}
 ]},[{codiceStand:"TEST",motivo:"minorenni",totale:2},{codiceStand:"TEST",motivo:"senza_consenso",totale:1}],[{codiceStand:"TEST",tipo:"fasciaEta",valore:"18-24"},{codiceStand:"TEST",tipo:"interesse",valore:"evento"}])`);
 assert.equal(els['collected-count'].textContent,'14');
 assert.equal(els['usable-count'].textContent,'11');
 assert.deepEqual(els['contact-stand'].children.map(option=>option.value),['','TEST']);
 assert.deepEqual(els['contact-age'].children.map(option=>option.value),['','18-24']);
 assert.deepEqual(els['contact-interest'].children.map(option=>option.value),['','evento']);
 els['contact-type'].value='all';
 els['contact-age'].value='18-24';
 run('updateContactFacets()');
 assert.equal(els['contacts-filter-help'].hidden,false);
 assert.equal(els['contact-clear'].disabled,false);
 els['contact-type'].value='unusable';
 run('updateContactFacets()');
 assert.equal(els['contact-age'].disabled,true);
 els['contact-type'].value='all';
 assert.equal(els['unusable-list'].children[0].children[0].textContent,'Minorenni');
 assert.equal(els['unusable-list'].children[0].children[2].textContent,'2 contatti');
 assert.equal(els['unusable-list'].children[1].children[0].textContent,'Senza consenso marketing');
 assert.equal(els['unusable-list'].children[1].children[2].textContent,'1 contatto');
 els['contact-type'].value='usable'; run('drawUnusableContacts()');
 assert.equal(els['contacts-unusable'].hidden,true);
 els['contact-type'].value='all'; run('drawUnusableContacts()');
 assert.equal(els['contacts-unusable'].hidden,false);
 assert.equal(els['contacts-pagination'].hidden,false);
 assert.equal(els['contacts-prev'].disabled,true);
 const contact=els.contacts.children[0].children[0];
 assert.equal(contact.children[0].textContent,'<img src=x>');
 contact.listeners.click();
 assert.equal(els['contact-details'].children[0].children[1].textContent,'<img src=x>');
 assert.equal(els['contact-details'].children[5].children[1].textContent,'TO');
 els['contact-dialog'].listeners.close();
 assert.equal(els['contact-details'].children.length,0);
 els['contact-type'].value='unusable';
 els['contact-stand'].value='TEST';
 els['contact-interest'].value='evento';
 const originalFetch=context.fetch;
 let resetParams;
 context.fetch=async path=>{
   resetParams=new URL(path,'http://localhost').searchParams;
   return {ok:true,status:200,json:async()=>({totalElements:0,totalPages:0,page:0,content:[]})};
 };
 run('session={ruolo:"ESPOSITORE",accessToken:"test"}');
 await els['contact-clear'].listeners.click();
 context.fetch=originalFetch;
 assert.equal(resetParams.get('page'),'0');
 assert.ok(['stand','fasciaEta','interesse'].every(key=>!resetParams.has(key)));
 assert.equal(els['contact-type'].value,'all');
 assert.ok(['contact-stand','contact-age','contact-interest'].every(id=>els[id].value===''));
 assert.equal(els['contact-clear'].disabled,true);
 run(`contactFacets=[
   {tipo:'giorno',valore:'2025-12-19'},{tipo:'giorno',valore:'2025-12-20'},{tipo:'giorno',valore:'2025-12-21'}
 ];drawContactDays()`);
 const dateRequestUrls=[];
 context.fetch=async path=>{
   const url=new URL(path,'http://localhost');
   dateRequestUrls.push(url);
   const payload=url.pathname.endsWith('/non-utilizzabili') ? [] : {totalElements:0,totalPages:0,page:0,content:[]};
   return {ok:true,status:200,json:async()=>payload};
 };
 const checkboxes=els['contact-day-options'].children.map(label=>label.children[0]);
 checkboxes[0].checked=true;
 await checkboxes[0].listeners.change();
 assert.equal(els['contact-days-label'].textContent,'19 dicembre 2025');
 checkboxes[2].checked=true;
 await checkboxes[2].listeners.change();
 assert.equal(els['contact-days-label'].textContent,'2 giornate selezionate');
 assert.equal(dateRequestUrls.length,4);
 for(const url of dateRequestUrls.slice(-2)) assert.deepEqual(url.searchParams.getAll('giorni'),['2025-12-19','2025-12-21']);
 await els['contact-clear'].listeners.click();
 assert.equal(els['contact-days-label'].textContent,'Tutte le giornate');
 assert.equal(dateRequestUrls.at(-1).searchParams.has('giorni'),false);
 context.fetch=originalFetch;

 els['demo-time'].value='25:00';assert.throws(()=>run('selectedDemoTime()'));
 els['demo-time'].value='18:55';
 run('session={ruolo:"STAFF",accessToken:"test"}; historicalDay={giorno:"2025-12-20",apertura:"09:00",chiusura:"19:00",offset:"+01:00"}; historicalDays=new Map();demoTime="18:55";demoRunning=true');
 await run('refresh()');assert.equal(typeof scheduled,'function');
 await scheduled(); // advances to 19:00, then stops
 assert.equal(run('demoTime'),'19:00');assert.equal(run('demoRunning'),false);
 // The graph uses occupancy for pavilions and valid reads for gates.
 run(`trendData={
   pavilions:[{istante:"2025-12-20T10:00:00+01:00",padiglione:"P1",presenti:12}],
   gates:[
     {ora:"2025-12-20T10:00:00+01:00",codiceVarco:"P1-Nord",ingressi:3},
     {ora:"2025-12-20T10:10:00+01:00",codiceVarco:"P1-Sud",ingressi:2},
     {ora:null,codiceVarco:"P2-Ovest",ingressi:0}
   ],
   instant:Date.parse("2025-12-20T10:11:00+01:00")
 }`);
 const trendValues=()=>els.trend.children[2].children[1].children[0].children[1].children.map(row=>row.children.map(cell=>cell.textContent));

 run(`drawTimeChart($('trend'),[
   {time:Date.parse('2025-12-20T09:00:00+01:00'),group:'P1',value:1},
   {time:Date.parse('2025-12-20T18:00:00+01:00'),group:'P1',value:2}
 ],'Padiglione','Presenze')`);
 const ticks=()=>els.trend.children[1].children.filter(node=>node.tag==='g').map(axis=>axis.children.map(label=>label.textContent));
 assert.deepEqual(ticks()[0],['09:00','10:00','11:00','12:00','13:00','14:00','15:00','16:00','17:00','18:00']);
 assert.deepEqual(ticks()[1],['09:00','12:00','15:00','18:00']);
 run(`drawTimeChart($('trend'),[{time:Date.parse('2025-12-20T09:00:00+01:00'),group:'P1',value:1}],'Padiglione','Presenze')`);
 assert.deepEqual(ticks(),[['09:00'],['09:00']]);
 run('drawTrend()');
 assert.deepEqual(trendValues(),[['10:00','P1','12']]);
 els['trend-group'].value='varco';
 els['trend-group'].listeners.change();
 assert.deepEqual(trendValues().slice(0,4),[
   ['10:00','P1 Nord','3'],['10:00','P1 Sud','0'],['10:00','P2 Ovest','0'],['10:05','P1 Nord','0']
 ]);
 assert.deepEqual(trendValues().slice(-2),[['10:10','P1 Sud','2'],['10:10','P2 Ovest','0']]);
 // The same hourly traffic can be grouped by pavilion or gate.
 let detailUrl;
 context.fetch=async path=>{
   detailUrl=new URL(path,'http://localhost');
   return {ok:true,status:200,json:async()=>[]};
 };
 run(`hourlyData={
   pavilions:[{padiglione:"P1",nomePadiglione:"Console"}],
   instant:Date.parse("2025-12-20T10:30:00+01:00"),
   entries:[
     {ora:"2025-12-20T10:00:00+01:00",padiglione:"P1",codiceVarco:"P1-Nord",ingressi:2,persone:5},
     {ora:"2025-12-20T10:00:00+01:00",padiglione:"P1",codiceVarco:"P1-Sud",ingressi:3,persone:4},
     {ora:null,padiglione:"P1",codiceVarco:"P1-Est",ingressi:0,persone:0}
   ]
 }`);
 const hourlyValues=()=>els.entries.children[0].children.slice(1).map(cell=>cell.children[0]?.textContent ?? cell.textContent);
 els['hourly-metric'].value='ingressi';
 run('drawHourly()');
 assert.deepEqual(hourlyValues(),['5','5']);
 els.entries.children[0].children[1].children[0].listeners.click();
 assert.equal(detailUrl.searchParams.get('padiglione'),'P1');
 els['hourly-group'].value='varco';
 els['hourly-metric'].value='persone';
 els['hourly-group'].listeners.change();
 assert.deepEqual(hourlyValues(),['0','5','4','9']);
 els.entries.children[0].children[2].children[0].listeners.click();
 assert.equal(detailUrl.searchParams.get('varco'),'P1-Nord');
 assert.equal(detailUrl.searchParams.has('padiglione'),false);
 els.entries.children[0].children[4].children[0].listeners.click();
 assert.equal(detailUrl.searchParams.has('varco'),false);
 run('logout()');assert.equal(els.contacts.children.length,0);assert.equal(els.renewal.children.length,0);
 // Multiple summaries keep missing measurements distinct from a measured zero.
 context.fetch=async path=>({ok:true,status:200,json:async()=>{
   if(path.includes('/confronto')) return [
    {edizione:2024,codiceStand:'TEST1'}, {edizione:2025,codiceStand:'TEST1'}, {edizione:2025,codiceStand:'TEST2'}];
   if(path.includes('/visite?edizione=2025')) {
    const query=new URL(path,'http://localhost').searchParams;
    return [
     {codiceStand:'TEST1',giorno:'2025-12-20',ora:'2025-12-20T10:00:00+01:00',scansioni:4},
     {codiceStand:'TEST2',giorno:'2025-12-20',ora:'2025-12-20T10:00:00+01:00',scansioni:6},
     {codiceStand:'TEST1',giorno:'2025-12-21',ora:'2025-12-21T11:00:00+01:00',scansioni:3}
    ].filter(row=>['giorno','codiceStand'].every(key=>!query.has(key)||row[key]===query.get(key)));
   }
   if(path.includes('/riepiloghi')) return [
    {codiceStand:'TEST1',imponibile:100,visite:null,contatti:0,contattiConConsenso:0,costoPerContatto:null},
    {codiceStand:'TEST2',imponibile:200,visite:0,contatti:2,contattiConConsenso:1,costoPerContatto:100}];
   if(path.includes('/contatti?')) return {content:[],page:0,totalPages:0,totalElements:0};
   return [];
 }});
 run('session={accessToken:"test",ruolo:"ESPOSITORE"}'); await run('refresh()');
 assert.equal(els['stand-summaries'].children.length,2);
 assert.equal(els['stand-summaries'].children[0].children[2].textContent,'\u2014');
 assert.equal(els['stand-summaries'].children[1].children[2].textContent,'0');
 assert.deepEqual(els.edition.children.map(option=>option.value),['2025','2024']);
 assert.equal(els.edition.value,'2025');
 assert.equal(els['visit-day'].children.length,3);
 assert.deepEqual(els['visit-stand'].children.map(option=>option.value),['','TEST1','TEST2']);
 assert.equal(els['visit-stand-filter'].hidden,false);
 assert.equal(els['visit-group-filter'].hidden,false);
 const visitRows=()=>els['visit-trend'].children[2].children[1].children[0].children[1].children;
 const totalVisits=()=>els['visit-highlights'].children[0].children[1].textContent;
 assert.equal(visitRows().length,2);
 assert.equal(totalVisits(),'10');
 assert.equal(els['visit-highlights'].children[1].children[1].textContent,'10:00–11:00');
 els['visit-group'].value='total';
 els['visit-group'].listeners.change();
 assert.equal(visitRows()[0].children[2].textContent,'10');
 els['visit-day'].value='2025-12-21';
 await run('applyVisitFilters()');
 assert.equal(totalVisits(),'3');
 els['visit-stand'].value='TEST2';
 await run('applyVisitFilters()');
 assert.equal(els['visit-stand-filter'].hidden,false);
 assert.equal(els['visit-group-filter'].hidden,true);
 assert.equal(els['visit-status'].textContent,'Nessuna visita registrata per la selezione.');
 els['visit-clear'].listeners.click();
 assert.equal(totalVisits(),'13');
 assert.equal(els['visit-group-filter'].hidden,false);
 run(`$('visit-stand').replaceChildren(new Option('Tutti gli stand',''),new Option('TEST1','TEST1'));updateVisitControls()`);
 assert.equal(els['visit-stand-filter'].hidden,true);
 assert.equal(els['visit-group-filter'].hidden,true);
 els.edition.value='2024';
 await run('refresh()');
 assert.equal(els.edition.value,'2024');
 assert.equal(els['exhibitor-visits'].hidden,true);
 // A failed sibling request must not leave previous private results visible.
 context.fetch=async()=>({ok:false,status:503,json:async()=>({message:'Unavailable'})});
 await run('refresh()');
 assert.equal(els['stand-summaries'].children.length,0);
 assert.equal(els.contacts.children.length,0);
 assert.equal(els.message.textContent,'Unavailable');
 assert.equal(els.refresh.disabled,false);
 // An expired response belonging to a previous login must not log out the new one.
 context.fetch=async()=>{run('session={accessToken:"new",ruolo:"ESPOSITORE"}');return {ok:false,status:401,json:async()=>({message:'expired'})};};
 run('session={accessToken:"old",ruolo:"ESPOSITORE"}');
 await assert.rejects(run('api("/test")'));
 assert.equal(run('session.accessToken'),'new');
 console.log('OK: HTML ids, missing/zero values, safe text, empty states, demo stop, logout and stale login response.');
})().catch(err=>{console.error(err);process.exitCode=1;});
