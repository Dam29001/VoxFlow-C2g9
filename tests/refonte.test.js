// Tests VoxFlow, version refonte (transcription DE → FR). Lancer : node tests/refonte.test.js [index|beta]
const {chromium,devices}=require('playwright');
const path=require('path'),fs=require('fs');
const ROOT=path.resolve(__dirname,'..'),NAME=process.argv[2]||'index';
// servi en http (origine normale, comme GitHub Pages) : en file:// le navigateur de test perd parfois le stockage au rechargement
const FILE='http://vf.test/'+NAME+'.html';
let fails=0;
const ok=(name,cond,info)=>{console.log((cond?'OK   ':'FAIL ')+name+(cond||!info?'':'  → '+JSON.stringify(info)));if(!cond)fails++};
const LINES=[['Es war einmal ein kleiner Fuchs.','Il était une fois un petit renard.'],['Er wohnte am Rand des großen Waldes.','Il habitait à l’orée de la grande forêt.'],['Jeden Morgen ging er zum kalten Bach.','Chaque matin, il allait au ruisseau froid.'],['Dort traf er seine Freundin, die Ente.','Là, il retrouvait son amie la cane.'],['Heute war das Wasser ganz kalt.','Aujourd’hui, l’eau était toute froide.']].map((l,i)=>({t:i*7,de:l[0],fr:l[1]}));
const BOOK={id:'a',date:Date.now(),title:'Der kleine Fuchs',n:10,done:10,processed:50,len:50,pos:22,lines:LINES,sizes:Array(10).fill(80000)};
async function page(b,books=[]){
 const ctx=await b.newContext({...devices['Pixel 7'],serviceWorkers:'block'});
 // Aucun appel réseau réel : tout ce qui n'est pas le dépôt est bloqué.
 await ctx.route('**/*',r=>r.abort());
 await ctx.route('http://vf.test/**',r=>{const f=path.join(ROOT,decodeURIComponent(new URL(r.request().url()).pathname));if(f.startsWith(ROOT)&&fs.existsSync(f)&&fs.statSync(f).isFile())r.fulfill({path:f});else r.fulfill({status:404,body:''})});
 const p=await ctx.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));
 if(books.length){await p.goto('http://vf.test/seed');
  await p.evaluate(bk=>new Promise(done=>{const r=indexedDB.open('VoxFlowSessions',1);r.onupgradeneeded=()=>{r.result.createObjectStore('books',{keyPath:'id'});r.result.createObjectStore('audio')};r.onsuccess=()=>{const t=r.result.transaction('books','readwrite');bk.forEach(d=>t.objectStore('books').put(d));t.oncomplete=()=>{r.result.close();done()}}}),books)}
 await p.goto(FILE);await p.waitForTimeout(700);return {p,ctx,errs}
}
(async()=>{const b=await chromium.launch();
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
 await b.close();console.log(fails?fails+' échec(s)':'Tous les tests passent');process.exit(fails?1:0)
})();
