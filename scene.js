(()=>{
// Les mêmes calques servent à la pochette, aux vignettes et au lecteur.
const makeSurface=(w,h)=>{if(typeof document==="undefined")return newCanvas(w,h);const el=document.createElement("canvas");el.width=w;el.height=h;return el}
const W=408,H=824,pi=Math.PI,sin=Math.sin,clamp=n=>Math.max(0,Math.min(1,n)),out=n=>1-(1-clamp(n))**3,mix=(a,b,f)=>a+(b-a)*f
let c,randSeed=34
const rand=()=>((randSeed=randSeed*16807%2147483647)/2147483647)
function group(x,y,a,fn,s=1){if(a<=0)return;c.save();c.translate(x,y);c.scale(s,s);const previous=c.globalAlpha;c.globalAlpha=previous*clamp(a);fn();c.restore();c.globalAlpha=previous}
function box(x,y,w,h,r,color,stroke){c.beginPath();c.roundRect(x,y,w,h,r);if(color){c.fillStyle=color;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=1;c.stroke()}}
function fill(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
function dot(x,y,r,color){c.beginPath();c.arc(x,y,r,0,2*pi);c.fillStyle=color;c.fill()}
function line(points,color,width=1,close=false){c.beginPath();for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);if(close){c.closePath();c.fillStyle=color;c.fill()}else{c.strokeStyle=color;c.lineJoin=c.lineCap='round';c.lineWidth=width;c.stroke()}}
const poly=(p,b)=>line(p,b,1,true)
function grad(y,h,...stops){let g=c.createLinearGradient(0,y,0,y+h);stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s));return g}
function halo(x,y,r,from){let g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,from);g.addColorStop(1,from.slice(0,7)+'00');fill(x-r,y-r,r*2,r*2,g)}
function ridge(pts,b,jit=1){
 let seq=[]
 for(let i=0;i<pts.length-2;i+=2)for(let x=pts[i];x<pts[i+2];x+=1)seq.push(x,mix(pts[i+1],pts[i+3],(x-pts[i])/(pts[i+2]-pts[i]))+rand()*jit)
 poly([...seq,530,356,-122,356],b)
}
function artLayer(p,k){
 let orig=c,el=makeSurface(1280,712);c=el.getContext('2d');c.scale(2,2);c.translate(116,0);randSeed=250+k*6212+p*513
 if(k===0){
 fill(-116,0,640,356,p?grad(0,325,'#0b1239','#293880','#9068b0','#fc8a86','#feae72','#33316a'):grad(0,278,'#311a43','#a03651','#ec4b39','#ff9536','#ffcc74','#ffd789'))
 let cx=p?301:269,cy=p?107:125
 halo(cx,cy,143,p?'#ffd6dd62':'#ffb628bb')
 for(let n=0;n<160;n++){let x=rand()*520-54,y=rand()*124;dot(x,y,rand()*.8,'#ffe8c6a0')}
 dot(cx,cy,p?30:53,p?'#ffefcc':'#fff2c6')
 if(!p)for(let i=0;i<6;i++)fill(cx-53,cy+13+i*7,106,.8+i*.35,'#ff944a9e')
 for(let n=0;n<30;n++){
 let x=rand()*560-62,y=rand()*135+42,w=rand()**2*90+14
 poly([x-w,y+2,x-w*.35,y-1,x-w*.17,y-4,x+w*.22,y-3,x+w*.45,y,x+w,y+2],p?'#f0aabc2a':'#ffd88038')
 }
 if(!p){
 ridge([-120,128,0,121,54,144,78,129,95,136,175,102,211,139,231,145,274,169,335,143,370,148,409,115,530,90],'#e27345',3)
 ridge([-120,77,-15,92,38,128,79,114,99,118,141,72,155,94,164,96,190,127,214,146,225,138,265,176,320,154,345,130,361,143,390,128,440,120,530,100],'#b54843',2.7)
 poly([79,115,98,119,142,72,125,112,112,113,87,139,124,119,139,103,160,115,142,76,198,145,205,158,64,158],'#963749')
 poly([142,72,155,96,167,104,190,130,165,117,157,107,157,122,144,100,137,110],'#ffb064')
 poly([142,72,126,108,124,101,97,124],'#f1664a')
 }else{
 ridge([-120,126,0,150,68,122,115,146,192,109,237,152,306,137,386,152,530,60],'#56458a',2)
 }
 }
 if(k===1){
 if(!p){
 ridge([-118,108,0,110,60,128,130,151,212,176,238,167,293,182,369,145,427,124,530,120],'#702944',5)
 ridge([-118,136,9,143,56,146,105,165,140,162,189,187,263,190,354,162,398,134,530,100],'#47203c',4)
 fill(-116,191,640,165,grad(191,154,'#ffac59','#cb4944','#481e3b','#24162d'))
 for(let j=0;j<690;j++){let y=192+rand()*151,x=rand()*550-70;fill(x,y,rand()*32+.3,.2+rand(),Math.abs(x-260)<(rand()*56+8)?'#ffe48abb':'#461b4038')}
 }else{
 for(let i=0;i<3;i++)for(let x=-92;x<510;){
 let w=8+rand()*27,y=107+i*31+rand()*65;if(x>233&&x<340)y+=32
 fill(x,y,w,285-y,['#45417a','#282657','#171942'][i]);fill(x+3,y-5,6,7,'#343262')
 if(rand()>.6){fill(x+6,y-20,1,21,'#2d2759');dot(x+6,y-20,1.2,'#ff5f5c')}
 for(let a=x+3;a<x+w-2;a+=4)for(let b=y+4;b<231;b+=6)if(rand()>.62)fill(a,b,2,rand()*2+1,rand()>.5?'#ffbe78bf':'#ccbdfa88')
 x+=w+rand()*6}
 let x=112;poly([x-15,198,x-8,147,x-3,109,x,61,x+4,117,x+7,146,x+19,198],'#20183e')
 for(let i=0;i<5;i++){let y=98+i*15;fill(x-4-i,y,8+i*2,1.5,'#ff6965')}
 fill(103,114,18,8,'#181833');fill(105,116,14,2,'#ffb64d');halo(112,63,10,'#ff587e');dot(112,63,1.5,'#ffd4d1')
 fill(-115,228,620,107,grad(228,96,'#51519c','#301d4c'))
 for(let j=0;j<530;j++)fill(rand()*542-60,228+rand()*81,rand()*6+.4,rand()*2+.6,rand()>.4?'#ff975675':'#c2c4ff72')
 }
 }
 if(k===2){
 const y=p?203:215
 for(let x=-100;x<525;x+=52){
 let col=p?'#111130':'#34172d';fill(x,y,53,6,col);fill(x-2,y,7,120,col);c.beginPath();c.moveTo(x,y+48);c.quadraticCurveTo(x+25,y-35,x+52,y+48);c.lineTo(x+52,y+3);c.lineTo(x,y+3);c.fillStyle=col;c.fill()
 fill(x-2,y+7,9,2,col)
 }
 for(let x=-100;x<520;x+=74){fill(x,y-28,1,28,'#241832');fill(x-3,y-26,9,1,'#241832');line([x,y-25,x+37,y-23,x+74,y-25],'#281839',.55)}
 fill(-100,y,630,3,'#130f24')
 }
 if(k===3){
 function fir(x,y,h){let b=p?'#0b102b':'#1e1127';fill(x-1,y-h,2,h,b)
 for(let i=0;i<10;i++){let t=i/10,w=(.02+t*.19)*h*(.7+.3*rand());poly([x,y-h*(1-t*.78),x+w,y-h*(.84-t*.87),x,y-h*(.9-t*.87),x-w*1.2,y-h*(.86-t*.87)],b)}}
 for(let i=0;i<155;i++){let x=rand()*590-96,m=Math.max(0,Math.abs(x-215)-105);fir(x,313+rand()*30-m*.75,rand()*58+20)}
 if(!p)for(let x=-68;x<44;x+=9)fir(x,259,rand()*96+46)
 }
 c=orig;return el
}
const artCache=[]
function landscape(kind,x,y,w,h,r,t,motion){
 const p=kind, layers=artCache[p]||(artCache[p]=[0,1,2,3].map(k=>artLayer(p,k)))
 c.save();c.beginPath();c.roundRect(x,y,w,h,r);c.clip();c.translate(x+w/2,y+h*.47)
 const s=Math.max(w/408,h/356)*(1+.075*motion)
 c.scale(s,s);c.translate(-204,-164-15*motion)
 function layer(k,off){c.drawImage(layers[k],-116+off,0,640,356)}
 layer(0,motion*6);layer(1,motion*-8)
 if(!p)for(let j=0;j<4;j++){
 let a=205+13*j+sin(.38*t+j*.3)*12,b=89+j*5+sin(t*.5+j)*9;line([a-4,b-1,a,b+1.2+sin(3*t+j),a+4,b-1],'#662638',1.2)}
 else{line([198+sin(.56*t)*92,56,176+sin(.56*t)*92,66],'#ffead9aa',.8)}
 layer(2,-23*motion)
 const y0=(p?203:215)-12
 let tx=((t*(p?18:12)+135)%730)-220+60*motion
 for(let i=0;i<4;i++){
 let x=tx+i*69
 box(x,y0,68,11,2,p?'#d88762':'#ffe3bd');fill(x,y0+7,68,3,'#cb382a');fill(x+2,y0+10,65,2,'#1c1625')
 for(let k=0;k<11;k++)fill(x+3+k*5.6,y0+2,4,4,p?'#fff2a6':'#3d2845')
 }
 halo(tx+276,y0+6,16,'#ffb74fbb');dot(tx+275,y0+6,1.7,'#fffee6')
 layer(3,-54*motion);c.restore()
}
const $=id=>document.getElementById(id),np=$("np"),pod=$("lsh");
const reduced=matchMedia("(prefers-reduced-motion:reduce)");
const menuIcon='<svg viewBox="0 0 24 24" width="23" height="23" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round"><rect x="2.5" y="4" width="19" height="16" rx="3"/><path d="M9 4v16M5.5 9h.5m-.5 3h.5"/></svg>';
const rail=document.createElement("dialog");
rail.id="vfRail";rail.setAttribute("aria-label","Navigation");
rail.innerHTML='<header><b>VoxFlow</b><button aria-label="Fermer la navigation">×</button></header><nav></nav><footer>LECTEUR</footer><button id="vfResume">Revenir à la lecture</button>';
document.body.append(rail);
const nav=rail.querySelector("nav");
const routes={nHome:"Découvrir",nKids:"Playlists",nPlay:"Lecteur",nCours:"Cours",nLib:"Bibliothèque",nSet:"Réglages",menu:"Mes conversations"};
const songOpen=()=>!np.hidden, podOpen=()=>pod.classList.contains("immersive");
for(const [id,label] of Object.entries(routes)){
  const dest=$(id);if(!dest)continue;
  const b=document.createElement("button");b.dataset.page=id;
  const ic=dest.querySelector("svg");if(ic)b.append(ic.cloneNode(true));
  b.append(label);nav.append(b);
  b.onclick=()=>{
    rail.close();
    if(id==="nPlay"&&(songOpen()||podOpen()))return;
    const back=history.state?.np||history.state?.vfPodcast;
    if(songOpen())window.__vfNP.close();
    if(podOpen())$("lsClose").click();
    if(back){
      let done=false;
      const next=()=>{if(done)return;done=true;dest.click()};
      window.addEventListener("popstate",next,{once:true});setTimeout(next,300);
    }else dest.click()
  }
}
rail.querySelector("header button").onclick=$("vfResume").onclick=()=>rail.close();
rail.onclick=e=>{if(e.target===rail&&e.clientX>rail.getBoundingClientRect().right)rail.close()};
function showMenu(){
  const reading=songOpen()||podOpen();
  rail.querySelector("footer").hidden=$("vfResume").hidden=!reading;
  for(const b of nav.children)b.setAttribute("aria-current",String(reading?b.dataset.page==="nPlay":$(b.dataset.page).classList.contains("on")));
  rail.showModal()
}
for(const h of [np.querySelector(".nph"),pod.querySelector(".listenHead"),document.body]){
  const b=document.createElement("button");b.className="vfRailBtn";b.innerHTML=menuIcon;
  b.setAttribute("aria-label","Ouvrir la navigation");b.setAttribute("aria-haspopup","dialog");b.setAttribute("aria-controls",rail.id);
  b.onclick=showMenu;h.prepend(b)
}
const stage=document.createElement("button");stage.id="vfStage";
stage.innerHTML='<span>VOXFLOW</span><strong>Reprendre l’écoute</strong><span>Ouvrir le lecteur &nbsp; →</span>';
stage.onclick=()=>{if(!$("npMini").hidden)$("npMini").click();else $("nPlay").click()};
$("hshelves")?.before(stage);
const scenes=[np,pod,stage].map((root,i)=>{
 const canvas=document.createElement("canvas");canvas.className="vfPanorama";canvas.setAttribute("aria-hidden","true");root.prepend(canvas);
 let on=false,started=0;
 const run=()=>{
   const active=!document.hidden&&(i===0?songOpen()&&!np.classList.contains("vid"):i===1?podOpen()&&!pod.hidden:stage.offsetWidth>0&&!songOpen()&&!podOpen()&&stage.getBoundingClientRect().bottom>0);
   if(active&&!on){started=performance.now();on=true;frame(started)}
   if(!active)on=false
 };
 let last=-Infinity,timer;
 function frame(t){
   if(!on)return;
   if(t-last>=40||t===started){
     last=t;
     const w=canvas.clientWidth,h=canvas.clientHeight;
     if(w&&h){
       const ratio=Math.min(2,window.devicePixelRatio||1);
       const width=Math.round(w*ratio),height=Math.round(h*ratio);
       if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
       c=canvas.getContext("2d");c.setTransform(width/408,0,0,height/262,0,0);
       const m=reduced.matches?0:1-out((t-started)/850);
       landscape(i===1?1:0,0,0,408,262,0,reduced.matches?4:t/1000,m);
     }
   }
   if(!reduced.matches)timer=requestAnimationFrame(frame)
 }
 const check=()=>{if(on){cancelAnimationFrame(timer);on=false}run()};
 new ResizeObserver(check).observe(canvas);
 if(i<2)new MutationObserver(run).observe(root,{attributes:true,attributeFilter:["class","hidden"]});
 else new IntersectionObserver(run).observe(stage);
 document.addEventListener("visibilitychange",run);reduced.addEventListener("change",check);run();return run;
});
new MutationObserver(()=>scenes.forEach(fn=>fn())).observe(document.body,{attributes:true,attributeFilter:["class"]});
})();
