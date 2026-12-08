// Tests VoxFlow (Playwright). Lancer : node tests/vf.test.js [index|beta]
const {chromium,devices}=require('playwright');
const path=require('path');
const FILE='file://'+path.resolve(__dirname,'..',(process.argv[2]||'index')+'.html');
let fails=0;
const ok=(name,cond,info)=>{console.log((cond?'OK   ':'FAIL ')+name+(cond||!info?'':'  → '+JSON.stringify(info)));if(!cond)fails++};
const PL=[{id:"37i9dQZF1EIgSjgoYBB2M6",type:"playlist",name:"Kinderlieder",img:"",at:1,tracks:[{title:"Alle meine Entchen",artist:"Rolf Zuckowski",spid:"",dur:128},{title:"Hänschen klein",artist:"Kinderlieder",spid:"",dur:95},{title:"Kling, Glöckchen",artist:"X",spid:"",dur:120}]}];
async function page(b,init){const ctx=await b.newContext({...devices['Pixel 7']});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(init||(()=>{}));await p.goto(FILE);await p.waitForTimeout(1200);return {p,ctx,errs}}
(async()=>{const b=await chromium.launch();
 // 1. Démarrage sans erreur + navigation
 {const {p,errs}=await page(b);for(const n of ['#nKids','#nPlay','#nSet','#nHome'])await p.click(n).catch(()=>{});ok('démarrage et navigation sans erreur',errs.length===0,errs)}
 // 2. Playlists : affichage
 {const {p,errs}=await page(b);
  await p.evaluate(pl=>localStorage.setItem("lt-playlists",pl),JSON.stringify(PL));await p.reload();await p.waitForTimeout(1200);
  await p.click('#nKids');await p.waitForTimeout(300);ok('playlists : 1 playlist affichée',(await p.locator('.prow').count())===1);
  await p.click('.prow');await p.waitForTimeout(300);ok('playlists : 3 chansons',(await p.locator('.vpl .plrow').count())===3,errs)}
 // 3. Réparation des temps cassés + double tap
 {const {p,errs}=await page(b);
  const t=await p.evaluate(async()=>{window.__vfOpenSong({trackId:1,trackName:"Test",artistName:"X",artworkUrl100:"",previewUrl:"",trackTimeMillis:60000},{noAuto:true});
    const S=window.__vfDbg().S;S.segs=[{t:null,o:"A"},{t:null,o:"B"},{t:null,o:"C"},{t:null,o:"D"}];window.__vfNP.open();await new Promise(r=>setTimeout(r,500));return S.segs.map(x=>x.t)});
  ok('paroles : temps cassés réparés',t.every(x=>Number.isFinite(x))&&t[0]<t[3],t);
  await p.click('.nptabs button[data-t="tx"]');await p.waitForTimeout(300);const l=p.locator('.npl[data-i="2"]');await l.click();await p.waitForTimeout(80);await l.click();await p.waitForTimeout(300);
  ok('paroles : double tap sans lecture = message, pas d\'erreur',errs.length===0,errs)}
 // 4. Corriger les paroles
 {const {p,errs}=await page(b);
  await p.evaluate(()=>{window.__vfOpenSong({trackId:1,trackName:"Kling",artistName:"L",artworkUrl100:"",previewUrl:"",trackTimeMillis:150000},{noAuto:true});const S=window.__vfDbg().S;S.song.gmTried=true;S.segs=[{t:5,o:"a",tr:""}];window.__vfNP.open()});
  await p.waitForTimeout(400);await p.click('#npMore');await p.click('#npMenu button[data-a="ed"]');await p.fill('#lyTxt',"un\ndeux\ntrois\nquatre");await p.click('#lyOk');await p.waitForTimeout(500);
  const segs=await p.evaluate(()=>window.__vfDbg().S.segs.map(x=>[x.t,x.o]));
  ok('corriger les paroles : 4 lignes datées croissantes',segs.length===4&&segs[0][0]<segs[3][0],segs);ok('corriger les paroles : sans erreur',errs.length===0,errs)}
 // 5. Lecteur podcast « En lecture »
 {const {p,errs}=await page(b);await p.click('#nPlay');await p.evaluate(()=>loadPodcastSrc("file:///nope.mp3","Folge 1",true,"Easy German"));await p.waitForTimeout(900);
  ok('lecteur podcast : carte visible',await p.locator('#lsh').isVisible());ok('lecteur podcast : recherche rangée',!(await p.locator('#podbox').isVisible()));
  await p.click('#lsChg');await p.waitForTimeout(300);ok('lecteur podcast : « Changer » rouvre la recherche',await p.locator('#podbox').isVisible(),errs)}
 // 6. Garde-fou Gemini : bascule de modèle sur 429 + cache
 {const {p,errs}=await page(b,()=>{localStorage.setItem("lt-gemini-key","AIzaTEST");window.__calls=[];const of=window.fetch;window.fetch=async(u,o)=>{u=String(u);if(u.includes("generativelanguage")){const m=u.split("models/")[1].split(":")[0];window.__calls.push(m);
    if(m==="gemini-3.6-flash")return new Response(JSON.stringify({error:{code:429}}),{status:429});return new Response(JSON.stringify({candidates:[{content:{parts:[{text:"ok "+m}]}}]}),{status:200})}return of(u,o)}});
  const r=await p.evaluate(async()=>{const a=await window.__ltGeminiSample("x1");const c=await window.__ltGeminiSample("x1");return [a.text,c.cached,window.__calls.length]});
  ok('gemini : bascule sur un autre modèle après 429',/^ok gemini-3\.[58]/.test(r[0]),r);ok('gemini : 2e demande identique servie par le cache',r[1]===true&&r[2]===2,r)}
 // 8. Langues : FR/EN/DE retraduit tout de suite (Gemini simulé), DE = chanson allemande sans traduction
 {const {p,errs}=await page(b,()=>{localStorage.setItem("lt-gemini-key","AIzaTEST");const of=window.fetch;window.fetch=async(u,o)=>{u=String(u);if(u.includes("generativelanguage")){const t=JSON.parse(o.body).contents[0].parts.map(x=>x.text||"").join("");const L=/into English/.test(t)?"EN":/into standard French/.test(t)?"FR":"??";
    return new Response(JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify({lang:"de",langName:"Allemand",tr:["["+L+"] 1","["+L+"] 2"]})}]}}]}),{status:200})}return of(u,o)}});
  await p.evaluate(()=>{window.__vfOpenSong({trackId:1,trackName:"Kling",artistName:"L",artworkUrl100:"",previewUrl:"",trackTimeMillis:150000},{noAuto:true});const S=window.__vfDbg().S;S.song.gmTried=true;S.song.lang="de";S.segs=[{t:5,o:"a",tr:""},{t:9,o:"b",tr:""}];window.__vfNP.open()});
  const tr=()=>p.evaluate(()=>window.__vfDbg().S.segs.map(x=>x.tr).join("|"));
  await p.click('.nplangs button[data-l="en"]');await p.waitForTimeout(1200);ok('langues : EN',(await tr())==="[EN] 1|[EN] 2",await tr());
  await p.click('.nplangs button[data-l="de"]');await p.waitForTimeout(800);ok('langues : DE (chanson allemande) sans traduction',(await tr())==="|",await tr());
  await p.click('#npDown');await p.click('#nPlay');await p.waitForTimeout(600);await p.click('#sgLy .sglang button[data-l="fr"]');await p.waitForTimeout(1200);
  ok('langues : FR depuis le Lecteur',(await tr())==="[FR] 1|[FR] 2"&&(await p.locator('#sgLy .t').first().textContent())==="[FR] 1",await tr());ok('langues : sans erreur',errs.length===0,errs)}
 // 9. Corriger les paroles : paroles déjà minutées (LRC) prises telles quelles
 {const {p,errs}=await page(b);
  await p.evaluate(()=>{window.__vfOpenSong({trackId:1,trackName:"Kling",artistName:"L",artworkUrl100:"",previewUrl:"",trackTimeMillis:150000},{noAuto:true});const S=window.__vfDbg().S;S.song.gmTried=true;S.segs=[{t:5,o:"a",tr:""}];window.__vfNP.open()});
  await p.waitForTimeout(300);await p.click('#npMore');await p.click('#npMenu button[data-a="ed"]');await p.fill('#lyTxt',"[00:07.50] Kling, Glöckchen, klingelingeling\n[00:11.20] Kling, Glöckchen, kling\n0:15 Lasst mich ein ihr Kinder");await p.click('#lyOk');await p.waitForTimeout(400);
  const r=await p.evaluate(()=>{const S=window.__vfDbg().S;return [S.segs.map(x=>x.t),S.song.synced]});
  ok('LRC : temps repris tels quels',JSON.stringify(r)==='[[7.5,11.2,15],true]',r);ok('LRC : sans erreur',errs.length===0,errs)}
 // 10. Synchronisation seule : Gemini renvoie les temps, le texte et les traductions restent
 {const {p,errs}=await page(b,()=>{localStorage.setItem("lt-gemini-key","AIzaTEST");const of=window.fetch;window.fetch=async(u,o)=>{u=String(u);if(u.includes("generativelanguage"))return new Response(JSON.stringify({candidates:[{content:{parts:[{text:'{"times":["0:07.5",null,15.2,3]}'}]}}]}),{status:200});return of(u,o)}});
  const r=await p.evaluate(async()=>{window.__vfOpenSong({trackId:1,trackName:"Kling",artistName:"L",artworkUrl100:"",previewUrl:"",trackTimeMillis:150000},{noAuto:true});const S=window.__vfDbg().S;S.song.gmTried=true;S.song.ytLy="abc";S.song.synced=false;
    S.segs=[{t:1,o:"a",tr:"A"},{t:2,o:"b",tr:"B"},{t:3,o:"c",tr:"C"},{t:4,o:"d",tr:"D"}];const ok=await window.__vfSongAutoSync(S);return [ok,S.segs.map(x=>x.t),S.segs.map(x=>x.o+x.tr).join(""),S.song.synced]});
  ok('sync : temps appliqués, « m:ss » lu, trou interpolé, recul corrigé',r[0]&&r[1][0]===7.5&&r[1][1]>7.5&&r[1][1]<15.2&&r[1][2]===15.2&&r[1][3]>15.2,r);
  ok('sync : texte et traductions intacts',r[2]==="aAbBcCdD"&&r[3]===true,r);ok('sync : sans erreur',errs.length===0,errs)}
 // 7. Tableau des clés : aucune clé API dans le code
 const fs=require('fs');for(const f of ['index.html','beta.html']){const t=fs.readFileSync(path.resolve(__dirname,'..',f),'utf8');ok(f+' : aucune clé API en clair',!/AIza[0-9A-Za-z_\-]{30,}/.test(t))}
 {const a=fs.readFileSync(path.resolve(__dirname,'..','index.html'),'utf8'),c=fs.readFileSync(path.resolve(__dirname,'..','beta.html'),'utf8');console.log(a===c?'OK   index.html et beta.html identiques':'WARN index.html et beta.html diffèrent (voir CLAUDE.md : beta peut avoir de l\'avance)')}
 await b.close();console.log(fails?`\n${fails} échec(s)`:'\nTout est OK');process.exit(fails?1:0)})();
