// Tests VoxFlow, version refonte (transcription DE → FR). Lancer : node tests/refonte.test.js [index|beta]
const {chromium,devices}=require('playwright');
const path=require('path'),fs=require('fs');
const ROOT=path.resolve(__dirname,'..'),NAME=process.argv[2]||'index';
// servi en https (origine normale, micro autorisé, comme GitHub Pages) : en file:// le navigateur de test perd parfois le stockage au rechargement
const FILE='https://vf.test/'+NAME+'.html';
let fails=0;
const ok=(name,cond,info)=>{console.log((cond?'OK   ':'FAIL ')+name+(cond||!info?'':'  → '+JSON.stringify(info)));if(!cond)fails++};
const LINES=[['Es war einmal ein kleiner Fuchs.','Il était une fois un petit renard.'],['Er wohnte am Rand des großen Waldes.','Il habitait à l’orée de la grande forêt.'],['Jeden Morgen ging er zum kalten Bach.','Chaque matin, il allait au ruisseau froid.'],['Dort traf er seine Freundin, die Ente.','Là, il retrouvait son amie la cane.'],['Heute war das Wasser ganz kalt.','Aujourd’hui, l’eau était toute froide.']].map((l,i)=>({t:i*7,de:l[0],fr:l[1]}));
const BOOK={id:'a',date:Date.now(),title:'Der kleine Fuchs',n:10,done:10,processed:50,len:50,pos:22,lines:LINES,sizes:Array(10).fill(80000)};
async function page(b,books=[]){
 const ctx=await b.newContext({...devices['Pixel 7'],serviceWorkers:'block'});
 // Aucun appel réseau réel : tout ce qui n'est pas le dépôt est bloqué.
 await ctx.route('**/*',r=>r.abort());
 await ctx.route('https://vf.test/**',r=>{const f=path.join(ROOT,decodeURIComponent(new URL(r.request().url()).pathname));if(f.startsWith(ROOT)&&fs.existsSync(f)&&fs.statSync(f).isFile())r.fulfill({path:f});else r.fulfill({status:404,body:''})});
 const p=await ctx.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));
 if(books.length){await p.goto('https://vf.test/seed');
  await p.evaluate(bk=>new Promise(done=>{const r=indexedDB.open('VoxFlowSessions',1);r.onupgradeneeded=()=>{r.result.createObjectStore('books',{keyPath:'id'});r.result.createObjectStore('audio')};r.onsuccess=()=>{const t=r.result.transaction('books','readwrite');bk.forEach(d=>t.objectStore('books').put(d));t.oncomplete=()=>{r.result.close();done()}}}),books)}
 await p.goto(FILE);await p.waitForTimeout(700);return {p,ctx,errs}
}
(async()=>{const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});
 // 1. Démarrage
 {const {p,ctx,errs}=await page(b);
  ok('démarrage sans erreur, accueil visible',await p.locator('#home').isVisible()&&!errs.length,errs);
  ok('bibliothèque vide : message',(await p.textContent('#list')).includes('apparaîtront ici'));
  if(NAME==='beta')ok('YouTube retiré',!(await p.content()).includes('YouTube'));
  await p.click('[data-act=settings]');ok('réglages : champ de clé Gemini',await p.locator('#key').isVisible());
  await ctx.close()}
 // 2. Bibliothèque et lecteur
 {const {p,ctx,errs}=await page(b,[BOOK]);
  ok('bibliothèque : séance listée',(await p.locator('.item').count())===1);
  await p.click('.item');await p.waitForTimeout(300);
  ok('lecteur : 5 phrases bilingues',(await p.locator('.passage').count())===5&&(await p.locator('.passage em').count())===5);
  ok('lecteur : phrase en cours = position mémorisée',await p.getAttribute('.passage.active','data-line')==='3');
  await p.click('[data-line="1"]');await p.waitForTimeout(200);
  ok('toucher une phrase déplace la position',(await p.textContent('#clock'))==='00:00:07');
  await p.click('[data-act=back]');await p.reload();await p.waitForTimeout(500);await p.click('.item');await p.waitForTimeout(300);
  ok('position sauvegardée après rechargement',(await p.textContent('#clock'))==='00:00:07'&&!errs.length,errs);
  await ctx.close()}
 // 3. Langue affichée
 {const {p,ctx}=await page(b,[BOOK]);await p.click('.item');await p.waitForTimeout(300);
  const de=await p.$('[data-act=lang][data-lang="1"]');
  if(de)await de.click();else await p.click('#lang');
  await p.waitForTimeout(200);
  ok('langue : allemand seul',(await p.locator('.passage em').count())===0&&(await p.locator('.passage span').count())===5);
  await ctx.close()}
 // 4. Repérage au micro : correspondance du texte entendu
 {const {p,ctx}=await page(b);
  const r=await p.evaluate(L=>[match(L,'jeden Morgen ging er zum kalten Bach'),match(L,'Dort traf er seine Freundin die Ente'),match(L,'ganz anders gar nichts hier')],LINES);
  ok('repérage : passage retrouvé, inconnu refusé',r[0]===2&&r[1]===3&&r[2]===-1,r);
  await ctx.close()}
 // 5. Lecteur du design validé (beta) : ±15 s et phrases lues en gris
 if(NAME==='beta'){const {p,ctx,errs}=await page(b,[BOOK]);await p.click('.item');await p.waitForTimeout(300);
  ok('lecteur : phrases déjà lues en gris',(await p.locator('.passage.read').count())===3);
  await p.click('[data-act=seek][data-d="15"]');await p.waitForTimeout(200);const a=await p.textContent('#clock');
  await p.click('[data-act=seek][data-d="-15"]');await p.click('[data-act=seek][data-d="-15"]');await p.waitForTimeout(200);const c=await p.textContent('#clock');
  ok('lecteur : +15 s puis −15 s ×2',a==='00:00:37'&&c==='00:00:07',[a,c]);
  await p.click('[data-act=lang][data-lang="2"]');await p.reload();await p.waitForTimeout(500);await p.click('.item');await p.waitForTimeout(300);
  ok('langue mémorisée (FR seul)',(await p.locator('.passage span').count())===0&&(await p.getAttribute('[data-lang="2"]','aria-pressed'))==='true'&&!errs.length,errs);
  await ctx.close()}
 // 6. Moteur complet (beta) : micro simulé, Gemini simulé (direct, blocs, erreurs), pochettes, recherche
 if(NAME==='beta'){
  const gm=(o,x={})=>({status:200,contentType:'application/json',body:JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify(o)}]},...x}]})});
  const CAT=[['Bibi Blocksberg - Hexen gibt es doch','de-de'],['Bibi Blocksberg - Der Affe ist los','de-de'],['Der Grüffelo - Der Grüffelo','de-de'],['Fireman Sam','en-gb']].map(([title,language],i)=>({title,language,tracks:[],pic:'https://cdn.tonies.de/'+i+'.png'}));
  const setup=async(books,reply,o={})=>{const x=await page(b,books);x.calls=[];x.ws=[];
   await x.p.evaluate(()=>{localStorage.setItem('lt-gemini-key','test');localStorage.vfConsent='1'});
   await x.ctx.route('https://generativelanguage.googleapis.com/**',async r=>{if(r.request().method()==='GET')return r.fulfill({status:o.key||200,body:'{}'});const q=r.request().postDataJSON().contents[0].parts;x.calls.push(q);r.fulfill(await reply(q,x.calls.length,x))});
   await x.ctx.route('https://raw.githubusercontent.com/**',r=>r.fulfill({contentType:'application/json',body:JSON.stringify(CAT)}));
   await x.ctx.route('https://cdn.tonies.de/**',r=>r.fulfill({path:path.join(ROOT,'icon-192.png')}));
   await x.p.routeWebSocket(/BidiGenerateContent/,w=>{let n=0;w.onMessage(m=>{m=JSON.parse(m);
    if(m.setup){x.ws.push(m.setup);if(o.live===false)return w.close();return w.send(JSON.stringify({setupComplete:{}}))}
    if(m.realtimeInput&&++n%10===0){w.send(JSON.stringify({serverContent:{inputTranscription:{text:'Wort'+n}}}));w.send(JSON.stringify({serverContent:{outputTranscription:{text:'mot'+n}}}))}})});
   await x.p.reload();await x.p.waitForTimeout(500);await x.p.evaluate(()=>{PACE=0});x.p.on('dialog',d=>d.accept());return x};
  const store=(p,id,n)=>p.evaluate(([id,n])=>new Promise(ok=>{const t=db.transaction('audio','readwrite');for(let i=0;i<n;i++)t.objectStore('audio').put(new Int16Array(80000).fill(i),[id,i]);t.oncomplete=ok}),[id,n]);
  const raw=(n,o={})=>({id:'r',date:Date.now(),title:'Séance du 1.1.2026',n,done:0,processed:0,len:n*5,pos:0,lines:[],sizes:Array(n).fill(80000),...o});
  const dur=q=>+q[0].text.match(/this ([\d.]+) second/)?.[1]||0;
  // enregistrement réel par le micro simulé
  {const x=await setup([],(q,n)=>gm(q[1]?[{t:0,de:'Satz '+n+' eins.',fr:'Phrase '+n+'.'},{t:dur(q)*.8,de:'Satz '+n+' zwei',fr:'Phrase '+n+' b.'}]:{sure:0,queries:[]}));const {p}=x;
   await p.click('[data-act=new]');await p.fill('#name','Mon histoire');await p.click('[data-act=create]');await p.waitForTimeout(3800);
   ok('direct : texte allemand et français affichés en moins de 4 s',(await p.textContent('#livede')).includes('Wort')&&(await p.textContent('#livefr')).includes('mot')&&x.ws[0].model.includes('live-translate'),await p.textContent('#notice'));
   await p.click('[data-lang="1"]');ok('direct : VO seule',!(await p.textContent('#livefr'))&&(await p.textContent('#livede')).includes('Wort'));
   await p.click('[data-lang="2"]');ok('direct : français seul',!(await p.textContent('#livede'))&&(await p.textContent('#livefr')).includes('mot'));
   await p.click('[data-lang="0"]');await p.waitForTimeout(3000);await p.click('[data-act=stop]');await p.waitForFunction(()=>doc.n>0&&doc.done===doc.n&&!job,null,{timeout:9000});
   ok('arrêt : audio complet et texte définitif',await p.evaluate(()=>doc.len>6&&doc.lines.length===2&&!activity),await p.evaluate(()=>[doc.len,doc.lines]));
   await p.click('[data-act=play]');await p.waitForTimeout(1500);ok('lecture : la position avance',await p.evaluate(()=>doc.pos>.7));await p.click('[data-act=stop]');
   await p.click('#title');await p.fill('#name','Nouveau nom');await p.click('[data-act=rename]');await p.waitForFunction(()=>tx('books','readonly',s=>s.getAll()).then(a=>a[0].title==='Nouveau nom'),null,{timeout:1000});await p.reload();await p.waitForTimeout(500);
   ok('renommer : gardé après rechargement',(await p.textContent('.item b'))==='Nouveau nom'&&!x.errs.length,x.errs);await x.ctx.close()}
  // direct indisponible : l'enregistrement continue
  {const x=await setup([],()=>gm([]),{live:false});const {p}=x;await p.click('[data-act=new]');await p.click('[data-act=create]');await p.waitForTimeout(3500);
   ok('direct coupé : enregistrement continue, message clair',await p.evaluate(()=>activity==='rec')&&(await p.textContent('#livestate')).includes('20 secondes'));await x.ctx.close()}
  // erreurs passagères, bloc refusé, phrases coupées
  {let seen=[];const x=await setup([raw(24)],(q,n)=>{if(!q[1])return gm({sure:.9,queries:['Bibi Blocksberg Hexen gibt es doch']});
    if(n===1)return {status:429,body:'{"retryDelay": "1s"}'};if(n===2)return {status:503,body:''};if(n>=4&&n<=6)return {status:200,body:JSON.stringify({candidates:[{finishReason:'RECITATION'}]})};
    seen.push(dur(q));return gm([{t:0,de:'Anfang '+n+' hier',fr:'Début'},{t:'0:05.5',de:'Mitte '+n+' dort',fr:'Milieu'},{t:dur(q)-3,de:'Ende '+n+' halb',fr:'Fin'}])});const {p}=x;
   await store(p,'r',24);await p.click('.item');await p.click('#retry');await p.waitForFunction(()=>doc.done===doc.n&&!job,null,{timeout:30000});
   const d=await p.evaluate(()=>doc);
   ok('429 puis 503 : reprise automatique jusqu’au bout',d.done===24&&Math.abs(d.processed-120)<.01,d.processed);
   ok('bloc refusé : repère puis suite',d.lines.filter(l=>l.gap).length===1&&d.lines.length>4);
   ok('phrases : temps croissants, dernière phrase du bloc reprise',d.lines.every((l,i)=>!i||l.t>=d.lines[i-1].t)&&!d.lines.some(l=>l.de==='Ende 3 halb'),d.lines);
   await p.waitForSelector('#match:not([hidden])');await p.click('[data-act=guess]');
   ok('fin : histoire reconnue, titre et pochette',(await p.textContent('#title')).includes('Hexen gibt es doch')&&await p.locator('#cover img').count()===1);await x.ctx.close()}
  // clé refusée
  {const x=await setup([raw(3)],()=>({status:403,body:'{}'}),{key:400});const {p}=x;await store(p,'r',3);await p.click('.item');await p.click('#retry');await p.waitForTimeout(600);
   ok('clé refusée : message, audio gardé',(await p.textContent('#notice')).includes('Clé Gemini refusée')&&await p.evaluate(()=>!job&&doc.n===3));
   await p.click('[data-act=back]');await p.click('[data-act=settings]');await p.fill('#key','abc');await p.click('[data-act=set]');await p.waitForTimeout(500);
   ok('réglages : clé testée et gardée',(await p.textContent('#notice')).includes('refusée')&&await p.evaluate(()=>localStorage.getItem('lt-gemini-key'))==='abc');await x.ctx.close()}
  // photo de la figurine
  {const x=await setup([BOOK],q=>q[1]?.inlineData.mimeType==='image/jpeg'?gm({name:'Bibi Blocksberg',queries:['Bibi Blocksberg']}):gm({}));const {p}=x;
   await p.click('.item');await p.click('#cover');await p.setInputFiles('#photo',path.join(ROOT,'icon-512.png'));await p.waitForSelector('#covers button:nth-child(3)');
   ok('photo : 2 pochettes trouvées + ma photo',(await p.locator('#covers button').count())===3&&(await p.textContent('#covers')).includes('Der Affe'));
   await p.fill('#covq','gruffelo');await p.waitForFunction(()=>document.querySelector('#covers').textContent.includes('Grüffelo'));
   await p.click('#covers button');await p.click('[data-act=back]');ok('pochette dans la bibliothèque',(await p.locator('.item img.tile').count())===1);
   await p.click('[data-act=new]');await p.click('[data-act=draftcover]');await p.fill('#covq','affe');await p.waitForSelector('#covers button');await p.click('#covers button');
   ok('nouvel enregistrement : titre et pochette préremplis',(await p.inputValue('#name')).includes('Der Affe ist los')&&!x.errs.length,x.errs);await x.ctx.close()}
  // retrouver une histoire au micro
  {const other={...BOOK,id:'b',title:'Autre',date:1,lines:[{t:0,de:'Die Prinzessin schläft heute in einem goldenen Bett aus Stroh.',fr:'x'},{t:30,de:'Der Ritter reitet schnell durch den dunklen Wald nach Hause.',fr:'y'}]};
   const x=await setup([BOOK,other],()=>gm({de:'Ritter reitet schnell durch den dunklen Wald nach'}));const {p}=x;
   await p.click('[data-act=find]');await p.waitForFunction(()=>doc?.id==='b',null,{timeout:14000});await p.waitForTimeout(1300);
   ok('micro : bonne histoire ouverte au bon passage, texte suivi',await p.evaluate(()=>activity==='sync'&&doc.pos>31&&doc.pos<39&&focus===1),await p.evaluate(()=>[activity,doc.pos,focus]));
   await p.click('[data-act=stop]');await p.waitForTimeout(300);ok('micro : arrêt propre',await p.evaluate(()=>!mic&&!activity)&&!x.errs.length,x.errs);await x.ctx.close()}
 }
 await b.close();console.log(fails?fails+' échec(s)':'Tous les tests passent');process.exit(fails?1:0)
})();
