(()=>{
"use strict";
const $=id=>document.getElementById(id),api=window.__forestPort,body=document.body;
if(!api)return;
const paths={
 search:"M18 10A8 8 0 1 1 2 10A8 8 0 1 1 18 10M16 16L22 22",
 plus:"M12 4V20M4 12H20",mark:"M5 21V5Q5 3 7 3H17Q19 3 19 5V21L12 16Z",
 stop:"M5 5H19V19H5Z",pause:"M8 5V19M16 5V19",play:"M6 3L20 12L6 21Z",
 sliders:"M3 7H7M11 7H21M3 17H14M18 17H21M11 7A2 2 0 1 1 7 7A2 2 0 1 1 11 7M18 17A2 2 0 1 1 14 17A2 2 0 1 1 18 17"
};
Object.assign(paths,{
 side:'M5 4H19Q22 4 22 7V17Q22 20 19 20H5Q2 20 2 17V7Q2 4 5 4ZM9 4V20M5 9H6M5 12H6',
 video:'M5 5H19Q22 5 22 9V15Q22 19 19 19H5Q2 19 2 15V9Q2 5 5 5ZM10 9L15 12L10 15Z',
 link:'M10 13Q7 10 11 6L14 3Q17 0 20.5 3.5T20 10L17 13M14 11Q17 14 13 18L10 21Q7 24 3.5 20.5T4 14L7 11',
 file:'M2 19V5Q2 3 4 3H9L12 6H20Q22 6 22 8V18Q22 20 20 20H4Q2 20 2 18ZM3 10H21',
 mic:'M8 5A4 4 0 0 1 16 5V10A4 4 0 0 1 8 10ZM4 10A8 8 0 0 0 20 10M12 18V22M8 22H16',
 swap:'M3 8H21L17 4M21 16H3L7 20',
 write:'M4 20L5 15L17 3Q18 2 19 3L21 5Q22 6 21 7L9 19ZM14 6L18 10',
 up:'M12 21V4M5 11L12 4L19 11',
 copy:'M5 16H4Q2 16 2 14V4Q2 2 4 2H14Q16 2 16 4V5M8 10Q8 8 10 8H20Q22 8 22 10V20Q22 22 20 22H10Q8 22 8 20Z',
 retry:'M4 10Q5 3 12 3A9 9 0 1 1 3 15M4 5V10H9',
 type:'M3 6V4H17V6M10 4V19M7 19H13M15 11H22M18 11V20',
 clock:'M12 2A10 10 0 1 1 11.99 2ZM12 7V12L15 14',
 close:'M6 6L18 18M18 6L6 18',trash:'M3 6H21M9 6V3H15V6M6 6L7 21H17L18 6M10 10V17M14 10V17'
})
const icon=k=>'<svg width="23" height="23" viewBox="0 0 24 24" fill="'+(['stop','play'].includes(k)?'currentColor':'none')+'" stroke="currentColor" stroke-width="'+(k==="pause"?4:1.8)+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg>';
const el=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e};
const hub=el("section"),back=el("button");
hub.id="forestHub";hub.hidden=true;back.id="forestNew";
back.innerHTML=icon("plus")+" Nouvelle écoute";
$("pane1").prepend(hub,back);
const sources=[["search","Chercher"],["file","Fichier"],["link","Lien MP3"],["video","YouTube"],["mic","Micro"]];
hub.innerHTML='<header><button id="forestNav" aria-label="Ouvrir la navigation">'+icon("side")+'</button><h1>Lecteur</h1><button id="forestPrefs" aria-label="Réglages">'+icon("sliders")+'</button></header>'+
 '<button id="forestHero"><small></small><strong></strong><span></span><i></i></button>'+
 '<h2>Nouvelle écoute</h2><div class="forestSources">'+sources.map(([k,v])=>'<button data-input="'+k+'"><i>'+icon(k)+'</i>'+v+'</button>').join("")+'</div>'+
 '<div class="forestLang"><label>Audio<select id="forestFrom"></select></label><button id="forestSwap" aria-label="Inverser les langues">'+icon("swap")+'</button><label>Traduction<select id="forestTo"></select></label></div>'+
 '<button data-input="write">'+icon("write")+' Écrire ou coller un texte</button>';
const from=$("forestFrom"),to=$("forestTo"),hero=$("forestHero"),spoken=el("select");
spoken.id="forestSpoken";spoken.setAttribute("aria-label","Langue parlée");
for(const s of [from,to,spoken])for(const [code,n] of api.languages)s.add(new Option(n,code));
const cur=window.__vfCurChat;
for(const o of $("dDst").options)o.textContent=api.languages.find(([code])=>code===o.value)?.[1]||o.textContent;
window.__forestNotice=()=>{
 if($("forestNotice"))return;
 const note=el("button","Configurer Gemini pour traduire");note.id="forestNotice";
 note.onclick=()=>window.__vfOpenKey?.(false);hub.append(note);
 const home=note.cloneNode(true);home.id="forestHomeNotice";home.onclick=note.onclick;
 $("vfStage")?.after(home)
};
let langs;
try{langs=JSON.parse(localStorage.getItem("vf.reader.langs"))}catch{}
from.value=langs?.[0]||cur().src||"de";to.value=langs?.[1]||cur().dst||"fr";
if(!from.value)from.value="de";if(!to.value)to.value="fr";spoken.value=from.value;
function remember(){try{localStorage.setItem("vf.reader.langs",JSON.stringify([from.value,to.value]))}catch{}}
from.onchange=to.onchange=remember;
$("forestSwap").onclick=()=>{[from.value,to.value]=[to.value,from.value];remember()};
function close(){body.classList.remove("forestHome","forestPick");hub.hidden=true}
window.__forestClose=close;
window.__forestLeave=v=>{close();if(v!=="dicta"&&window.__vfView()==="dicta")window.__forestMic.leave()};
function launch(){
 const c=api.latest();
 body.classList.remove("forestPick","lspick");body.classList.add("forestHome");hub.hidden=false;
 const local=c?.epUrl?.startsWith("file:");
 hero.querySelector("small").textContent=c?"DERNIÈRE ÉCOUTE":"VOXFLOW";
 hero.querySelector("strong").textContent=c?.song?.title||c?.title||"Lancer une écoute";
 hero.querySelector("span").textContent=!c?"Rechercher un podcast":local?"Relire la transcription":c.song?"Musique · Reprendre":c.epUrl?"Podcast · Reprendre":"Retrouver le texte";
 hero.querySelector("i").innerHTML=icon(c?"play":"search");
 hero.onclick=()=>{if(!c)return choose("search");close();api.resume(c.id)};
 window.scrollTo(0,0)
}
back.onclick=launch;
$("nPlay").addEventListener("click",()=>{
 const c=cur();
 if(!c.song&&!c.vid&&(c.kind!=="podcast"||$("podplayer").hidden))launch()
});
$("forestNav").onclick=()=>document.querySelector(".topbar>.vfRailBtn,body>.vfRailBtn").click();
$("forestPrefs").onclick=()=>$("nSet").click();
function choose(kind){
 close();
 if(kind==="mic"){
   if(!spoken.disabled){spoken.value=from.value;if([...$("dDst").options].some(o=>o.value===to.value))$("dDst").value=to.value}
 }else api.prepare(from.value,to.value);
 if(["search","link","file"].includes(kind))body.classList.add("forestPick");
 api.choose(kind)
}
hub.addEventListener("click",e=>{const b=e.target.closest("[data-input]");if(b)choose(b.dataset.input)});
$("afile").addEventListener("cancel",()=>{if(body.classList.contains("forestPick"))launch()});
$("srcsel").addEventListener("click",()=>body.classList.remove("forestPick"));
if(window.__vfView()==="chat"&&!cur().text&&!cur().song&&!cur().epUrl&&!cur().vid)launch();

// Dictée. L'analyseur lit le flux déjà autorisé et ne demande jamais le micro.
const pane=$("pane10"),stage=pane.querySelector(".dstage"),mic=$("dMic");
const sky=el("div"),wave=el("canvas"),actions=el("div"),modes=el("div");
sky.id="forestSky";wave.id="forestWave";wave.width=660;wave.height=112;
wave.setAttribute("aria-hidden","true");actions.className="forestMic";modes.className="forestModes";
const head=pane.querySelector(".dhead"),label=el("label","Audio");
label.className="dlang";label.append(spoken);head.querySelector(".dlang").before(label);
head.before(sky);stage.prepend(wave);mic.before(actions);
actions.innerHTML='<button id="forestMark" aria-label="Enregistrer la phrase dans mes cours">'+icon("mark")+'</button><button id="forestStop" aria-label="Terminer la dictée">'+icon("stop")+'</button>';
$("forestStop").before(mic);
$("forestStop").onclick=()=>window.__forestMic.finish();
$("forestMark").onclick=()=>window.__forestMic.mark();
modes.innerHTML='<button aria-pressed="true">Focus</button><button aria-pressed="false">Compact</button>';
stage.before(modes);
modes.onclick=e=>{if(e.target.tagName!=="BUTTON")return;
 for(const b of modes.children)b.setAttribute("aria-pressed",String(b===e.target));
 pane.classList.toggle("forestCompact",e.target===modes.lastChild)
};
const ctx=wave.getContext("2d"),motion=matchMedia("(prefers-reduced-motion:reduce)");
let source,analyser,frame;
const data=new Uint8Array(512);
function drawWave(){
 ctx.clearRect(0,0,660,112);ctx.fillStyle="#7af4b1";
 if(analyser)analyser.getByteTimeDomainData(data);
 for(let i=0;i<55;i++){
   const h=analyser?Math.min(53,3+Math.abs(data[i*9]-128)*1.9):4+Math.pow(Math.sin(i*.31),2)*(7+19*Math.sin(i*.057));
   ctx.beginPath();ctx.roundRect(i*12+2,56-h,7,2*h,4);ctx.fill()
 }
 if(analyser&&!motion.matches&&!document.hidden)frame=requestAnimationFrame(drawWave)
}
const refresh=()=>{cancelAnimationFrame(frame);drawWave()};
motion.addEventListener("change",refresh);document.addEventListener("visibilitychange",refresh);drawWave();
window.__forestRecordState=D=>{
 const busy=D.on||D.pending||D.paused;
 if(D.paused&&D.chat){spoken.value=D.chat.src;$("dDst").value=D.chat.dst}
 spoken.disabled=$("dDst").disabled=!!busy;
 mic.disabled=!!D.pending;$("forestStop").disabled=!D.on&&!D.paused;$("forestMark").disabled=!D.chat?.text;
 $("dNew").disabled=$("dDel").disabled=!!D.pending;
 const state=D.on?"pause":D.paused?"play":"mic";
 if(mic.dataset.state!==state){
   mic.dataset.state=state;mic.innerHTML=icon(state);
   mic.setAttribute("aria-label",D.on?"Mettre en pause":D.paused?"Reprendre la dictée":"Démarrer la dictée")
 }
 if(source!==D.src){
   source=D.src;analyser=null;
   if(source&&D.ctx?.createAnalyser){
     analyser=D.ctx.createAnalyser();analyser.fftSize=data.length;source.connect(analyser)
   }
   refresh()
 }
};
// Les extraits enregistrés restent dans le navigateur de cet appareil.
const key="vf.cours.phrases";
function saved(){try{const a=JSON.parse(localStorage.getItem(key));if(Array.isArray(a))return a}catch{}return []}
function persist(rows){
 try{localStorage.setItem(key,JSON.stringify(rows));return true}
 catch{api.toast("Stockage indisponible. Impossible de sauvegarder.",false);return false}
}
window.__forestKeep=(c,g)=>{
 const rows=saved();
 if(rows.some(r=>r.id===c.id&&r.t===g.t&&r.o===g.o&&r.tr===g.tr))return api.toast("Déjà dans tes cours",false);
 rows.unshift({id:c.id,title:c.title,t:g.t,o:g.o,tr:g.tr});
 if(persist(rows))api.toast("Phrase ajoutée à tes cours",false)
};
window.__forestCourses=container=>{
 container.querySelector(".forestSaved")?.remove();
 const rows=saved();if(!rows.length)return;
 const box=el("details");box.className="forestSaved";const title=el("summary","Mes phrases · "+rows.length);box.append(title);
 for(const row of rows){
   const item=el("article"),remove=el("button","Retirer");item.append(el("small",row.title),el("p",row.o),el("span",row.tr),remove);
   remove.onclick=()=>{const a=saved().filter(r=>!(r.id===row.id&&r.t===row.t&&r.o===row.o&&r.tr===row.tr));
     if(persist(a)){item.remove();if(!a.length)box.remove();title.textContent="Mes phrases · "+a.length}
   };box.append(item)
 }
 container.prepend(box)
};
})();
