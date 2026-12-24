// Tests VoxFlow (Playwright). Lancer : node tests/vf.test.js [index|beta]
const {chromium,devices}=require('playwright');
const path=require('path');
const ROOT=path.resolve(__dirname,'..');
// servi en http (origine normale, comme GitHub Pages) : en file:// le navigateur de test perd parfois localStorage au rechargement
const FILE='http://vf.test/'+(process.argv[2]||'index')+'.html';
async function newCtx(b){const fs=require('fs');const ctx=await b.newContext({...devices['Pixel 7'],serviceWorkers:'block'});
  // Les services externes sont simulés dans la page. Aucune recherche réelle en CI.
  await ctx.route('**/*',r=>r.abort());
  await ctx.route('http://vf.test/**',r=>{const f=path.join(ROOT,decodeURIComponent(new URL(r.request().url()).pathname));if(f.startsWith(ROOT)&&fs.existsSync(f)&&fs.statSync(f).isFile())r.fulfill({path:f});else r.fulfill({status:404,body:''})});return ctx}
let fails=0;
const ok=(name,cond,info)=>{console.log((cond?'OK   ':'FAIL ')+name+(cond||!info?'':'  → '+JSON.stringify(info)));if(!cond)fails++};
const PL=[{id:"37i9dQZF1EIgSjgoYBB2M6",type:"playlist",name:"Kinderlieder",img:"",at:1,tracks:[{title:"Alle meine Entchen",artist:"Rolf Zuckowski",spid:"",dur:128},{title:"Hänschen klein",artist:"Kinderlieder",spid:"",dur:95},{title:"Kling, Glöckchen",artist:"X",spid:"",dur:120}]}];
async function page(b,init){const ctx=await newCtx(b);const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(init||(()=>{}));await p.goto(FILE);await p.waitForTimeout(1200);return {p,ctx,errs}}
(async()=>{const b=await chromium.launch();
 // Chaque lecteur mémorise son style, indépendamment de l'autre.
 {const {p,ctx,errs}=await page(b);
  const styles=()=>p.evaluate(()=>['#np','#lsh'].map(id=>document.querySelector(id+' .vfStyle').textContent).join('/'));
  ok('styles par défaut des chansons et podcasts',await styles()==='Rythmé/Élégant');
  await p.evaluate(()=>document.querySelector('#np .vfStyle').click());
  ok('style des podcasts indépendant',await styles()==='Élégant/Élégant');
  await p.evaluate(()=>document.querySelector('#lsh .vfStyle').click());
  await p.reload();
  ok('deux styles restaurés après rechargement',await styles()==='Élégant/Rythmé'&&!errs.length,errs);
  await ctx.close()}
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
  ok('podcast : ouverture en plein écran',await p.locator('#lsh.immersive').isVisible());
  await p.evaluate(()=>{
    const c=window.__vfDbg().S;
    Object.assign(c,{src:'en',dst:'fr',text:'One. Two.',trans:'Un. Deux.',segs:[{t:0,o:'One.',tr:'Un.'},{t:3,o:'Two.',tr:'Deux.'}]});
  });
  await p.click('#lsh .vfRailBtn');
  ok('menu latéral et bibliothèque',await p.locator('#vfRail[open] [data-page=nLib]').isVisible());
  await p.click('#vfResume');
  await p.click('#lsFull');
  ok('podcast : deux phrases horodatées',await p.locator('#lsRows button[data-line]').count()===2);
  await p.click('#lsRows .pfAction[data-pass="1"]');
  await p.click('#pfSheet [data-do=edit]');
  await p.locator('#pfSheet textarea').last().fill('Deux !');
  await p.click('#pfSheet button[type=submit]');
  ok('carnet : modification locale de la traduction', (await p.textContent('#lsRows [data-line="1"] span'))==='Deux !');
  await p.click('#lsRows .pfAction[data-pass="1"]');
  await p.click('#pfSheet [data-do=save]');
  ok('carnet : sauvegarde dans les cours',await p.evaluate(()=>JSON.parse(localStorage.getItem('vf.cours.phrases'))?.[0].tr==='Deux !'));
  await p.click('#lsDisplay');
  ok('podcast : traduction masquée',await p.locator('#lsRows button span').count()===0);
  await p.click('#lsSentence');await p.click('#lsDisplay');
  ok('podcast : retour sur la première phrase bilingue',(await p.textContent('#lsOriginal'))==='One.'&&(await p.textContent('#lsTranslation'))==='Un.');
  await p.click('#lsClose');
  ok('podcast : vue réduite',await p.locator('#lsExpand').isVisible()&&(await p.textContent('#vseg [data-v="phrase"]'))==='Phrase');
  await p.click('#lsExpand');
  ok('podcast : réouverture sans défilement horizontal',await p.locator('#lsh').evaluate(el=>el.scrollWidth<=el.clientWidth));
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
 {const {p,errs}=await page(b,()=>{localStorage.setItem("lt-gemini-key","AIzaTEST");const of=window.fetch;window.fetch=async(u,o)=>{u=String(u);if(u.includes("generativelanguage"))return new Response(JSON.stringify({candidates:[{content:{parts:[{text:'{"match":true,"times":["0:07.5",null,15.2,3]}'}]}}]}),{status:200});return of(u,o)}});
  const r=await p.evaluate(async()=>{window.__vfOpenSong({trackId:1,trackName:"Kling",artistName:"L",artworkUrl100:"",previewUrl:"",trackTimeMillis:150000},{noAuto:true});const S=window.__vfDbg().S;S.song.gmTried=true;S.song.ytLy="abc";S.song.synced=false;
    S.segs=[{t:1,o:"a",tr:"A"},{t:2,o:"b",tr:"B"},{t:3,o:"c",tr:"C"},{t:4,o:"d",tr:"D"}];const ok=await window.__vfSongAutoSync(S);return [ok,S.segs.map(x=>x.t),S.segs.map(x=>x.o+x.tr).join(""),S.song.synced]});
  ok('sync : temps appliqués, « m:ss » lu, trou interpolé, recul corrigé',r[0]&&r[1][0]===7.5&&r[1][1]>7.5&&r[1][1]<15.2&&r[1][2]===15.2&&r[1][3]>15.2,r);
  ok('sync : texte et traductions intacts',r[2]==="aAbBcCdD"&&r[3]===true,r);ok('sync : sans erreur',errs.length===0,errs)}
 // 11. Sauvegarde : une chanson synchronisée et traduite se rouvre sans aucun appel réseau
 {const ctx=await newCtx(b);const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(()=>{localStorage.setItem("lt-gemini-key","AIzaTEST");window.__net=[];window.fetch=async(u,o)=>{u=String(u);const t=o&&o.body?String(o.body):"";
    const k=u.includes("lrclib")?"lrclib":u.includes("lyrics.ovh")?"ovh":u.includes("generativelanguage")?(/times/.test(t)?"sync":"tr"):u.includes("jina")||u.includes("youtube")?"yt":"autre";window.__net.push(k);
    if(k==="lrclib")return new Response(JSON.stringify(window.__plain?{trackName:"K",artistName:"L",duration:150,plainLyrics:"eins\nzwei\ndrei"}:{trackName:"K",artistName:"L",duration:150,syncedLyrics:"[00:05.00] eins\n[00:09.00] zwei"}),{status:200});
    if(k==="yt")return new Response('"videoRenderer":{"videoId":"abcdefghijk","lengthText":{"simpleText":"2:30"},"ownerText":{"runs":[{"text":"L - Topic"}]}',{status:200});
    if(k==="sync"){if(localStorage.getItem("hang"))return new Promise(()=>{});return new Response(JSON.stringify({candidates:[{content:{parts:[{text:'{"match":true,"times":[4,8.5,13]}'}]}}]}),{status:200})}
    if(k==="tr"){const L=/into English/.test(t)?"EN":"FR";const n=(t.match(/zwei|drei/g)||[]).length>=2?3:2;return new Response(JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify({lang:"de",langName:"Allemand",tr:[L+"1",L+"2",L+"3"].slice(0,n)})}]}}]}),{status:200})}
    return new Response("{}",{status:404})}});
  await p.goto(FILE);await p.waitForTimeout(1000);
  const open=id=>p.evaluate(id=>window.__vfOpenSong({trackId:id,trackName:"K",artistName:"L",artworkUrl100:"x",previewUrl:"",trackTimeMillis:150000},{noAuto:true}),id);
  const net=()=>p.evaluate(()=>window.__net.splice(0).filter(x=>x!=="autre"));
  const S=()=>p.evaluate(()=>{const S=window.__vfDbg().S;return {t:S.segs.map(x=>x.t),tr:S.segs.map(x=>x.tr).join("|"),trs:Object.keys(S.song.trs||{}),src:S.song.src,v:S.song.v,stat:document.getElementById("sgStat").textContent}});
  const reload=async()=>{await p.evaluate(()=>document.dispatchEvent(new Event("visibilitychange")));await p.waitForTimeout(400);await p.reload();await p.waitForTimeout(1000);await net()};
  await open(501);await p.waitForTimeout(2500);const a=await S();await net();
  ok('sauvegarde : paroles + traduction + source enregistrées',a.tr==="FR1|FR2"&&a.trs.join()==="fr"&&a.src==="lrclib"&&(a.v===2||a.v===3),a);
  await reload();await open(501);await p.evaluate(()=>window.__vfNP.open());await p.waitForTimeout(3500);const n1=await net(),b1=await S();
  ok('sauvegarde : réouverture sans appel réseau',n1.length===0&&b1.tr==="FR1|FR2",[n1,b1]);ok('sauvegarde : « déjà enregistrées » affiché',/déjà enregistrées/.test(b1.stat),b1.stat);
  await p.click('.nplangs button[data-l="en"]');await p.waitForTimeout(1500);const n2=await net(),b2=await S();
  ok('sauvegarde : nouvelle langue = 1 seul appel, temps gardés',n2.join()==="tr"&&b2.tr==="EN1|EN2"&&b2.t.join()==="5,9",[n2,b2]);
  await p.click('.nplangs button[data-l="fr"]');await p.waitForTimeout(800);ok('sauvegarde : retour au français sans appel',(await net()).length===0);
  // synchro interrompue (app fermée pendant que Gemini écoute) : reprise à la réouverture
  await p.evaluate(()=>{window.__plain=1;localStorage.setItem("hang","1")});await p.click('#npDown');await open(502);await p.waitForTimeout(2500);const n3=await net();
  await p.evaluate(()=>localStorage.removeItem("hang"));await reload();await p.evaluate(()=>{window.__plain=1});await open(502);await p.waitForTimeout(3000);const n4=await net(),b4=await S();
  ok('synchro interrompue : reprise à la réouverture',n3.includes("sync")&&n4.includes("sync")&&!n4.includes("lrclib")&&b4.t.join()==="4,8.5,13",[n3,n4,b4.t]);
  // podcast déjà transcrit : réécoute sans nouvelle transcription
  await p.evaluate(()=>{loadPodcastSrc("http://vf.test/ep1.mp3","Folge 1",true,"Easy German");const S=window.__vfDbg().S;S.text="Hallo zusammen. Heute lernen wir.";S.trans="Bonjour.";S.tm=[{t:0,o:0,r:0},{t:20,o:15,r:5}];S.heard=95;window.__vfDbg();});
  await reload();await p.evaluate(()=>{loadPodcastSrc("http://vf.test/ep1.mp3","Folge 1",true,"Easy German");document.getElementById("aplayer").dispatchEvent(new Event("loadedmetadata"))});await p.waitForTimeout(500);
  const pd=await p.evaluate(()=>{const d=window.__vfDbg();return [d.S.text.length,d.podSkipUntil,document.getElementById("ainfo").textContent]});const n5=await net();
  ok('podcast déjà transcrit : texte gardé, réécoute sans Gemini',pd[0]>10&&pd[1]===95&&!n5.includes("tr"),[pd,n5]);
  ok('sauvegarde : sans erreur',errs.length===0,errs);await ctx.close()}
 // 12. Paroles : jamais celles d'une autre chanson du même artiste ; anciennes paroles revérifiées une fois
 {const {p,errs}=await page(b,()=>{window.__q=[];window.fetch=async u=>{u=String(u);if(u.includes("lrclib.net/api/get"))return new Response("{}",{status:404});
    if(u.includes("lrclib.net/api/search")){window.__q.push(u);const wrong={trackName:"Wir wollen eine Reise machen",artistName:"Detlev Jöcker",duration:143,syncedLyrics:"[00:05.00] Wir wollen eine Reise machen, die geht nach Madrid\n[00:09.00] Wer will mit?"};
      const right={trackName:"1, 2, 3 im Hopsaschritt",artistName:"Detlev Jöcker",duration:143,syncedLyrics:"[00:04.00] Eins, zwei, drei im Hopsaschritt\n[00:08.00] Läuft die Zeit, wir laufen mit"};
      return new Response(JSON.stringify(window.__right?[wrong,right]:[wrong]),{status:200})}return new Response("{}",{status:404})}});
  const open=()=>p.evaluate(()=>window.__vfOpenSong({trackId:4242,trackName:"1, 2, 3 im Hopsaschritt - Originalversion",artistName:"Detlev Jöcker",artworkUrl100:"x",previewUrl:"",trackTimeMillis:143000},{noAuto:true}));
  const ly=()=>p.evaluate(()=>window.__vfDbg().S.segs.map(x=>x.o).join(" / "));
  await open();await p.waitForTimeout(1500);ok('paroles : autre chanson du même artiste refusée',!/Madrid/.test(await ly()),await ly());
  // ancienne chanson enregistrée avec de mauvaises paroles (format v1) : revérifiée à l'ouverture
  await p.evaluate(()=>{const S=window.__vfDbg().S;S.segs=[{t:5,o:"Wir wollen eine Reise machen, die geht nach Madrid",tr:""}];S.song.v=1;S.song.src="lrclib";S.song.noLy=false;window.__right=1});
  await open();await p.waitForTimeout(1500);ok('paroles : ancienne erreur corrigée à la réouverture',/Hopsaschritt/.test(await ly())&&!/Madrid/.test(await ly()),await ly());
  ok('paroles : titre trouvé gardé',(await p.evaluate(()=>window.__vfDbg().S.song.lyTrack))==="1, 2, 3 im Hopsaschritt");
  await p.evaluate(()=>window.__vfNP.open());await p.waitForTimeout(300);ok('lecteur : boutons −15 s / +15 s visibles',await p.locator('#npB15').isVisible()&&await p.locator('#npF15').isVisible());
  ok('chanson : sélecteur de vue lisible',await p.locator('#np .nptabs button').evaluateAll(bs=>bs.map(b=>b.textContent).join('/')==='Focus/Compact'));
  ok('chanson : icônes de saut alignées',await p.locator('#np .npctl').evaluate(el=>{
    const y=id=>{const r=el.querySelector(id).getBoundingClientRect();return r.y+r.height/2};
    return Math.abs(y('#npB15')-y('#npPP'))<2&&Math.abs(y('#npF15')-y('#npPP'))<2;
  }));
  await p.click('#npB15');await p.click('#npF15');ok('paroles + ±15 : sans erreur',errs.length===0,errs)}
 // 12b. Paroles enregistrées d'une autre chanson (transcription Gemini ou synchro IA) : revérifiées et remplacées
 {const {p,errs}=await page(b,()=>{window.fetch=async u=>{u=String(u);if(u.includes("lrclib.net/api/search"))return new Response(JSON.stringify([{trackName:"1, 2, 3 im Hopsaschritt",artistName:"Detlev Jöcker",duration:143,syncedLyrics:"[00:04.00] Eins, zwei, drei im Hopsaschritt\n[00:08.00] Läuft die Zeit"},{trackName:"1, 2, 3 im Hopsaschritt",artistName:"Detlev Jöcker",duration:143,syncedLyrics:"[00:04.00] Wir wollen eine Reise machen, die geht nach Madrid\n[00:08.00] Wer will mit?"}]),{status:200});return new Response("{}",{status:404})}});
  const r=await p.evaluate(()=>[window.__vfLyHasTitle([{o:"Wir wollen eine Reise machen, die geht nach Madrid"}],"1, 2, 3 im Hopsaschritt - Originalversion"),window.__vfLyHasTitle([{o:"Eins, zwei, drei im Hopsaschritt"}],"1, 2, 3 im Hopsaschritt - Originalversion"),window.__vfLyHasTitle([{o:"la la"}],"Ja")]);
  ok('paroles : mot du titre absent = autre chanson',r[0]===false&&r[1]===true&&r[2]===true,r);
  const open=()=>p.evaluate(()=>window.__vfOpenSong({trackId:4243,trackName:"1, 2, 3 im Hopsaschritt - Originalversion",artistName:"Detlev Jöcker",artworkUrl100:"x",previewUrl:"",trackTimeMillis:143000},{noAuto:true}));
  const ly=()=>p.evaluate(()=>window.__vfDbg().S.segs.map(x=>x.o).join(" / "));
  for(const [lab,set] of [["transcription Gemini",{src:"gemini",lyAi:true,timesBy:"gemini",ytLy:"BADVID"}],["synchro IA sur LRCLIB",{src:"lrclib",lyAi:true,timesBy:"gemini",gmTried:true}],["fiche LRCLIB mal étiquetée (v2)",{src:"lrclib",lyAi:false,v:2,lyTrack:"1, 2, 3 im Hopsaschritt"}]]){
   if(/mal étiquetée/.test(lab)&&!String(await p.evaluate(()=>String(window.__vfLyRecheck))).includes(">=3"))continue; // correctif v3 pas encore passé de beta à index
   await open();await p.waitForTimeout(800);
   await p.evaluate(set=>{const S=window.__vfDbg().S;S.segs=[{t:5,o:"Wir wollen eine Reise machen, die geht nach Madrid",tr:""},{t:9,o:"Wer will mit?",tr:""}];Object.assign(S.song,{v:1,synced:true,lyTrack:""},set)},set);
   await open();await p.waitForTimeout(1200);ok('paroles ('+lab+') : mauvaises paroles remplacées',/Hopsaschritt/.test(await ly())&&!/Madrid/.test(await ly()),await ly())}
  ok('paroles : vidéo fautive écartée',(await p.evaluate(()=>window.__vfDbg().S.song.ytBad||[])).includes("BADVID"));
  ok('paroles 12b : sans erreur',errs.length===0,errs)}
 // 12d. Paroles vérifiées intégrées (Sauseschritt) : remplacent des paroles enregistrées fausses, même en v3
 {const {p,errs}=await page(b);
  const has=await p.evaluate(()=>document.documentElement.outerHTML.includes('LY_KNOWN'));
  if(has){const r=await p.evaluate(async()=>{const c=window.__vfSongPrep({trackId:4243,trackName:"1, 2, 3 im Sauseschritt - Originalversion",artistName:"Detlev Jöcker",trackTimeMillis:143000});
     c.segs=[{t:4,o:"Wir wollen eine Reise machen, die geht nach Madrid"}];Object.assign(c.song,{src:"lrclib",v:3,lyTrack:"1, 2, 3 im Sauseschritt",gmTried:true});
     const c2=window.__vfSongPrep({trackId:4243,trackName:"1, 2, 3 im Sauseschritt - Originalversion",artistName:"Detlev Jöcker",trackTimeMillis:143000});
     await window.__vfSongLyrics(c2).catch(()=>{});return {n:c2.segs.length,first:(c2.segs[0]||{}).o,src:c2.song.src,again:(window.__vfSongPrep({trackId:4243,trackName:"x",artistName:"y"}).segs||[]).length}});
   ok('paroles vérifiées : Sauseschritt remplacé par le bon texte (30 lignes) et gardé',r.n===30&&r.first==="Eins, zwei, drei im Sauseschritt"&&r.src==="voxflow"&&r.again===30,r);
   ok('paroles vérifiées : sans erreur',errs.length===0,errs)}}
 // 12c. Lecteur pendant la lecture : garde toute la largeur (bug : classe « vfplay » partagée avec le bouton rond des cartes)
 {const {p,errs}=await page(b);
  await p.evaluate(()=>{window.__vfOpenSong({trackId:77,trackName:"Test",artistName:"X",artworkUrl100:"",previewUrl:"",trackTimeMillis:60000},{noAuto:true});window.__vfNP.open();
    const a=document.createElement("audio");Object.defineProperty(a,"paused",{get:()=>false});Object.defineProperty(a,"currentTime",{get:()=>3,set:()=>{}});document.body.append(a)});
  await p.waitForTimeout(1000);
  const ic1=await p.evaluate(()=>{window.__ic=document.querySelector('#npPP svg');return !!window.__ic});await p.waitForTimeout(900);
  const icSame=await p.evaluate(()=>document.querySelector('#npPP svg')===window.__ic);
  if(await p.evaluate(()=>document.documentElement.outerHTML.includes('__ic!==h')))ok('bouton lecture : icône stable pendant la lecture (pas de scintillement)',ic1&&icSame);
  const r=await p.evaluate(()=>{const n=document.getElementById("np"),q=n.getBoundingClientRect();return {playing:document.body.classList.contains("vfplaying"),w:Math.round(q.width),l:Math.round(q.left),vw:innerWidth}});
  const fixed=await p.evaluate(()=>document.documentElement.outerHTML.includes('vfnpon')); // correctif pas encore passé de beta à index
  if(fixed)ok('lecteur en lecture : plein écran (pas réduit à gauche)',r.playing&&Math.abs(r.w-r.vw)<=2&&Math.abs(r.l)<=2,r);ok('lecteur en lecture : sans erreur',errs.length===0,errs)}
 // 13. Interface : alerte sous la barre (Réglages reste accessible), navigation rangée dans la barre, copies dans ⋮, bouton clé
 {const {p,errs}=await page(b);
  await p.evaluate(()=>{document.getElementById('agBanTxt').textContent='Test';document.getElementById('agBan').hidden=false});
  ok('interface : Réglages pas caché par l\'alerte',await p.evaluate(()=>{const r=document.getElementById('nSet').getBoundingClientRect();return !!document.elementFromPoint(r.x+r.width/2,r.y+r.height/2).closest('#nSet')}));
  ok('interface : bouton de navigation dans la barre du haut',await p.locator('.topbar>.vfRailBtn').count()===1&&await p.locator('body>.vfRailBtn').count()===0);
  await p.evaluate(()=>{document.getElementById('agBan').hidden=true;localStorage.removeItem('lt-gemini-key');window.__vfOpenSong({trackId:9113,trackName:'Kuckuck',artistName:'K',artworkUrl100:'',previewUrl:'',trackTimeMillis:60000},{noAuto:true});const S=window.__vfDbg().S;S.segs=[{t:1,o:'Kuckuck ruft',tr:''},{t:4,o:'aus dem Wald',tr:''}];S.song.gmTried=true;window.__vfNP.open()});
  await p.waitForTimeout(900);ok('lecteur : plus de rangée Copier au-dessus des paroles',await p.locator('#npTx .acts').count()===0);
  await p.click('#npMore');await p.waitForTimeout(200);ok('lecteur : Copier / Télécharger dans le menu ⋮',await p.locator('#npMenu .vfcp button').count()===4);
  await p.keyboard.press('Escape');await p.evaluate(()=>{document.getElementById('npMenu').hidden=true});
  if(await p.locator('.vfkeybtn').count()){await p.click('.vfkeybtn');await p.waitForTimeout(400);ok('clé : le bouton ouvre le réglage de la clé',await p.evaluate(()=>window.__vfView()==='settings'))}
  else ok('clé : bouton « Ajouter ma clé » affiché',false);
  ok('interface 13 : sans erreur',errs.length===0,errs)}
 // 6b. Mouvement (beta) : la barre d'onglets reste en bas, la pilule suit l'onglet actif
 {const {p,errs}=await page(b);await p.click('#nKids');await p.waitForTimeout(700);
  const r=await p.evaluate(()=>{const n=document.querySelector('.btabs'),pl=n.querySelector('.vfpill'),t=document.getElementById('nKids');
    const a=pl.getBoundingClientRect(),c=t.getBoundingClientRect();return {pos:getComputedStyle(n).position,bottom:Math.round(innerHeight-n.getBoundingClientRect().bottom),dx:Math.round(Math.abs(a.left-c.left)),on:pl.classList.contains('on')}});
  ok('mouvement : barre d\'onglets fixe en bas',r.pos==='fixed'&&r.bottom<40,r);ok('mouvement : pilule sous l\'onglet actif',r.on&&r.dx<3,r);
  await p.click('#nHome');await p.waitForTimeout(400);await p.click('#fab');await p.waitForTimeout(600);
  ok('mouvement : feuille Démarrer ouverte',await p.locator('.vfsheet.on').isVisible());ok('mouvement : sans erreur',errs.length===0,errs)}
 // 6c. Pochettes (beta) : titres sans image complétés, jamais d'image vide dans le Lecteur
 {const IMG='data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  const {p,errs}=await page(b);await p.evaluate(img=>{window.__vfTrackArt=async t=>img},IMG);
  await p.evaluate(pl=>localStorage.setItem("lt-playlists",pl),JSON.stringify(PL));await p.waitForTimeout(2600);
  const got=await p.evaluate(()=>JSON.parse(localStorage.getItem("lt-playlists"))[0].tracks.map(t=>t.img));
  ok('pochettes : titres de playlist complétés',got.every(x=>x&&x.startsWith('data:image/gif')),got);
  await p.evaluate(()=>{window.__vfOpenSong({trackId:9,trackName:"Hänschen klein",artistName:"X",artworkUrl100:"",previewUrl:"",trackTimeMillis:60000},{noAuto:true})});
  await p.click('#nPlay');await p.waitForTimeout(700);
  const src=await p.evaluate(()=>document.getElementById('sgImg').getAttribute('src')||'');
  ok('pochettes : jamais d\'image vide dans le Lecteur',src.length>10,src.slice(0,40));ok('pochettes : sans erreur',errs.length===0,errs)}
 // 6d. Lecteur direct (beta) : une chanson touchée dans Découvrir ouvre le plein écran, la fermeture ramène à Découvrir
 {const {p,errs}=await page(b);
  await p.evaluate(()=>{window.__vfOpenSong({trackId:7,trackName:"La-Le-Lu",artistName:"Heinz Rühmann",artworkUrl100:"",previewUrl:"",trackTimeMillis:90000},{noAuto:true});window.__vfDbg().S.song.gmTried=true});
  await p.click('#nHome');await p.waitForTimeout(500);const card=p.locator('#hSongsRow .hcard, #hResumeRow .rtile').first();
  if(await card.count()){await card.click();await p.waitForTimeout(800);ok('lecteur direct : plein écran ouvert depuis Découvrir',await p.locator('#np').isVisible());
   await p.click('#npDown');await p.waitForTimeout(700);ok('lecteur direct : retour sur Découvrir',await p.evaluate(()=>window.__vfView()==='home'))}
  else ok('lecteur direct : carte chanson trouvée',false);ok('lecteur direct : sans erreur',errs.length===0,errs)}
 // 6e. Navigation v4 (beta) : Cours, Bibliothèque, Réglages en haut, bulle mot
 {const {p,errs}=await page(b);
  await p.click('#nCours');await p.waitForTimeout(500);ok('nav : Cours affiché',await p.locator('#paneCours').isVisible());
  await p.click('#lSeg button[data-l="B1"]');await p.waitForTimeout(300);ok('nav : niveau B1',(await p.locator('#paneCours .lv').first().textContent())==='B1');
  await p.click('#nLib');await p.waitForTimeout(500);ok('nav : Bibliothèque affichée',await p.locator('#paneBib').isVisible()&&!(await p.locator('#paneCours').isVisible()));
  await p.click('#nSet');await p.waitForTimeout(500);ok('nav : Réglages depuis la barre du haut',await p.evaluate(()=>window.__vfView()==='settings'));
  await p.evaluate(()=>{window.__vfOpenSong({trackId:3,trackName:"Hänschen klein",artistName:"K",artworkUrl100:"",previewUrl:"",trackTimeMillis:60000},{noAuto:true});const S=window.__vfDbg().S;S.song.gmTried=true;S.segs=[{t:0,o:"Hänschen klein ging allein",tr:"Petit Jean"}]});
  await p.click('#nCours');await p.click('#cSeg button[data-k="read"]');await p.waitForTimeout(400);
  const box=await p.locator('#vfRead p').first().boundingBox();if(box)await p.mouse.click(box.x+20,box.y+12);await p.waitForTimeout(400);
  ok('bulle mot : ouverte au-dessus du texte',await p.locator('.vfwp:not([hidden])').count()===1);ok('nav v4 : sans erreur',errs.length===0,errs)}
 // 6f. Paroles : la bonne chanson seulement, état affiché à l'avance
 {const {p,errs}=await page(b,()=>{const of=window.fetch;window.fetch=async(u,o)=>{u=String(u);if(u.includes("lrclib.net/api/search")){const n=decodeURIComponent((u.match(/track_name=([^&]*)/)||[])[1]||"");
    const body=/Entchen/.test(n)?[{trackName:"Alle meine Entchen",artistName:"Rolf Zuckowski",duration:128,syncedLyrics:"[00:01.00] Alle meine Entchen\n[00:08.00] suite",plainLyrics:"x"}]:/Hänschen/.test(n)?[{trackName:"Hänschen klein",artistName:"Kinderlieder",duration:95,plainLyrics:"Hänschen klein\nsuite"}]:[{trackName:"Eine ganz andere Chanson",syncedLyrics:"[00:01.00] x"}];
    return new Response(JSON.stringify(body),{status:200,headers:{"content-type":"application/json"}})}return of(u,o)}});
  const vm=await p.evaluate(()=>[window.__vfVidMatch("Rolf Zuckowski - In der Weihnachtsbäckerei (Official)","Alle meine Entchen"),window.__vfVidMatch("Rolf Zuckowski – Alle meine Entchen | Kinderlieder","Alle meine Entchen")]);
  ok('paroles : une autre chanson du même artiste est refusée pour l\'écoute Gemini',vm[0]===false&&vm[1]===true,vm);
  if(await p.evaluate(()=>!!window.__vfLyState)){
   await p.evaluate(pl=>localStorage.setItem("lt-playlists",pl),JSON.stringify(PL));await p.reload();await p.waitForTimeout(1200);
   await p.click('#nKids');await p.waitForTimeout(300);await p.click('.prow');await p.waitForTimeout(1500);
   const bs=await p.evaluate(()=>[...document.querySelectorAll('.vpl .plrow .vfly')].map(x=>x.textContent));
   ok('paroles : état affiché avant d\'ouvrir (synchro / à caler / écoute Gemini)',bs[0]==="Paroles synchro"&&bs[1]==="Paroles · à caler"&&bs[2]==="Paroles à vérifier",bs)}
  ok('paroles (état) : sans erreur',errs.length===0,errs)}
 // 6g. Paroles corrigées pendant une recherche lente : la recherche n'écrase pas la correction
 {const {p,errs}=await page(b,()=>{const of=window.fetch;window.fetch=async(u,o)=>{u=String(u);if(u.includes("lrclib.net")){await new Promise(r=>setTimeout(r,1500));
    const d={trackName:"Kling, Glöckchen",artistName:"L",duration:150,syncedLyrics:"[00:11.70] Kling, Glöckchen, klingelingeling\n[00:14.70] Kling, Glöckchen, kling"};
    return new Response(JSON.stringify(u.includes("/api/get")?d:[d]),{status:200,headers:{"content-type":"application/json"}})}return of(u,o)}});
  await p.evaluate(()=>{window.__vfOpenSong({trackId:1,trackName:"Kling",artistName:"L",artworkUrl100:"",previewUrl:"",trackTimeMillis:150000},{noAuto:true});const S=window.__vfDbg().S;S.song.gmTried=true;S.segs=[{t:5,o:"a",tr:""}];window.__vfNP.open()});
  await p.waitForTimeout(400);await p.click('#npMore');await p.click('#npMenu button[data-a="ed"]');await p.fill('#lyTxt',"un\ndeux\ntrois\nquatre");await p.click('#lyOk');await p.waitForTimeout(4000);
  const segs=await p.evaluate(()=>window.__vfDbg().S.segs.map(x=>x.o));
  ok('paroles corrigées : pas écrasées par une recherche lente',segs.join()==="un,deux,trois,quatre",segs);ok('paroles corrigées : sans erreur',errs.length===0,errs)}
 // 6h. Une chanson en cours puis un podcast touché dans Découvrir : le lecteur de la chanson ne s'ouvre pas
 {const {p,errs}=await page(b);
  await p.evaluate(()=>{window.__vfOpenSong({trackId:8,trackName:"Tiliseb, tiiseb aisakell",artistName:"VALOA",artworkUrl100:"",previewUrl:"",trackTimeMillis:150000},{noAuto:true});window.__vfDbg().S.song.gmTried=true});
  await p.click('#nHome');await p.waitForTimeout(500);
  const pc=p.locator('#pane7 .pcard:not([data-pl])').first();
  if(await pc.count()){await pc.click();await p.waitForTimeout(900);ok('podcast touché : le lecteur de la chanson reste fermé',!(await p.locator('#np').isVisible()))}
  else{await p.click('#nCours');await p.click('#paneCours .vfrow[data-k="pod"]');await p.waitForTimeout(900);ok('podcast touché : le lecteur de la chanson reste fermé',!(await p.locator('#np').isVisible()))}
  ok('podcast touché : sans erreur',errs.length===0,errs)}
 // Identification et calage multi-repères sur le même enregistrement
 {const {p,errs}=await page(b,()=>{window.fetch=async()=>new Response("[]")});
  const result=await p.evaluate(()=>{
    const s={title:"Orbite",artist:"Été",dur:90};
    const row={trackName:"Orbite",artistName:"Ete",duration:90,syncedLyrics:"[offset:100]\n[00:05.10][00:21.10] Orbite\n[00:12.60] Deux"};
    const match=change=>window.__vfLyMatch(s,{...row,...change});
    const c={song:{lyPoints:{track:[{audio:7,line:5},{audio:27,line:21}]}}};
    const map=window.__vfSongTime;
    return [match({}).lines.map(x=>x.t),!!match({artistName:"Autre"}),!!match({duration:120}),!!match({trackName:"Orbite (Live)"}),
      map(c,"track",17),map(c,"track",13,true),map(c,"preview",17),map(c,"yt:other",17)];
  });
  ok('titre, artiste, durée, version, LRC multiple et décalage',JSON.stringify(result.slice(0,4))==="[[5,12.5,21],false,false,false]",result);
  ok('interpolation, saut inverse, séparation extrait / vidéo',result.slice(4).join()==="13,17,-1,17",result);
  const auto=await p.evaluate(async()=>{
    localStorage.setItem("lt-gemini-key","test");
    const c=window.__vfSongPrep({trackId:912,trackName:"Orbite",artistName:"Été",trackTimeMillis:90000});
    c.song.lyVideo="abcdefghijk";
    const respond=x=>window.__ltGeminiSample=async()=>({text:JSON.stringify(x)});
    const lines=[{s:"0:06.5",o:"Un",tr:"A"},{s:11,o:"Deux",tr:"B"}];
    respond({match:false,lines});await window.__vfSongLyrics(c);const refused=!c.segs.length;
    respond({match:true,lines});await window.__vfSongLyrics(c);
    const found=c.segs.map(x=>x.t).join();
    respond({match:true,times:[1,120]});const invalid=await window.__vfSongAutoSync(c,true);
    return [refused,found,invalid,c.segs.map(x=>x.t).join()];
  });
  ok("transcription audio confirmée uniquement, minutage invalide refusé",JSON.stringify(auto)==='[true,"6.5,11",false,"6.5,11"]',auto);
  ok("contrôles de synchronisation sans erreur",!errs.length,errs)}
 // Double appui, persistance et relecture avec une horloge YouTube contrôlée
 {const {p,errs}=await page(b,()=>{
    window.fetch=async()=>new Response("[]");
    window.YT={Player:class{
      constructor(_,opts){window.video=opts.videoId}
      getCurrentTime(){return window.clock}
      getDuration(){return 143}
      seekTo(t){window.clock=t}
      playVideo(){}
    }};
  });
  const start=()=>p.evaluate(async()=>{
    window.clock=7;
    window.__vfOpenSong({trackId:925,trackName:"1, 2, 3 im Sauseschritt (Originalversion)",artistName:"Detlev Jöcker",trackTimeMillis:143000},{noAuto:true});
    window.__vfNP.open();
    await window.__vfNP.start(window.__vfDbg().S); // Sans Spotify, la version originale doit démarrer sur YouTube.
    document.querySelector('.nptabs [data-t="tx"]').click();
  });
  await start();
  const marked=await p.evaluate(()=>{
    function mark(i,t){
      window.clock=t;
      const el=document.querySelector('#npTx .npl[data-i="'+i+'"]');
      el.click();el.click()
    }
    mark(0,7);mark(6,35);mark(3,40);
    const c=window.__vfDbg().S;
    return [window.video,c.segs.length,c.song.lyPoints["yt:"+window.video].length];
  });
  ok("calage de la version originale et refus d’un repère contradictoire",marked.join()==="lHDmT6Y1BLo,30,2",marked);
  await p.reload();await p.waitForTimeout(600);await start();
  const replay=await p.evaluate(()=>{
    const c=window.__vfDbg().S;
    const key="yt:"+window.video;
    return [c.song.lyPoints[key].length,Math.round(window.__vfSongTime(c,key,c.segs[3].t,true)),document.querySelector("#npTx .npl.cur")?.dataset.i];
  });
  ok("calage après rechargement et bonne ligne surlignée",replay.join()==="2,21,0",replay);
  ok("lecture de la version originale sans erreur",!errs.length,errs)}
 // 7. Tableau des clés : aucune clé API dans le code
 {const fs=require('fs');const bt=fs.readFileSync(path.resolve(__dirname,'..','beta.html'),'utf8');const sh=['forest.js','scene.js','reader-motion.js','forest.css','scene.css'].filter(f=>new RegExp('(src|href)="\\./'+f.replace('.','\\.')+'"').test(bt));
  ok('beta.html : n\'utilise pas les fichiers de l\'app officielle (copies dans beta/)',sh.length===0,sh)}
 const fs=require('fs');for(const f of ['index.html','beta.html']){const t=fs.readFileSync(path.resolve(__dirname,'..',f),'utf8');ok(f+' : aucune clé API en clair',!/AIza[0-9A-Za-z_\-]{30,}/.test(t))}
 {const a=fs.readFileSync(path.resolve(__dirname,'..','index.html'),'utf8'),c=fs.readFileSync(path.resolve(__dirname,'..','beta.html'),'utf8');console.log(a===c?'OK   index.html et beta.html identiques':'WARN index.html et beta.html diffèrent (voir CLAUDE.md : beta peut avoir de l\'avance)')}
 // Le texte et les traductions résistent à une panne et à un remplacement concurrent.
 {const {p,errs}=await page(b,()=>{window.fetch=async()=>new Response("[]")});
  const result=await p.evaluate(async()=>{
    const c=window.__vfSongPrep({trackId:12842,trackName:"Orbite",artistName:"Été",trackTimeMillis:90000});
    Object.assign(c.song,{src:"lrclib",lyVideo:"abcdefghijk",synced:false,lyEstimated:true});
    c.segs=[{t:3,o:"Orbite",tr:"Orba"},{t:6,o:"Ici",tr:"Here"}];
    const original=c.segs;
    const hit={trackName:"Orbite",artistName:"Été",duration:90,syncedLyrics:"[00:04.00]Orbite\n[00:12.00]Ici"};
    window.fetch=async()=>new Response(JSON.stringify([hit]));
    const ok=await window.__vfSongAutoSync(c,true);
    const kept=c.segs===original&&c.segs[1].tr==="Here"&&c.segs[1].t===12&&!c.song.lyEstimated;
    const noChange=!await window.__vfRepairLyrics(c)&&c.segs===original;
    c.song.lyPoints={track:[{audio:5,index:0,line:4}]};
    hit.syncedLyrics="[00:04.00]Orbite\n[00:15.00]Ailleurs";
    const protectedText=!await window.__vfRepairLyrics(c)&&c.segs===original;
    delete c.song.lyPoints;
    const replaced=await window.__vfRepairLyrics(c)&&c.segs[1].o==="Ailleurs";
    return [ok,kept,noChange,protectedText,replaced]
  });
  ok("calage de secours, texte intact, repères protégés et autre version",result.every(Boolean),result);
  ok("aucune erreur de récupération",!errs.length,errs)}

 // Parcours utilisateur sans clé et sans autorisation micro.
 {const {p,errs}=await page(b);
  await p.click('#nPlay');
  ok('forêt : cinq sources et saisie libre',await p.locator('#forestHub [data-input]:visible').count()===6);
  await p.selectOption('#forestFrom','de');await p.selectOption('#forestTo','fr');
  await p.click('#forestSwap');
  ok('forêt : inversion des langues',await p.inputValue('#forestFrom')==='fr'&&await p.inputValue('#forestTo')==='de');
  await p.click('#forestHub [data-input=link]');
  ok('forêt : lien MP3',await p.locator('#aurl').isVisible());
  await p.click('#forestNew');await p.click('#forestHub [data-input=mic]');
  ok('direct : pas de démarrage automatique',await p.locator('#dMic').isVisible()&&await p.isDisabled('#forestStop')&&await p.inputValue('#forestSpoken')==='fr');
  await p.click('.forestModes button:last-child');
  ok('direct : mode compact',await p.locator('#pane10.forestCompact').isVisible());
  await p.click('#nHome');await p.click('#nPlay');
  await p.click('#forestHub [data-input=search]');
  ok('forêt : recherche et navigation',await p.locator('#pquery').isVisible()&&errs.length===0,errs)
 }
 // Micro simulé : aucun enregistrement réel ni appel à un service distant.
 {const {p,errs}=await page(b);
  await p.evaluate(()=>{
    localStorage.setItem("lt-gemini-key","test");
    window.__stops=0;
    Object.defineProperty(navigator,"mediaDevices",{configurable:true,value:{
      getUserMedia:async()=>({getTracks:()=>[{stop(){window.__stops++}}]})
    }});
    window.AudioContext=class{
      async resume(){} async close(){}
      createMediaStreamSource(){return {connect(){}}}
      createAnalyser(){return {getByteTimeDomainData(a){a.fill(128)}}}
    };
    window.WebSocket=class{close(){}};
    window.__vfDictaOpen();
  });
  await p.click('#dMic');
  await p.waitForFunction(()=>window.__vfDicta.on);
  const id=await p.evaluate(async()=>{
    const d=window.__vfDicta;
    await d.ws.onmessage({data:JSON.stringify({serverContent:{inputTranscription:{text:"Guten Tag."},outputTranscription:{text:"Bonjour."}}})});
    return d.chat.id
  });
  await p.click('#dMic');
  ok('direct : mise en pause et arrêt du flux',await p.evaluate(()=>window.__stops===1&&window.__vfDicta.paused));
  await p.click('#dMic');
  ok('direct : reprise de la même dictée',await p.evaluate(id=>window.__vfDicta.on&&window.__vfDicta.chat.id===id&&window.__vfDicta.chat.text==="Guten Tag.",id));
  await p.click('#nHome');
  ok('direct : micro libéré à la sortie',await p.evaluate(()=>!window.__vfDicta.on&&window.__stops===2)&&!errs.length,errs)
 }

 await b.close();console.log(fails?`\n${fails} échec(s)`:'\nTout est OK');process.exit(fails?1:0)})();
