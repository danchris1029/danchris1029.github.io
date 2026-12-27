
(function(){
const cv=document.getElementById('screen'),ctx=cv.getContext('2d'),W=640,H=400;
const keys={},touch={};
const BLOCK=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'];
addEventListener('keydown',e=>{keys[e.code]=true;if((game||pop)&&BLOCK.includes(e.code))e.preventDefault();});
addEventListener('keyup',e=>{keys[e.code]=false;if((game||pop)&&BLOCK.includes(e.code))e.preventDefault();});
addEventListener('blur',()=>{for(const k in keys)keys[k]=false;});
document.querySelectorAll('[data-btn]').forEach(b=>{const n=b.dataset.btn;
 const on=e=>{e.preventDefault();touch[n]=true;b.classList.add('on');};
 const off=e=>{e.preventDefault();touch[n]=false;b.classList.remove('on');};
 b.addEventListener('pointerdown',on);b.addEventListener('pointerup',off);b.addEventListener('pointerleave',off);b.addEventListener('pointercancel',off);b.addEventListener('contextmenu',e=>e.preventDefault());});
let cur={},prev={};
function readInput(){const k=keys;cur={left:k.ArrowLeft||k.KeyA||touch.left,right:k.ArrowRight||k.KeyD||touch.right,up:k.ArrowUp||k.KeyW||touch.up,down:k.ArrowDown||k.KeyS||touch.down,a:k.Space||k.KeyZ||k.KeyJ||k.Enter||touch.a,b:k.KeyX||k.KeyK||touch.b,f:k.ShiftLeft||k.ShiftRight||touch.f};}
const held=n=>!!cur[n],hit=n=>!!cur[n]&&!prev[n];

const POPS=window.ZJ_POPS||{};
const NAMES={};for(const id in POPS)NAMES[id]=POPS[id].title||id;Object.assign(NAMES,{bolt:'Bolt Rush',petal:'Petal Storm',grim:'Grim Corridor',pin:'Sour Slam',pop:'Bubble Pop'});
const POPHELP={'gum-golf':'Drag back from the ball with the mouse or your finger, then let go to putt','brick-chew':'← → or the mouse move the paddle','sky-hopper':'↑, Space, A or a click to jump','whack-a-gum':'Click or tap the gumballs. Avoid the sour stars','meteor-dodge':'Arrow keys or the mouse fly the ship','sour-pong':'↑ ↓ or the mouse move your paddle','hop-lane':'Arrow keys hop across the lanes','gumdrop-catch':'← → or the mouse move the basket','hoop-flick':'Drag from the ball toward the hoop and let go','star-pop':'← → or the mouse move the ship, it fires by itself'};
const HELP={bolt:'← → run · Space / A / ↑ jump · spin-jump into bugs to bop them',petal:'Arrows move · Shift / F focus · X / B bomb · shooting is automatic',grim:'↑ ↓ walk · ← → turn · Space / A shoot · reach the green exit',golf:'← → aim · hold Space / A to power up, let go to putt',pin:'← or B left flipper · → or A right flipper',pop:'Click two gumballs side by side, or arrows to move and Space / A to pick'};
function best(id){try{return +(localStorage.getItem('zj_best_'+id)||0)}catch(e){return 0}}
function save(id,s){s=Math.floor(s);if(s>best(id)){try{localStorage.setItem('zj_best_'+id,s)}catch(e){}if(window.ZJ_submit)window.ZJ_submit(id,s);}renderScores();}
function renderScores(){const ul=document.getElementById('scores');if(!ul)return;ul.innerHTML='';for(const id in NAMES){const li=document.createElement('li');const a=document.createElement('span');a.textContent=NAMES[id];const b=document.createElement('b');b.textContent=best(id)?best(id).toLocaleString():'-';li.append(a,b);ul.appendChild(li);}}
renderScores();

function banner(title,lines,col){ctx.fillStyle='rgba(10,0,25,.72)';ctx.fillRect(0,0,W,H);ctx.textAlign='center';ctx.fillStyle=col||'#ffe14d';ctx.font='bold 40px "Trebuchet MS", Verdana, sans-serif';ctx.fillText(title,W/2,H/2-36);ctx.fillStyle='#fff';ctx.font='16px Verdana, sans-serif';lines.forEach((l,i)=>ctx.fillText(l,W/2,H/2+6+i*26));ctx.textAlign='left';}
function hud(txt,x,y,col){ctx.font='bold 15px Verdana, sans-serif';ctx.fillStyle='rgba(0,0,0,.55)';ctx.fillText(txt,x+2,y+2);ctx.fillStyle=col||'#fff';ctx.fillText(txt,x,y);}

let game=null,gid=null,last=0,raf=0,pop=null;
let popAcc=0;
function popFrame(dt){const g=pop.g;g.setKey('left',held('left'));g.setKey('right',held('right'));g.setKey('up',held('up'));g.setKey('down',held('down'));g.setKey('action',held('a')||held('b'));
 popAcc=Math.min(popAcc+dt,0.1);let n=0;while(popAcc>=1/60&&n<4){try{g.step(1);}catch(e){pop.err=e.message;}popAcc-=1/60;n++;}
 if(typeof g.vars.best==='number'&&g.vars.best>pop.best){pop.best=g.vars.best;save(pop.id,pop.best);}
 const hov=g.ents.find(e=>e.button&&!e.hidden&&Popcade.hitPoint(e,g.ptr.x,g.ptr.y));cv.style.cursor=hov?'pointer':'default';
 ZapjawRender.render(ctx,g,{hover:hov});
 if(pop.err){ctx.fillStyle='#000';ctx.fillRect(0,0,cv.width,24);ctx.fillStyle='#ff6666';ctx.font='12px Verdana';ctx.fillText('Game error: '+pop.err.slice(0,80),6,16);}}
function frame(t){const dt=Math.min(.033,Math.max(0,(t-last)/1000));last=t;readInput();if(pop)popFrame(dt);else if(game){game.update(dt);game.draw();}prev=cur;raf=requestAnimationFrame(frame);}
function popSound(snd){try{actx=actx||new (window.AudioContext||window.webkitAudioContext)();let t=actx.currentTime;const len=Math.max(.02,(snd.ms||100)/1000),vol=Math.min(.25,(snd.vol??40)/250);
 for(const f of snd.notes){const gn=actx.createGain();gn.gain.setValueAtTime(vol,t);gn.gain.exponentialRampToValueAtTime(.001,t+len);
  if(snd.wave==='noise'){const b=actx.createBuffer(1,Math.ceil(actx.sampleRate*len),actx.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;const src=actx.createBufferSource();src.buffer=b;const fl=actx.createBiquadFilter();fl.frequency.value=f;src.connect(fl).connect(gn).connect(actx.destination);src.start(t);}
  else{const o=actx.createOscillator();o.type=snd.wave;o.frequency.value=f;o.connect(gn).connect(actx.destination);o.start(t);o.stop(t+len);}
  t+=len;}}catch(e){}}
function setCanvas(w,h){if(cv.width!==w)cv.width=w;if(cv.height!==h)cv.height=h;cv.style.aspectRatio=w+'/'+h;}
function ptr(e,down){if(!pop)return;const r=cv.getBoundingClientRect();pop.g.pointer((e.clientX-r.left)*cv.width/r.width,(e.clientY-r.top)*cv.height/r.height,down);pop.g.ptrMovedFrame=true;}
cv.addEventListener('pointerdown',e=>{if(!pop)return;e.preventDefault();try{cv.setPointerCapture(e.pointerId);}catch(_){}ptr(e,true);});
cv.addEventListener('pointermove',e=>ptr(e));cv.addEventListener('pointerup',e=>ptr(e,false));cv.addEventListener('pointercancel',e=>ptr(e,false));
function restart(){game=MAKERS[gid]();game.start();}
function launch(id){
 const pw=document.getElementById('poweredBy');if(pw)pw.hidden=!POPS[id];
 if(POPS[id]){game=null;gid=id;const spec=POPS[id];const sz=spec.size||[640,480];setCanvas(sz[0],sz[1]);
  let g;try{g=new Popcade.Game(spec,{seed:(Date.now()%100000)+1,onSound:popSound});}catch(e){pop=null;return;}
  if('best' in g.vars)g.vars.best=best(id);pop={g,id,best:best(id),err:null};popAcc=0;
  document.getElementById('stageTitle').textContent='Zapjaw Game Player - '+NAMES[id];document.getElementById('stageHelp').textContent=POPHELP[id]||'Arrows, Space and the mouse play this game.';
  document.getElementById('stage').scrollIntoView({block:'start'});if(document.activeElement)document.activeElement.blur();cv.focus({preventScroll:true});
  if(!raf){last=performance.now();raf=requestAnimationFrame(frame);}return;}
 pop=null;setCanvas(640,400);cv.style.cursor='default';
 gid=id;game=MAKERS[id]();document.getElementById('stageTitle').textContent='Zapjaw Game Player - '+NAMES[id];document.getElementById('stageHelp').textContent=HELP[id];
 const st=document.getElementById('stage');st.scrollIntoView({block:'start'});
 if(document.activeElement)document.activeElement.blur();cv.focus({preventScroll:true});
 if(!raf){last=performance.now();raf=requestAnimationFrame(frame);}}
let actx=null;
function clack(){try{actx=actx||new (window.AudioContext||window.webkitAudioContext)();const t=actx.currentTime,o=actx.createOscillator(),g=actx.createGain();
 o.type='square';o.frequency.setValueAtTime(220,t);o.frequency.exponentialRampToValueAtTime(70,t+.06);g.gain.setValueAtTime(.12,t);g.gain.exponentialRampToValueAtTime(.001,t+.08);
 o.connect(g).connect(actx.destination);o.start(t);o.stop(t+.09);}catch(e){}}
window.ZJ_NAMES=NAMES;window.ZJ_launch=id=>launch(id);
document.querySelectorAll('[data-play]').forEach(b=>{b.addEventListener('pointerdown',clack);b.addEventListener('click',e=>{e.preventDefault();setTimeout(()=>launch(b.dataset.play),120);});});

/* ---------------- BOLT RUSH ---------------- */
function BoltRush(){
 const L=7200,G={segs:[],plats:[],sparks:[],foes:[],pads:[]};
 let x=0;G.segs.push({x:-300,w:1100,y:330});x=800;
 while(x<L){const gap=90+Math.random()*120,w=320+Math.random()*420,y=290+Math.random()*70;
  if(Math.random()<.5)G.plats.push({x:x-40,w:gap+80,y:y-110});
  x+=gap;G.segs.push({x,w,y});
  const n=3+(Math.random()*5|0);for(let i=0;i<n;i++)G.sparks.push({x:x+40+i*32,y:y-40-Math.sin(i/(n-1)*Math.PI)*50,got:false});
  if(Math.random()<.6)G.foes.push({x:x+w*.6,y,x0:x+40,x1:x+w-40,d:-1,alive:true});
  if(Math.random()<.25)G.pads.push({x:x+20,y});
  x+=w;}
 G.segs.push({x,w:1000,y:330});const goalX=x+320;
 for(const p of G.plats)for(let i=0;i<4;i++)G.sparks.push({x:p.x+30+i*(p.w-60)/3,y:p.y-30,got:false});
 const cpSeg=G.segs.find(s=>s.x>L/2)||G.segs[1],cpX=cpSeg.x+60;
 const surfaces=G.segs.concat(G.plats);
 const P={x:80,y:330,vx:0,vy:0,on:true,ball:false,inv:0,boost:0,rot:0};
 const S={state:'ready',lives:3,sparks:0,score:0,time:0,cam:0,check:80,lost:[],bonus:0,cp:false};
 function die(){S.lives--;if(S.lives<=0){S.state='over';save('bolt',S.score);}else{P.x=S.check;P.y=120;P.vx=0;P.vy=0;P.inv=1.5;S.sparks=0;S.lost=[];}}
 function hurt(){if(P.inv>0)return;if(S.sparks>0){const n=Math.min(S.sparks,24);for(let i=0;i<n;i++){const a=Math.PI*(.15+.7*i/n);S.lost.push({x:P.x,y:P.y-16,vx:Math.cos(a)*(150+Math.random()*140)*(i%2?1:-1),vy:-Math.sin(a)*340,t:0});}S.sparks=0;P.inv=1.6;P.vy=-320;P.vx*=-.4;}else die();}
 return {start(){S.state='play';},
 update(dt){
  if(S.state!=='play'){if(hit('a')){if(S.state==='ready')S.state='play';else restart();}return;}
  S.time+=dt;P.inv=Math.max(0,P.inv-dt);P.boost=Math.max(0,P.boost-dt);
  const acc=P.on?1300:800;
  if(held('right'))P.vx+=acc*dt;else if(held('left'))P.vx-=acc*dt;else if(P.on){const f=900*dt;P.vx=Math.abs(P.vx)<f?0:P.vx-Math.sign(P.vx)*f;}
  const mx=P.boost>0?980:580;if(Math.abs(P.vx)>mx)P.vx-=Math.sign(P.vx)*Math.min(Math.abs(P.vx)-mx,1400*dt);
  if((hit('a')||hit('up'))&&P.on){P.vy=-640;P.on=false;P.ball=true;}
  if(!held('a')&&!held('up')&&P.vy<-280)P.vy=-280;
  P.vy=Math.min(P.vy+1750*dt,900);
  const ox=P.x,oy=P.y;P.x+=P.vx*dt;P.y+=P.vy*dt;if(P.x<12){P.x=12;P.vx=0;}
  for(const s of G.segs){if(P.x+11>s.x&&P.x-11<s.x+s.w&&P.y>s.y+6&&oy>s.y+6){if(ox+11<=s.x+1){P.x=s.x-11;P.vx=0;}else if(ox-11>=s.x+s.w-1){P.x=s.x+s.w+11;P.vx=0;}}}
  P.on=false;
  for(const s of surfaces){if(P.x+10>s.x&&P.x-10<s.x+s.w&&oy<=s.y+.5&&P.y>=s.y&&P.vy>=0){P.y=s.y;P.vy=0;P.on=true;P.ball=false;}}
  P.rot+=P.vx*dt/14;
  if(P.x>cpX&&!S.cp){S.cp=true;S.check=cpX;}
  for(const p of G.pads)if(P.on&&Math.abs(P.x-p.x-20)<24&&Math.abs(P.y-p.y)<2){P.boost=1.4;P.vx=Math.max(P.vx,980);}
  const cx=P.x,cy=P.y-16;
  for(const s of G.sparks)if(!s.got&&Math.abs(s.x-cx)<22&&Math.abs(s.y-cy)<24){s.got=true;S.sparks++;S.score+=10;}
  for(let i=S.lost.length-1;i>=0;i--){const l=S.lost[i];l.t+=dt;l.vy+=900*dt;const ly=l.y;l.x+=l.vx*dt;l.y+=l.vy*dt;
   for(const s of surfaces)if(l.vy>0&&l.x>s.x&&l.x<s.x+s.w&&l.y>s.y&&ly<=s.y){l.y=s.y;l.vy*=-.6;}
   if(l.t>.6&&Math.abs(l.x-cx)<22&&Math.abs(l.y-cy)<24){S.sparks++;S.lost.splice(i,1);continue;}
   if(l.t>3.5||l.y>500)S.lost.splice(i,1);}
  for(const f of G.foes){if(!f.alive)continue;f.x+=f.d*70*dt;if(f.x<f.x0||f.x>f.x1)f.d*=-1;
   if(Math.abs(f.x-cx)<26&&Math.abs(f.y-14-cy)<26){if(P.ball||(P.vy>60&&oy<f.y-14)){f.alive=false;P.vy=-460;S.score+=100;}else hurt();}}
  if(P.y>470)die();
  if(S.state==='play'&&P.x>goalX){S.state='win';S.bonus=Math.max(0,Math.round((150-S.time)*40));S.score+=S.sparks*20+S.bonus+S.lives*500;save('bolt',S.score);}
  S.cam=Math.max(0,Math.min(P.x-230,goalX+200-W));
 },
 draw(){const c=ctx,cam=S.cam,tt=performance.now()/1000;
  let g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#3fc7ff');g.addColorStop(.7,'#bff1ff');g.addColorStop(1,'#fff6d6');c.fillStyle=g;c.fillRect(0,0,W,H);
  c.fillStyle='#fff6a8';c.beginPath();c.arc(540,70,34,0,7);c.fill();
  c.fillStyle='rgba(255,255,255,.9)';for(let i=0;i<6;i++){const xx=((i*260-cam*.15)%1560+1560)%1560-200,yy=50+(i*37)%80;c.beginPath();c.arc(xx,yy,22,0,7);c.arc(xx+26,yy-8,26,0,7);c.arc(xx+54,yy,20,0,7);c.fill();}
  c.fillStyle='#7be0a0';c.beginPath();c.moveTo(0,H);for(let xx=0;xx<=W;xx+=16)c.lineTo(xx,270-Math.sin((xx+cam*.3)/90)*30-Math.sin((xx+cam*.3)/37)*10);c.lineTo(W,H);c.fill();
  c.fillStyle='#4cc38a';c.beginPath();c.moveTo(0,H);for(let xx=0;xx<=W;xx+=16)c.lineTo(xx,315-Math.sin((xx+cam*.5)/60+1)*24);c.lineTo(W,H);c.fill();
  c.save();c.translate(-Math.round(cam),0);
  for(const s of G.segs){if(s.x>cam+W||s.x+s.w<cam)continue;c.fillStyle='#8a4b2a';c.fillRect(s.x,s.y,s.w,H-s.y+10);c.fillStyle='#a8633a';
   for(let yy=s.y+32,r=0;yy<H;yy+=28,r++)for(let xx=s.x+10+(r%2)*20;xx<s.x+s.w-8;xx+=40)c.fillRect(xx,yy,8,8);
   for(let xx=s.x,k=0;xx<s.x+s.w;xx+=24,k++){c.fillStyle=k%2?'#ff5fa2':'#fff';c.fillRect(xx,s.y,Math.min(24,s.x+s.w-xx),12);}
   c.fillStyle='#5be36b';c.fillRect(s.x,s.y+12,s.w,6);}
  for(const p of G.plats){if(p.x>cam+W||p.x+p.w<cam)continue;c.fillStyle='#ffd36b';c.fillRect(p.x,p.y,p.w,14);c.fillStyle='#e89b2a';for(let xx=p.x+6;xx<p.x+p.w-4;xx+=14)c.fillRect(xx,p.y+3,6,8);}
  for(const p of G.pads){c.fillStyle='#ffe14d';c.fillRect(p.x,p.y-6,40,6);c.fillStyle='#ff2d87';for(let i=0;i<2;i++){c.beginPath();c.moveTo(p.x+8+i*14,p.y-6);c.lineTo(p.x+18+i*14,p.y-3);c.lineTo(p.x+8+i*14,p.y);c.fill();}}
  c.fillStyle='#fff';c.fillRect(cpX-2,cpSeg.y-60,4,60);c.fillStyle=S.cp?'#6cc61c':'#ff2d87';c.beginPath();c.arc(cpX,cpSeg.y-62,8,0,7);c.fill();
  // goal: gumball machine
  const gy=330;c.fillStyle='#ff2d87';c.fillRect(goalX-18,gy-50,36,50);c.fillStyle='rgba(220,245,255,.85)';c.beginPath();c.arc(goalX,gy-80,34,0,7);c.fill();
  const gc=['#ff5fa2','#ffe14d','#6cc61c','#13a9dc','#9b3cff'];for(let i=0;i<12;i++){c.fillStyle=gc[i%5];c.beginPath();c.arc(goalX-20+(i%4)*13,gy-66-((i/4)|0)*13,6,0,7);c.fill();}
  c.fillStyle='#ffe14d';c.fillRect(goalX-6,gy-30,12,10);
  for(const s of G.sparks){if(s.got||s.x<cam-20||s.x>cam+W+20)continue;const w=Math.abs(Math.cos(tt*4+s.x*.01))*9+2;c.fillStyle='#ffe14d';c.strokeStyle='#e08a00';c.lineWidth=2;c.beginPath();c.moveTo(s.x,s.y-11);c.lineTo(s.x+w,s.y);c.lineTo(s.x,s.y+11);c.lineTo(s.x-w,s.y);c.closePath();c.fill();c.stroke();}
  for(const l of S.lost){if(l.t>2.5&&((l.t*20)|0)%2)continue;c.fillStyle='#ffe14d';c.beginPath();c.moveTo(l.x,l.y-9);c.lineTo(l.x+6,l.y);c.lineTo(l.x,l.y+9);c.lineTo(l.x-6,l.y);c.fill();}
  for(const f of G.foes){if(!f.alive)continue;c.save();c.translate(f.x,f.y-12);c.scale(f.d,1);c.fillStyle='#3a2a60';c.beginPath();c.ellipse(0,0,18,12,0,Math.PI,0);c.fill();c.fillRect(-18,0,36,6);
   c.fillStyle='#ff5a3a';for(let i=-2;i<=2;i++){c.beginPath();c.moveTo(i*7-4,-8);c.lineTo(i*7,-20);c.lineTo(i*7+4,-8);c.fill();}
   c.fillStyle='#fff';c.beginPath();c.arc(-10,-2,4,0,7);c.fill();c.fillStyle='#000';c.beginPath();c.arc(-11,-2,2,0,7);c.fill();
   c.fillStyle='#222';const k=Math.sin(tt*12)*3;c.fillRect(-14+k,6,4,5);c.fillRect(8-k,6,4,5);c.restore();}
  if(!(P.inv>0&&((tt*20)|0)%2)){c.save();c.translate(P.x,P.y-16);
   if(P.ball){c.rotate(P.rot);c.fillStyle='#9b3cff';c.beginPath();c.arc(0,0,15,0,7);c.fill();c.strokeStyle='#ffe14d';c.lineWidth=3;c.beginPath();c.moveTo(-10,-5);c.lineTo(1,1);c.lineTo(-2,-3);c.lineTo(10,5);c.stroke();}
   else{c.scale(P.vx<-1?-1:1,1);c.fillStyle='#ffe14d';c.beginPath();c.moveTo(-11,0);c.lineTo(-27,-12);c.lineTo(-20,-2);c.lineTo(-31,3);c.closePath();c.fill();
    c.fillStyle='#9b3cff';c.beginPath();c.arc(0,-2,14,0,7);c.fill();c.fillStyle='#c78bff';c.beginPath();c.arc(-4,-7,5,0,7);c.fill();
    c.fillStyle='#fff';c.beginPath();c.arc(6,-5,5,0,7);c.fill();c.fillStyle='#111';c.beginPath();c.arc(8,-5,2.2,0,7);c.fill();
    const k=(P.on&&Math.abs(P.vx)>20)?Math.sin(S.time*Math.abs(P.vx)/25)*5:0;c.fillStyle='#ff2d87';c.fillRect(-8+k,10,10,6);c.fillRect(1-k,10,10,6);}
   c.restore();}
  c.restore();
  hud('SPARKS '+S.sparks,14,26,'#ffe14d');hud('TIME '+S.time.toFixed(1),14,48);hud('SCORE '+S.score,14,70);hud('LIVES '+S.lives,W-100,26,'#ff2d87');
  const pr=Math.min(1,P.x/goalX);c.fillStyle='rgba(0,0,0,.3)';c.fillRect(W-170,40,150,8);c.fillStyle='#9b3cff';c.fillRect(W-170,40,150*pr,8);
  if(S.state==='ready')banner('BOLT RUSH',['Run, grab sparks, reach the gumball machine.','← → run   Space or ↑ jump   spin-jump bugs','Press Space (or A) to start']);
  if(S.state==='over')banner('GAME OVER',['Score '+S.score.toLocaleString(),'Press Space to try again'],'#ff5fa2');
  if(S.state==='win')banner('GOAL!',['Time bonus '+S.bonus+'   Sparks '+S.sparks,'Final score '+S.score.toLocaleString(),'Press Space to run again'],'#b9ff6a');
 }};
}

/* ---------------- PETAL STORM ---------------- */
function PetalStorm(){
 const P={x:320,y:340,inv:2},S={state:'ready',lives:3,bombs:3,score:0,graze:0,t:0,fire:0,bombT:0,flash:0,banner:0,spell:''};
 const HP=[500,650,800],SPELLS=['Spell 1: Paper Lantern Spiral','Spell 2: Silver Moon Fan','Spell 3: Hundred Petal Bloom'];
 const B={x:320,y:90,phase:0,hp:HP[0],t:0,e:{}};
 let shots=[],bul=[];const petals=Array.from({length:26},()=>({x:Math.random()*W,y:Math.random()*H,s:20+Math.random()*40,r:Math.random()*6}));
 function shoot(x,y,a,sp,r,col,w){if(bul.length<1600)bul.push({x,y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,r,c:col,w:w||0,g:false});}
 const aim=()=>Math.atan2(P.y-B.y,P.x-B.x);
 function every(k,iv,dt){B.e[k]=(B.e[k]||0)+dt;if(B.e[k]>=iv){B.e[k]-=iv;return true;}return false;}
 function nextPhase(){S.score+=bul.length*2+2000;bul=[];B.phase++;B.t=0;B.e={};
  if(B.phase>=3){S.state='win';S.score+=S.lives*3000+S.bombs*1000;save('petal',S.score);}else{B.hp=HP[B.phase];S.spell=SPELLS[B.phase];S.banner=2.2;P.inv=Math.max(P.inv,1);}}
 return {start(){S.state='play';S.spell=SPELLS[0];S.banner=2.2;},
 update(dt){
  for(const p of petals){p.y+=p.s*dt;p.x+=Math.sin(p.y/40+p.r)*20*dt;if(p.y>H+10){p.y=-10;p.x=Math.random()*W;}}
  if(S.state!=='play'){if(hit('a')){if(S.state==='ready')this.start();else restart();}return;}
  S.t+=dt;B.t+=dt;P.inv=Math.max(0,P.inv-dt);S.banner=Math.max(0,S.banner-dt);S.bombT=Math.max(0,S.bombT-dt);S.flash=Math.max(0,S.flash-dt);
  const foc=held('f'),sp=foc?120:260;
  let dx=(held('right')?1:0)-(held('left')?1:0),dy=(held('down')?1:0)-(held('up')?1:0);if(dx&&dy){dx*=.7071;dy*=.7071;}
  P.x=Math.max(8,Math.min(W-8,P.x+dx*sp*dt));P.y=Math.max(8,Math.min(H-8,P.y+dy*sp*dt));
  S.fire-=dt;if(S.fire<=0){S.fire=.07;const s=foc?6:14;shots.push({x:P.x-s,y:P.y-8,vx:foc?0:-50},{x:P.x+s,y:P.y-8,vx:foc?0:50},{x:P.x,y:P.y-12,vx:0});}
  if(hit('b')&&S.bombs>0&&S.bombT<=0){S.bombs--;S.bombT=1.6;P.inv=Math.max(P.inv,2);S.score+=bul.length*5;bul=[];B.hp-=60;S.flash=.5;}
  if(S.bombT>0)bul=[];
  shots=shots.filter(s=>{s.y-=760*dt;s.x+=s.vx*dt;if(Math.hypot(s.x-B.x,s.y-B.y)<40){B.hp-=foc?3:2.2;S.score+=10;return false;}return s.y>-10&&s.x>-10&&s.x<W+10;});
  if(B.hp<=0){nextPhase();if(S.state!=='play')return;}
  if(B.phase===0){B.x=320+Math.sin(B.t*.6)*60;B.y=90;
   if(every('s',.055,dt))for(let i=0;i<4;i++)shoot(B.x,B.y,B.t*2.4+i*Math.PI/2,150,5,'#ff7ab8');
   if(every('r',1.4,dt)){const a=aim();for(let i=0;i<18;i++)shoot(B.x,B.y,a+i*Math.PI*2/18,110,7,'#ffe14d');}}
  else if(B.phase===1){B.x=320+Math.sin(B.t*.9)*170;B.y=90+Math.sin(B.t*1.7)*20;
   if(every('f',.75,dt)){const a=aim();for(let i=-5;i<=5;i++)shoot(B.x,B.y,a+i*.1,200,6,'#9fe8ff');}
   if(every('rain',.09,dt))shoot(Math.random()*W,-6,Math.PI/2+(Math.random()-.5)*.3,70+Math.random()*60,4,'#d9c2ff');}
  else{B.x+=(320-B.x)*dt*2;B.y+=(110-B.y)*dt*2;
   if(every('p',.075,dt))for(let i=0;i<5;i++){shoot(B.x,B.y,B.t*1.3+i*Math.PI*2/5,120,5,'#ff9de0',.35);shoot(B.x,B.y,-B.t*1.3+i*Math.PI*2/5,120,5,'#b6ff7a',-.35);}
   if(every('big',2.2,dt))for(let i=0;i<28;i++)shoot(B.x,B.y,i*Math.PI*2/28+B.t,70,9,'#ffffff');}
  let hitMe=false;const keep=[];
  for(const b of bul){if(b.w){const c=Math.cos(b.w*dt),s=Math.sin(b.w*dt),vx=b.vx*c-b.vy*s;b.vy=b.vx*s+b.vy*c;b.vx=vx;}b.x+=b.vx*dt;b.y+=b.vy*dt;
   if(b.x<-20||b.x>W+20||b.y<-20||b.y>H+20)continue;const d=Math.hypot(b.x-P.x,b.y-P.y);
   if(d<b.r+2.5&&P.inv<=0){hitMe=true;continue;}
   if(!b.g&&d<b.r+16){b.g=true;S.graze++;S.score+=5;}keep.push(b);}
  bul=keep;
  if(hitMe){bul=[];S.lives--;P.inv=2.5;S.bombs=Math.max(S.bombs,2);S.flash=.3;if(S.lives<=0){S.state='over';save('petal',S.score);}}
 },
 draw(){const c=ctx,tt=performance.now()/1000;
  const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#14062e');g.addColorStop(1,'#4a1a6e');c.fillStyle=g;c.fillRect(0,0,W,H);
  c.fillStyle='rgba(255,170,220,.35)';for(const p of petals){c.save();c.translate(p.x,p.y);c.rotate(p.y/30+p.r);c.beginPath();c.ellipse(0,0,6,3,0,0,7);c.fill();c.restore();}
  if(S.state!=='win'){c.save();c.translate(B.x,B.y);const fl=Math.sin(tt*6)*.25+1;
   c.fillStyle='rgba(190,150,255,.45)';c.beginPath();c.ellipse(-38,-6,36*fl,22,-.4,0,7);c.ellipse(38,-6,36*fl,22,.4,0,7);c.fill();
   c.fillStyle='rgba(255,170,230,.45)';c.beginPath();c.ellipse(-26,18,20*fl,13,.5,0,7);c.ellipse(26,18,20*fl,13,-.5,0,7);c.fill();
   const rg=c.createRadialGradient(0,0,4,0,0,30);rg.addColorStop(0,'#fff8d0');rg.addColorStop(.6,'#ffb347');rg.addColorStop(1,'rgba(255,90,60,.2)');c.fillStyle=rg;c.beginPath();c.arc(0,0,30,0,7);c.fill();
   c.fillStyle='#5a1a2a';c.fillRect(-14,-30,28,6);c.fillRect(-14,24,28,6);c.fillStyle='#2b0b2a';c.beginPath();c.arc(-7,-2,3,0,7);c.arc(7,-2,3,0,7);c.fill();c.restore();}
  c.fillStyle='#fff';for(const s of shots)c.fillRect(s.x-1.5,s.y-8,3,12);
  for(const b of bul){c.fillStyle=b.c;c.beginPath();c.arc(b.x,b.y,b.r,0,7);c.fill();c.fillStyle='#fff';c.beginPath();c.arc(b.x,b.y,b.r*.45,0,7);c.fill();}
  if(S.state==='play'&&!(P.inv>0&&((tt*16)|0)%2)){c.save();c.translate(P.x,P.y);c.fillStyle='#ffffff';c.beginPath();c.moveTo(0,-14);c.lineTo(11,8);c.lineTo(0,3);c.lineTo(-11,8);c.closePath();c.fill();c.fillStyle='#ff5fa2';c.beginPath();c.moveTo(0,-6);c.lineTo(4,4);c.lineTo(-4,4);c.fill();
   if(held('f')){c.strokeStyle='rgba(255,255,255,.8)';c.lineWidth=1.5;c.beginPath();c.arc(0,0,9,0,7);c.stroke();c.fillStyle='#ff2a2a';c.beginPath();c.arc(0,0,3,0,7);c.fill();}c.restore();}
  if(S.flash>0){c.fillStyle='rgba(255,255,255,'+(S.flash*.8)+')';c.fillRect(0,0,W,H);}
  if(S.state==='play'){c.fillStyle='rgba(0,0,0,.4)';c.fillRect(120,10,400,8);c.fillStyle='#ff5fa2';c.fillRect(120,10,400*Math.max(0,B.hp)/HP[B.phase],8);
   ctx.font='12px Verdana, sans-serif';c.fillStyle='#ffe9a8';c.fillText(S.spell,120,34);
   if(S.banner>0){c.globalAlpha=Math.min(1,S.banner);c.textAlign='center';c.font='bold 24px "Trebuchet MS", sans-serif';c.fillStyle='#ffe14d';c.fillText(S.spell,W/2,H/2);c.textAlign='left';c.globalAlpha=1;}}
  hud('SCORE '+S.score,14,H-36);hud('GRAZE '+S.graze,14,H-14,'#9fe8ff');hud('♥'.repeat(Math.max(0,S.lives)),W-120,H-36,'#ff5fa2');hud('✦'.repeat(S.bombs),W-120,H-14,'#b6ff7a');
  if(S.state==='ready')banner('PETAL STORM',['Survive the Lantern Moth Queen\u2019s three spells.','Arrows move   Shift/F focus   X/B bomb','Press Space (or A) to start'],'#ff9de0');
  if(S.state==='over')banner('SHOT DOWN',['Score '+S.score.toLocaleString()+'   Graze '+S.graze,'Press Space to try again'],'#ff5fa2');
  if(S.state==='win')banner('QUEEN DEFEATED!',['Final score '+S.score.toLocaleString(),'Press Space to play again'],'#b9ff6a');
 }};
}

/* ---------------- GRIM CORRIDOR ---------------- */
const GRIM_MAP=[
"################",
"#P..#.....%....#",
"#...#..M..%..H.#",
"#.%%#.....%%.%%#",
"#..........M...#",
"####.##@@##....#",
"#H...#....#..M.#",
"#..M.#.M..#....#",
"#....#....##.###",
"#.%%.......M...#",
"#.%....@@@.....#",
"#.%..M.@H@..%%.#",
"#......@.@..%..#",
"####.###.####..#",
"#M.........M..E#",
"################"];
function makeSprite(fn){const s=document.createElement('canvas');s.width=64;s.height=64;fn(s.getContext('2d'));return s;}
const HUSK=makeSprite(c=>{c.fillStyle='#3a1a14';c.beginPath();c.ellipse(32,40,20,24,0,0,7);c.fill();c.fillStyle='#5a2a1e';c.beginPath();c.ellipse(32,22,14,14,0,0,7);c.fill();
 c.fillStyle='#d9c7a0';c.beginPath();c.moveTo(20,14);c.lineTo(12,0);c.lineTo(24,10);c.fill();c.beginPath();c.moveTo(44,14);c.lineTo(52,0);c.lineTo(40,10);c.fill();
 c.fillStyle='#ff2a2a';c.beginPath();c.arc(26,22,3.5,0,7);c.arc(38,22,3.5,0,7);c.fill();c.fillStyle='#1a0505';c.fillRect(25,30,14,4);
 c.fillStyle='#3a1a14';c.fillRect(10,34,8,20);c.fillRect(46,34,8,20);});
const HUSK_HIT=makeSprite(c=>{c.drawImage(HUSK,0,0);c.globalCompositeOperation='source-atop';c.fillStyle='rgba(255,255,255,.75)';c.fillRect(0,0,64,64);});
const MED=makeSprite(c=>{c.fillStyle='#eeeeee';c.fillRect(16,40,32,22);c.fillStyle='#d11';c.fillRect(29,43,6,16);c.fillRect(24,48,16,6);});
const EXIT=makeSprite(c=>{const g=c.createRadialGradient(32,36,2,32,36,26);g.addColorStop(0,'#eaffd0');g.addColorStop(.5,'#5fe31a');g.addColorStop(1,'rgba(40,160,20,0)');c.fillStyle=g;c.fillRect(0,0,64,64);});
function Grim(){
 const grid=GRIM_MAP.map(r=>r.split(''));const P={x:1.5,y:1.5,a:0};const mons=[],items=[];let ex=null;
 grid.forEach((row,y)=>row.forEach((ch,x)=>{if(ch==='P'){P.x=x+.5;P.y=y+.5;row[x]='.';}else if(ch==='M'){mons.push({x:x+.5,y:y+.5,hp:3,alive:true,cd:0,hurt:0});row[x]='.';}else if(ch==='H'){items.push({x:x+.5,y:y+.5,got:false});row[x]='.';}else if(ch==='E')ex={x:x+.5,y:y+.5};}));
 const S={state:'ready',hp:100,kills:0,score:0,cd:0,flash:0,dmg:0,bob:0};
 const cell=(x,y)=>{const r=grid[Math.floor(y)];if(!r)return '#';const c=r[Math.floor(x)];return c===undefined?'#':c;};
 const solid=(x,y)=>{const c=cell(x,y);return c!=='.'&&c!=='E';};
 function los(ax,ay,bx,by){const d=Math.hypot(bx-ax,by-ay),n=Math.ceil(d/.1);for(let i=1;i<n;i++)if(solid(ax+(bx-ax)*i/n,ay+(by-ay)*i/n))return false;return true;}
 function move(o,dx,dy,r){if(!solid(o.x+dx+Math.sign(dx)*r,o.y))o.x+=dx;if(!solid(o.x,o.y+dy+Math.sign(dy)*r))o.y+=dy;}
 const ZB=new Float32Array(320);
 return {start(){S.state='play';},
 update(dt){
  if(S.state!=='play'){if(hit('a')){if(S.state==='ready')S.state='play';else restart();}return;}
  S.cd-=dt;S.flash=Math.max(0,S.flash-dt);S.dmg=Math.max(0,S.dmg-dt);
  P.a+=((held('right')?1:0)-(held('left')?1:0))*2.7*dt;
  const fw=(held('up')?1:0)-(held('down')?1:0),sp=3.2*dt*fw;move(P,Math.cos(P.a)*sp,Math.sin(P.a)*sp,.25);if(fw)S.bob+=dt*10;
  if(hit('a')&&S.cd<=0){S.cd=.32;S.flash=.08;let tgt=null,bd=99;
   for(const m of mons){if(!m.alive)continue;const dx=m.x-P.x,dy=m.y-P.y,d=Math.hypot(dx,dy);let da=Math.atan2(dy,dx)-P.a;da=Math.atan2(Math.sin(da),Math.cos(da));
    if(Math.abs(da)<Math.atan(.35/d)+.03&&d<bd&&los(P.x,P.y,m.x,m.y)){tgt=m;bd=d;}}
   if(tgt){tgt.hp--;tgt.hurt=.15;if(tgt.hp<=0){tgt.alive=false;S.kills++;S.score+=100;}}}
  for(const m of mons){if(!m.alive)continue;m.hurt=Math.max(0,m.hurt-dt);m.cd-=dt;const dx=P.x-m.x,dy=P.y-m.y,d=Math.hypot(dx,dy);
   if(d<9&&los(m.x,m.y,P.x,P.y)){if(d>.8){const s=1.25*dt;move(m,dx/d*s,dy/d*s,.2);}else if(m.cd<=0){m.cd=.9;S.hp-=11;S.dmg=.3;}}}
  for(const it of items)if(!it.got&&S.hp<100&&Math.hypot(it.x-P.x,it.y-P.y)<.55){it.got=true;S.hp=Math.min(100,S.hp+35);}
  if(S.hp<=0){S.hp=0;S.state='over';save('grim',S.score);}
  else if(cell(P.x,P.y)==='E'){S.state='win';S.score+=S.hp*10+(S.kills===mons.length?2000:0);save('grim',S.score);}
 },
 draw(){const c=ctx;
  let g=c.createLinearGradient(0,0,0,H/2);g.addColorStop(0,'#0e0406');g.addColorStop(1,'#3a1410');c.fillStyle=g;c.fillRect(0,0,W,H/2);
  g=c.createLinearGradient(0,H/2,0,H);g.addColorStop(0,'#1a120e');g.addColorStop(1,'#4a3424');c.fillStyle=g;c.fillRect(0,H/2,W,H/2);
  const dX=Math.cos(P.a),dY=Math.sin(P.a),pX=-dY*.66,pY=dX*.66;
  for(let col=0;col<320;col++){const cm=2*col/320-1,rx=dX+pX*cm,ry=dY+pY*cm;let mx=Math.floor(P.x),my=Math.floor(P.y);
   const ddx=Math.abs(1/rx),ddy=Math.abs(1/ry);let sx,sy,sdx,sdy;
   if(rx<0){sx=-1;sdx=(P.x-mx)*ddx;}else{sx=1;sdx=(mx+1-P.x)*ddx;}
   if(ry<0){sy=-1;sdy=(P.y-my)*ddy;}else{sy=1;sdy=(my+1-P.y)*ddy;}
   let side=0,ch='#',n=0;while(n++<64){if(sdx<sdy){sdx+=ddx;mx+=sx;side=0;}else{sdy+=ddy;my+=sy;side=1;}ch=cell(mx,my);if(ch!=='.'&&ch!=='E')break;}
   const pd=Math.max(.05,side===0?sdx-ddx:sdy-ddy);ZB[col]=pd;const h=Math.min(H*4,H/pd);
   const base=ch==='%'?[130,60,40]:ch==='@'?[70,95,120]:[115,104,92];
   let sh=(side?.68:1)*Math.max(.12,1-pd/11);let wx=side===0?P.y+pd*ry:P.x+pd*rx;wx-=Math.floor(wx);if(wx<.05||wx>.95)sh*=.55;if(Math.abs(wx-.5)<.02&&ch==='@')sh*=1.25;
   c.fillStyle='rgb('+(base[0]*sh|0)+','+(base[1]*sh|0)+','+(base[2]*sh|0)+')';c.fillRect(col*2,(H-h)/2,2,h);}
  const list=[];for(const m of mons)if(m.alive)list.push({x:m.x,y:m.y,img:m.hurt>0?HUSK_HIT:HUSK,s:1});
  for(const it of items)if(!it.got)list.push({x:it.x,y:it.y,img:MED,s:1});if(ex)list.push({x:ex.x,y:ex.y,img:EXIT,s:1});
  const inv=1/(pX*dY-dX*pY);
  list.forEach(o=>o.d=(o.x-P.x)**2+(o.y-P.y)**2);list.sort((a,b)=>b.d-a.d);
  for(const o of list){const rx=o.x-P.x,ry=o.y-P.y,tX=inv*(dY*rx-dX*ry),tY=inv*(-pY*rx+pX*ry);if(tY<=.15)continue;
   const scr=160*(1+tX/tY),size=Math.abs(H/tY),cols=size/2,start=Math.floor(scr-cols/2),end=Math.ceil(scr+cols/2),top=(H-size)/2;
   c.globalAlpha=Math.max(.25,1-tY/12);
   for(let col=Math.max(0,start);col<Math.min(320,end);col++){if(tY>=ZB[col])continue;const srcX=Math.floor((col-(scr-cols/2))/cols*64);if(srcX<0||srcX>63)continue;c.drawImage(o.img,srcX,0,1,64,col*2,top,2,size);}
   c.globalAlpha=1;}
  // gun
  const bx=Math.sin(S.bob)*6,by=Math.abs(Math.cos(S.bob))*6;c.fillStyle='#2a2a30';c.fillRect(W/2-14+bx,H-110+by,28,90);c.fillStyle='#4a4a55';c.fillRect(W/2-8+bx,H-118+by,16,20);
  c.fillStyle='#c8906a';c.fillRect(W/2-24+bx,H-40+by,48,40);
  if(S.flash>0){c.fillStyle='#ffe14d';c.beginPath();for(let i=0;i<10;i++){const a=i*Math.PI/5,r=i%2?10:26;c.lineTo(W/2+bx+Math.cos(a)*r,H-128+by+Math.sin(a)*r);}c.fill();}
  c.strokeStyle='rgba(255,255,255,.7)';c.lineWidth=2;c.beginPath();c.moveTo(W/2-8,H/2);c.lineTo(W/2+8,H/2);c.moveTo(W/2,H/2-8);c.lineTo(W/2,H/2+8);c.stroke();
  if(S.dmg>0){c.fillStyle='rgba(200,0,0,'+(S.dmg*1.2)+')';c.fillRect(0,0,W,H);}
  const ms=5,ox=W-16*ms-10,oy=10;c.globalAlpha=.75;for(let y=0;y<16;y++)for(let x=0;x<16;x++){const ch=grid[y][x];c.fillStyle=ch==='.'?'#2a1a14':ch==='E'?'#5fe31a':'#8a7a6a';c.fillRect(ox+x*ms,oy+y*ms,ms,ms);}
  c.fillStyle='#ffe14d';c.fillRect(ox+P.x*ms-2,oy+P.y*ms-2,4,4);c.globalAlpha=1;
  hud('HEALTH '+S.hp+'%',14,H-14,S.hp>40?'#b9ff6a':'#ff4a4a');hud('HUSKS '+S.kills+'/'+mons.length,170,H-14,'#ffb347');hud('SCORE '+S.score,W-160,H-14);
  if(S.state==='ready')banner('GRIM CORRIDOR',['Clear the husks and find the green exit.','↑ ↓ walk   ← → turn   Space shoot','Press Space (or A) to start'],'#ff7a4a');
  if(S.state==='over')banner('YOU DIED',['Husks cleared '+S.kills+'   Score '+S.score,'Press Space to try again'],'#ff4a4a');
  if(S.state==='win')banner('ESCAPED!',['Final score '+S.score.toLocaleString()+(S.kills===mons.length?'  (all husks bonus!)':''),'Press Space to play again'],'#b9ff6a');
 }};
}


/* ---------------- SOUR SLAM (pinball) ---------------- */
function SourSlam(){
 const L=170,R=470,G=640;
 const walls=[[L,330,L,30],[L,30,L+30,0],[L+30,0,R-30,0],[R-30,0,R,30],[R,30,R,330],[L,300,255,358],[R,300,385,358],[L+40,230,L+40,280],[R-40,230,R-40,280],[L+40,280,240,300],[R-40,280,400,300]];
 const bumpers=[[262,125,18],[378,125,18],[320,195,18]];
 const lanes=[{x:240,lit:false},{x:320,lit:false},{x:400,lit:false}];
 const FL=[{px:255,py:358,len:56,rest:.5,up:-.45,a:.5,w:0,key:'left',dir:1},{px:385,py:358,len:56,rest:.5,up:-.45,a:.5,w:0,key:'right',dir:-1}];
 const S={state:'ready',balls:3,score:0,mult:1,flash:0,launched:false,bumpT:[0,0,0]};
 let B={x:320,y:60,vx:0,vy:0,r:7};
 function serve(){B={x:300+Math.random()*40,y:50,vx:(Math.random()-.5)*160,vy:40,r:7};}
 serve();
 function tip(f){const a=f.dir>0?f.a:Math.PI-f.a;return [f.px+Math.cos(a)*f.len,f.py+Math.sin(a)*f.len];}
 function seg(ax,ay,bx,by,sx,sy,e,svx,svy){const abx=bx-ax,aby=by-ay,t=Math.max(0,Math.min(1,((B.x-ax)*abx+(B.y-ay)*aby)/(abx*abx+aby*aby)));const cx=ax+abx*t,cy=ay+aby*t,dx=B.x-cx,dy=B.y-cy,d=Math.hypot(dx,dy);
  if(d<B.r&&d>0){const nx=dx/d,ny=dy/d;B.x=cx+nx*B.r;B.y=cy+ny*B.r;svx=svx||0;svy=svy||0;let rvx=B.vx-svx,rvy=B.vy-svy;const dot=rvx*nx+rvy*ny;if(dot<0){rvx-=(1+e)*dot*nx;rvy-=(1+e)*dot*ny;B.vx=rvx+svx;B.vy=rvy+svy;}return true;}return false;}
 return {start(){S.state='play';},
 update(dt){
  S.flash=Math.max(0,S.flash-dt);S.bumpT=S.bumpT.map(t=>Math.max(0,t-dt));
  if(S.state!=='play'){if(hit('a')){if(S.state==='ready')S.state='play';else restart();}return;}
  for(const f of FL){const up=held(f.key)||(f.key==='left'?held('b'):held('a'));const tgt=up?f.up:f.rest;const prevA=f.a;const sp=20*dt;f.a=Math.abs(tgt-f.a)<sp?tgt:f.a+Math.sign(tgt-f.a)*sp;f.w=(f.a-prevA)/dt;if(up&&!f.was)clack();f.was=up;}
  const n=6,h=dt/n;
  for(let k=0;k<n;k++){B.vy+=520*h;const sp=Math.hypot(B.vx,B.vy);if(sp>1100){B.vx*=1100/sp;B.vy*=1100/sp;}B.x+=B.vx*h;B.y+=B.vy*h;
   for(const w of walls)seg(w[0],w[1],w[2],w[3],0,0,.5);
   for(let i=0;i<3;i++){const b=bumpers[i],dx=B.x-b[0],dy=B.y-b[1],d=Math.hypot(dx,dy);if(d<b[2]+B.r){const nx=dx/d,ny=dy/d;B.x=b[0]+nx*(b[2]+B.r);B.y=b[1]+ny*(b[2]+B.r);const dot=B.vx*nx+B.vy*ny;B.vx-=dot*nx;B.vy-=dot*ny;B.vx+=nx*420;B.vy+=ny*420;S.score+=100*S.mult;S.bumpT[i]=.15;}}
   for(const f of FL){const[tx,ty]=tip(f);const cx=(B.x+f.px)/2,cy=(B.y+f.py)/2;const w=f.w*(f.dir>0?1:-1);
    const rx=B.x-f.px,ry=B.y-f.py;seg(f.px,f.py,tx,ty,0,0,.3,-w*ry,w*rx);}
   if(B.y<34&&B.vy<0)for(const l of lanes)if(Math.abs(B.x-l.x)<14&&!l.lit){l.lit=true;S.score+=250*S.mult;}}
  if(B.y<H){if(B.x<L+B.r){B.x=L+B.r;B.vx=Math.abs(B.vx);}if(B.x>R-B.r){B.x=R-B.r;B.vx=-Math.abs(B.vx);}if(B.y<B.r){B.y=B.r;B.vy=Math.abs(B.vy);}}
  if(lanes.every(l=>l.lit)){lanes.forEach(l=>l.lit=false);S.mult=Math.min(8,S.mult*2);S.score+=1000;S.flash=.6;}
  if(B.y>H+20){S.balls--;S.mult=1;if(S.balls<=0){S.state='over';save('pin',S.score);}else serve();}
 },
 draw(){const c=ctx;
  c.fillStyle='#1a0a2e';c.fillRect(0,0,W,H);
  c.fillStyle='#2d1650';c.fillRect(L,0,R-L,H);
  c.fillStyle='#3a1d66';for(let y=0;y<H;y+=16)for(let x=L+((y/16)%2)*8;x<R;x+=16)c.fillRect(x,y,8,8);
  c.strokeStyle='#ffcc00';c.lineWidth=4;c.lineCap='round';for(const w of walls){c.beginPath();c.moveTo(w[0],w[1]);c.lineTo(w[2],w[3]);c.stroke();}
  c.fillStyle='#ff6600';c.beginPath();c.moveTo(L+40,230);c.lineTo(L+40,280);c.lineTo(240,300);c.fill();c.beginPath();c.moveTo(R-40,230);c.lineTo(R-40,280);c.lineTo(400,300);c.fill();
  for(const l of lanes){c.fillStyle=l.lit?'#66ff33':'#555';c.fillRect(l.x-10,14,20,8);}
  bumpers.forEach((b,i)=>{c.fillStyle=S.bumpT[i]>0?'#ffffff':'#ff2d87';c.beginPath();c.arc(b[0],b[1],b[2],0,7);c.fill();c.fillStyle='#ffe14d';c.beginPath();c.arc(b[0],b[1],8,0,7);c.fill();});
  c.strokeStyle='#ffffff';c.lineWidth=10;for(const f of FL){const[tx,ty]=tip(f);c.beginPath();c.moveTo(f.px,f.py);c.lineTo(tx,ty);c.stroke();}
  c.strokeStyle='#13a9dc';c.lineWidth=5;for(const f of FL){const[tx,ty]=tip(f);c.beginPath();c.moveTo(f.px,f.py);c.lineTo(tx,ty);c.stroke();}
  c.fillStyle='#ddd';c.beginPath();c.arc(B.x,B.y,B.r,0,7);c.fill();c.fillStyle='#fff';c.fillRect(B.x-3,B.y-4,3,3);
  c.fillStyle='#000';c.fillRect(0,0,L-8,H);c.fillRect(R+8,0,W-R-8,H);
  c.font='bold 22px "Arial Black", Impact, sans-serif';c.fillStyle='#ff6600';c.fillText('SOUR',22,60);c.fillText('SLAM',22,86);
  hud('SCORE',20,140);hud(String(S.score),20,162,'#ffe14d');hud('BALLS '+S.balls,20,200);hud('x'+S.mult,20,230,'#66ff33');
  hud('← / B  left',R+24,140);hud('→ / A  right',R+24,164);hud('Light all 3',R+24,210,'#66ff33');hud('top lanes',R+24,230,'#66ff33');
  if(S.flash>0){c.fillStyle='rgba(255,255,0,'+S.flash*.5+')';c.fillRect(L,0,R-L,H);}
  if(S.state==='ready')banner('SOUR SLAM',['← or B = left flipper   → or A = right flipper','Light all three top lanes to double your points','Press Space (or A) to start'],'#ff8a00');
  if(S.state==='over')banner('TILT! GAME OVER',['Score '+S.score.toLocaleString(),'Press Space to play again'],'#ff5fa2');
 }};
}

/* ---------------- BUBBLE POP (match-3) ---------------- */
function BubblePop(){
 const N=8,CS=44,OX=(W-N*CS)/2,OY=(H-N*CS)/2+4,COL=['#ff2d87','#ffcc00','#33cc33','#13a9dc','#9b3cff','#ff6600'];
 const S={state:'ready',score:0,time:90,cx:3,cy:3,sel:null,combo:0,busy:0,pops:[]};
 const rnd=()=>Math.random()*COL.length|0;
 let g=[];for(let y=0;y<N;y++){g[y]=[];for(let x=0;x<N;x++){let v;do{v=rnd();}while((x>1&&g[y][x-1].v===v&&g[y][x-2].v===v)||(y>1&&g[y-1][x].v===v&&g[y-2][x].v===v));g[y][x]={v,dy:0};}}
 function matches(){const m=new Set();for(let y=0;y<N;y++)for(let x=0;x<N-2;x++){const v=g[y][x].v;if(v>=0&&g[y][x+1].v===v&&g[y][x+2].v===v){m.add(y*N+x);m.add(y*N+x+1);m.add(y*N+x+2);}}
  for(let x=0;x<N;x++)for(let y=0;y<N-2;y++){const v=g[y][x].v;if(v>=0&&g[y+1][x].v===v&&g[y+2][x].v===v){m.add(y*N+x);m.add((y+1)*N+x);m.add((y+2)*N+x);}}return m;}
 function swap(a,b){const t=g[a[1]][a[0]];g[a[1]][a[0]]=g[b[1]][b[0]];g[b[1]][b[0]]=t;}
 function resolve(){let m=matches();if(!m.size)return false;S.combo++;S.score+=m.size*10*S.combo;
  for(const k of m){const x=k%N,y=k/N|0;S.pops.push({x:OX+x*CS+CS/2,y:OY+y*CS+CS/2,t:0,c:COL[g[y][x].v]});g[y][x].v=-1;}
  for(let x=0;x<N;x++){let wy=N-1;for(let y=N-1;y>=0;y--){if(g[y][x].v>=0){if(wy!==y){g[wy][x]={v:g[y][x].v,dy:(wy-y)*CS};g[y][x]={v:-1,dy:0};}wy--;}}
   for(let y=wy;y>=0;y--)g[y][x]={v:rnd(),dy:(wy+1)*CS+20};}
  clack();return true;}
 function trySwap(a,b){swap(a,b);if(!matches().size){swap(a,b);S.shake=.2;return;}S.combo=0;S.busy=.25;}
 function hasMove(){for(let y=0;y<N;y++)for(let x=0;x<N;x++)for(const[dx,dy]of[[1,0],[0,1]]){const x2=x+dx,y2=y+dy;if(x2>=N||y2>=N)continue;swap([x,y],[x2,y2]);const ok=matches().size>0;swap([x,y],[x2,y2]);if(ok)return true;}return false;}
 function shuffle(){do{for(let y=0;y<N;y++)for(let x=0;x<N;x++)g[y][x]={v:rnd(),dy:H};}while(matches().size||!hasMove());}
 function pick(x,y){if(S.sel){const dx=Math.abs(S.sel[0]-x),dy=Math.abs(S.sel[1]-y);if(dx+dy===1){trySwap(S.sel,[x,y]);S.sel=null;return;}}S.sel=[x,y];}
 return {start(){S.state='play';},
 pointer(px,py){if(S.state!=='play'){if(S.state==='ready')S.state='play';return;}if(S.busy>0)return;const x=Math.floor((px-OX)/CS),y=Math.floor((py-OY)/CS);if(x>=0&&y>=0&&x<N&&y<N){S.cx=x;S.cy=y;pick(x,y);}},
 update(dt){
  for(const r of g)for(const c of r)c.dy=Math.max(0,c.dy-dt*600);S.pops=S.pops.filter(p=>(p.t+=dt)<.35);S.shake=Math.max(0,(S.shake||0)-dt);
  if(S.state!=='play'){if(hit('a')){if(S.state==='ready')S.state='play';else restart();}return;}
  S.time-=dt;if(S.time<=0){S.time=0;S.state='over';save('pop',S.score);return;}
  if(S.busy>0){S.busy-=dt;if(S.busy<=0){if(resolve())S.busy=.3;else if(!hasMove())shuffle();}return;}
  if(hit('left'))S.cx=Math.max(0,S.cx-1);if(hit('right'))S.cx=Math.min(N-1,S.cx+1);if(hit('up'))S.cy=Math.max(0,S.cy-1);if(hit('down'))S.cy=Math.min(N-1,S.cy+1);
  if(hit('a'))pick(S.cx,S.cy);if(hit('b'))S.sel=null;
 },
 draw(){const c=ctx;c.fillStyle='#ffe9f3';c.fillRect(0,0,W,H);c.fillStyle='#ffd0e4';for(let y=0;y<H;y+=24)for(let x=((y/24)%2)*12;x<W;x+=24)c.fillRect(x,y,4,4);
  const sx=S.shake?Math.sin(S.shake*80)*4:0;
  c.fillStyle='#663399';c.fillRect(OX-6+sx,OY-6,N*CS+12,N*CS+12);c.fillStyle='#2b0b4f';c.fillRect(OX+sx,OY,N*CS,N*CS);
  c.save();c.beginPath();c.rect(OX,OY,N*CS,N*CS);c.clip();
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const cell=g[y][x];if(cell.v<0)continue;const px=OX+x*CS+CS/2+sx,py=OY+y*CS+CS/2-cell.dy;
   c.fillStyle=COL[cell.v];c.beginPath();c.arc(px,py,17,0,7);c.fill();c.fillStyle='rgba(255,255,255,.7)';c.fillRect(px-9,py-10,6,5);c.fillStyle='rgba(0,0,0,.2)';c.beginPath();c.arc(px+3,py+4,13,0,Math.PI);c.fill();}
  c.restore();
  for(const p of S.pops){c.strokeStyle=p.c;c.lineWidth=3;c.beginPath();c.arc(p.x,p.y,10+p.t*80,0,7);c.stroke();}
  if(S.state==='play'){c.strokeStyle='#fff';c.lineWidth=3;c.strokeRect(OX+S.cx*CS+2,OY+S.cy*CS+2,CS-4,CS-4);
   if(S.sel){c.strokeStyle='#ffcc00';c.setLineDash([5,3]);c.strokeRect(OX+S.sel[0]*CS+5,OY+S.sel[1]*CS+5,CS-10,CS-10);c.setLineDash([]);}}
  hud('SCORE',14,40,'#663399');hud(String(S.score),14,62,'#ff2d87');hud('TIME',W-110,40,'#663399');hud(Math.ceil(S.time)+'s',W-110,62,S.time<15?'#ff3300':'#ff2d87');
  if(S.combo>1&&S.busy>0)hud('COMBO x'+S.combo,14,110,'#ff6600');
  if(S.state==='ready')banner('BUBBLE POP',['Swap two gumballs side by side to line up 3 or more.','Click or tap two gumballs, or arrows + Space','Press Space (or tap) to start'],'#ff9de0');
  if(S.state==='over')banner('TIME UP!',['Score '+S.score.toLocaleString(),'Press Space to play again'],'#ffe14d');
 }};
}
cv.addEventListener('pointerdown',e=>{if(pop||!game||!game.pointer)return;const r=cv.getBoundingClientRect();game.pointer((e.clientX-r.left)*W/r.width,(e.clientY-r.top)*H/r.height);});


const MAKERS={bolt:BoltRush,petal:PetalStorm,grim:Grim,pin:SourSlam,pop:BubblePop};
// attract screen
(function(){const g=ctx.createRadialGradient(320,160,20,320,200,380);g.addColorStop(0,'#6a1fb3');g.addColorStop(1,'#14041f');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
 ctx.textAlign='center';ctx.font='bold 46px "Arial Black", Impact, sans-serif';ctx.fillStyle='#ff2d87';ctx.fillText('ZAPJAW ARCADE',323,183);ctx.fillStyle='#ffe14d';ctx.fillText('ZAPJAW ARCADE',320,180);
 ctx.font='16px Verdana, sans-serif';ctx.fillStyle='#e8d8ff';ctx.fillText('Pick a game below and press Play',320,220);ctx.textAlign='left';})();
function fromHash(){const id=decodeURIComponent(location.hash.slice(1));if(id&&(POPS[id]||MAKERS[id]))launch(id);}
addEventListener('hashchange',fromHash);fromHash();
})();
