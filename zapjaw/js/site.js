// Zapjaw Arcade shared page code: visit counter, high scores, shoutbox, button clicks.
(function(){
const GAMES=[['gum-golf','Gum Golf'],['brick-chew','Brick Chew'],['sky-hopper','Sky Hopper'],['whack-a-gum','Whack-a-Gum'],['meteor-dodge','Meteor Dodge'],['sour-pong','Sour Pong'],['hop-lane','Hop Lane'],['gumdrop-catch','Gumdrop Catch'],['hoop-flick','Hoop Flick'],['star-pop','Star Pop'],['bolt','Bolt Rush'],['petal','Petal Storm'],['grim','Grim Corridor'],['pin','Sour Slam'],['pop','Bubble Pop']];
window.ZJ_GAMES=GAMES;
const best=id=>{try{return +(localStorage.getItem('zj_best_'+id)||0)}catch(e){return 0}};
// visit counter (this computer only)
(function(){const el=document.getElementById('counter');if(!el)return;let n=1;try{n=(+(localStorage.getItem('zj_visits')||0))+1;localStorage.setItem('zj_visits',String(n));}catch(e){}el.textContent='';for(const d of String(n).padStart(5,'0')){const sp=document.createElement('span');sp.textContent=d;el.appendChild(sp);}})();
// high score lists: <ul id="scores"> in the sidebar, <tbody id="scoretable"> on the scores page
function renderAll(){
 const ul=document.getElementById('scores');
 if(ul&&!document.getElementById('screen')){ul.textContent='';GAMES.map(([id,n])=>[id,n,best(id)]).sort((a,b)=>b[2]-a[2]).slice(0,+(ul.dataset.max||15)).forEach(([id,n,b])=>{const li=document.createElement('li');const a=document.createElement('a');a.href='play.html#'+id;a.textContent=n;const v=document.createElement('b');v.textContent=b?b.toLocaleString():'-';li.append(a,v);ul.appendChild(li);});}
 const tb=document.getElementById('scoretable');
 if(tb){tb.textContent='';let total=0,played=0;GAMES.forEach(([id,n],i)=>{const b=best(id);total+=b;if(b)played++;const tr=document.createElement('tr');const c=[String(i+1),n,b?b.toLocaleString():'not played yet'];c.forEach((t,k)=>{const td=document.createElement('td');if(k===1){const a=document.createElement('a');a.href='play.html#'+id;a.textContent=t;td.appendChild(a);}else td.textContent=t;tr.appendChild(td);});tb.appendChild(tr);});
  const sum=document.getElementById('scoresum');if(sum)sum.textContent='You have played '+played+' of '+GAMES.length+' games. Total points: '+total.toLocaleString()+'.';}
 const rank=document.getElementById('rank');
 if(rank){const played=GAMES.filter(([id])=>best(id)).length;const R=[[0,'Newbie'],[3,'Gum Chewer'],[6,'Sour Slugger'],[10,'Candy Champ'],[15,'Zapjaw Legend']];let r=R[0][1];for(const [k,v] of R)if(played>=k)r=v;rank.textContent=r;}
}
renderAll();addEventListener('storage',renderAll);addEventListener('focus',renderAll);
const clr=document.getElementById('clearScores');
if(clr)clr.addEventListener('click',()=>{if(!clr.dataset.sure){clr.dataset.sure='1';clr.textContent='Click again to erase';return;}try{GAMES.forEach(([id])=>localStorage.removeItem('zj_best_'+id));}catch(e){}clr.textContent='Scores erased';delete clr.dataset.sure;renderAll();});
// a short button click sound on every PLAY button
let actx=null;function clack(){try{actx=actx||new (window.AudioContext||window.webkitAudioContext)();const t=actx.currentTime,o=actx.createOscillator(),g=actx.createGain();o.type='square';o.frequency.setValueAtTime(220,t);o.frequency.exponentialRampToValueAtTime(70,t+.06);g.gain.setValueAtTime(.12,t);g.gain.exponentialRampToValueAtTime(.001,t+.08);o.connect(g).connect(actx.destination);o.start(t);o.stop(t+.09);}catch(e){}}
if(!document.getElementById('screen'))document.querySelectorAll('a.play').forEach(a=>a.addEventListener('pointerdown',clack));
})();
/* ---------------- SHOUTBOX ---------------- */
(function(){
 const list=document.getElementById('shouts');if(!list)return;const _=0,inp=document.getElementById('shoutText'),btn=document.getElementById('shoutBtn'),note=document.getElementById('shoutNote');
 const RULE='140 letters max. One shout every 30 seconds. No links.';
 function sys(t){list.textContent='';const li=document.createElement('li');li.className='sys';li.textContent=t;list.appendChild(li);}
 function off(t){inp.disabled=btn.disabled=true;note.textContent=t;}
 if(!window.claude||typeof window.claude.use!=='function'){sys('The shoutbox only works on the Claude version of this page.');off(RULE);return;}
 sys('Loading shouts…');inp.disabled=btn.disabled=true;
 const timer=setTimeout(()=>sys('Shouts are taking a while to load.'),10000);
 Promise.all([window.claude.use('db'),window.claude.use('user')]).then(async([db,user])=>{
  if(!db||!user){clearTimeout(timer);sys('Sign in to Claude to read and post shouts.');off(RULE);return;}
  const me=await user.id();const canWrite=await user.can('data.write');
  let mine=null,lastPost=0;try{lastPost=+(localStorage.getItem('zj_lastshout')||0);}catch(e){}
  if(canWrite===false)off('You can read the shoutbox. Ask the site owner for Contributor access to post.');else{inp.disabled=btn.disabled=false;note.textContent=RULE;}
  const ago=t=>{const s=Math.max(0,(Date.now()-t)/1000|0);return s<60?'just now':s<3600?(s/60|0)+'m ago':s<86400?(s/3600|0)+'h ago':(s/86400|0)+'d ago';};
  let seq=0;
  db.collection('shouts').onSnapshot(async snap=>{clearTimeout(timer);const my=++seq;const all=[];
   for(const d of snap.docs){const v=d.data()||{};if(d.id===me&&!snap.metadata?.fromCache)mine=v;
    const msgs=Array.isArray(v.msgs)?v.msgs.slice(-5):[];for(const m of msgs)if(m&&typeof m.text==='string'&&typeof m.t==='number')all.push({by:d.id,text:m.text.slice(0,140),t:m.t});}
   all.sort((a,b)=>b.t-a.t);const show=all.slice(0,+(list.dataset.max||40));
   let ps={};try{ps=await user.profiles([...new Set(show.map(s=>s.by))])||{};}catch(e){}
   if(my!==seq)return;
   if(!show.length){sys('No shouts yet. Be the first!');return;}
   list.textContent='';for(const s of show){const li=document.createElement('li');const b=document.createElement('b');b.textContent=((ps[s.by]&&ps[s.by].name)||'Someone')+': ';const sp=document.createElement('span');sp.textContent=s.text+' ';const i=document.createElement('i');i.textContent=ago(s.t);li.append(b,sp,i);list.appendChild(li);}
  },()=>{clearTimeout(timer);sys('The shoutbox could not load right now.');});
  async function post(){
   let text=(inp.value||'').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g,'').replace(/\s+/g,' ').trim();
   if(!text)return;if(text.length>140){note.textContent='That shout is too long (140 letters max).';return;}
   if(/https?:|www\.|\.(com|net|org|ru|xyz|io)\b/i.test(text)){note.textContent='Links are not allowed in the shoutbox.';return;}
   if(/(.)\1{9,}/.test(text)){note.textContent='Easy on the repeated letters!';return;}
   const wait=30000-(Date.now()-lastPost);if(wait>0){note.textContent='Wait '+Math.ceil(wait/1000)+'s before shouting again.';return;}
   btn.disabled=true;note.textContent='Posting…';
   try{const ref=db.doc('shouts/'+me);const cur=await ref.get();const old=cur.exists&&Array.isArray(cur.data().msgs)?cur.data().msgs:[];
    const last=old[old.length-1];if(last&&last.text===text){note.textContent='You already said that!';btn.disabled=false;return;}
    await ref.set({msgs:old.slice(-4).concat([{t:Date.now(),text}])});
    lastPost=Date.now();try{localStorage.setItem('zj_lastshout',String(lastPost));}catch(e){}
    inp.value='';note.textContent='Shouted!';}
   catch(e){note.textContent='Your shout did not post. You may not have permission to post here.';}
   btn.disabled=false;}
  btn.addEventListener('click',post);inp.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();post();}});
  inp.addEventListener('keydown',e=>e.stopPropagation());inp.addEventListener('keyup',e=>e.stopPropagation());
 });
})();

/* ---------------- ONLINE HIGH SCORES AND PLAYERS ---------------- */
(function(){
 const GAMES=window.ZJ_GAMES||[];const NAME=Object.fromEntries(GAMES);
 const MAX=10000000;
 const box=document.getElementById('onlineBox'),pick=document.getElementById('lbGame'),lb=document.getElementById('leaderboard'),legends=document.getElementById('legends'),
  nickIn=document.getElementById('nick'),nickBtn=document.getElementById('nickBtn'),prof=document.getElementById('profile'),onote=document.getElementById('onlineNote');
 const say=t=>{if(onote)onote.textContent=t;};
 let db=null,user=null,me=null,mine=null,canWrite=null,pending={},writing=false,players=[];
 // called by the game player whenever a new personal best is saved on this computer
 window.ZJ_submit=function(id,score){score=Math.floor(+score||0);if(!NAME[id]||score<=0||score>MAX)return;if(!pending[id]||score>pending[id])pending[id]=score;flush();};
 async function flush(){
  if(!db||!me||writing||canWrite===false)return;const ids=Object.keys(pending);if(!ids.length)return;
  writing=true;const batch=pending;pending={};
  try{const ref=db.doc('players/'+me);const cur=await ref.get();const v=cur.exists?{...cur.data()}:{};const best={...(v.best||{})};let changed=false;
   for(const id of ids){if(!(best[id]>=batch[id])){best[id]=batch[id];changed=true;}}
   if(changed||!cur.exists){await ref.set({nick:typeof v.nick==='string'?v.nick:'',joined:v.joined||Date.now(),seen:Date.now(),best});}
  }catch(e){for(const id of ids)if(!pending[id]||batch[id]>pending[id])pending[id]=batch[id];say('Your score could not be sent to the online table just now.');}
  writing=false;if(Object.keys(pending).length)setTimeout(flush,3000);}
 function localBests(){const o={};for(const [id] of GAMES){let b=0;try{b=+(localStorage.getItem('zj_best_'+id)||0)}catch(e){}if(b>0&&b<=MAX)o[id]=Math.floor(b);}return o;}
 async function names(ids){let ps={};try{ps=await user.profiles(ids)||{};}catch(e){}return ps;}
 function who(p,ps){const n=(typeof p.nick==='string'&&p.nick.trim())?p.nick.trim().slice(0,16):'';const real=(ps[p.id]&&ps[p.id].name)||'Someone';return n?n+' ('+real+')':real;}
 function row(tbody,cells){const tr=document.createElement('tr');for(const c of cells){const td=document.createElement('td');td.textContent=c;tr.appendChild(td);}tbody.appendChild(tr);}
 async function render(){
  const ids=players.map(p=>p.id);const ps=await names(ids);
  if(lb&&pick){const gid=pick.value;const top=players.filter(p=>p.best&&p.best[gid]>0).sort((a,b)=>b.best[gid]-a.best[gid]).slice(0,10);lb.textContent='';
   if(!top.length)row(lb,['-','No scores yet. Be the first!','']);top.forEach((p,i)=>row(lb,[String(i+1),who(p,ps)+(p.id===me?'  < you':''),p.best[gid].toLocaleString()]));}
  if(legends){const tot=players.map(p=>({p,t:Object.entries(p.best||{}).reduce((s,[k,v])=>s+(NAME[k]&&v>0&&v<=MAX?v:0),0),n:Object.keys(p.best||{}).filter(k=>NAME[k]).length})).filter(x=>x.t>0).sort((a,b)=>b.t-a.t).slice(0,10);legends.textContent='';
   if(!tot.length)row(legends,['-','No players yet.','','']);tot.forEach((x,i)=>row(legends,[String(i+1),who(x.p,ps)+(x.p.id===me?'  < you':''),String(x.n),x.t.toLocaleString()]));}
  if(prof){const v=mine||{};const n=Object.keys(v.best||{}).filter(k=>NAME[k]).length;const t=Object.values(v.best||{}).reduce((s,x)=>s+(x>0&&x<=MAX?x:0),0);
   const place=players.map(p=>({id:p.id,t:Object.values(p.best||{}).reduce((s,x)=>s+(x>0&&x<=MAX?x:0),0)})).filter(x=>x.t>0).sort((a,b)=>b.t-a.t).findIndex(x=>x.id===me);
   prof.textContent=mine?('Online name: '+who({...v,id:me},ps)+'. Games on the table: '+n+'. Online points: '+t.toLocaleString()+(place>=0?'. Place: #'+(place+1)+' of '+players.filter(p=>Object.keys(p.best||{}).length).length:'')+'.'):'You are not on the online table yet. Play any game and your best scores are sent automatically.';}
 }
 if(!box&&!document.getElementById('screen'))return; // only the scores page and the player need the online table
 if(pick&&pick.options&&!pick.options.length)for(const [id,n] of GAMES){const o=document.createElement('option');o.value=id;o.textContent=n;pick.appendChild(o);}
 if(!window.claude||typeof window.claude.use!=='function'){say('The online high score table works on the Claude version of this site. Your scores are still saved on this computer.');if(nickIn)nickIn.disabled=nickBtn.disabled=true;return;}
 say('Loading the online table...');
 Promise.all([window.claude.use('db'),window.claude.use('user')]).then(async([d,u])=>{
  if(!d||!u){say('Sign in to Claude to join the online high score table.');if(nickIn)nickIn.disabled=nickBtn.disabled=true;return;}
  db=d;user=u;me=await user.id();canWrite=await user.can('data.write');
  if(canWrite===false){say('You can see the online table. Ask the site owner for Contributor access to put your scores on it.');if(nickIn)nickIn.disabled=nickBtn.disabled=true;}
  else{const lb0=localBests();for(const k in lb0)window.ZJ_submit(k,lb0[k]);say('Your best scores are sent to the online table automatically.');}
  if(pick)pick.addEventListener('change',render);
  db.collection('players').onSnapshot(snap=>{players=[];for(const doc of snap.docs){const v=doc.data()||{};const best={};for(const [k,s] of Object.entries(v.best||{}))if(NAME[k]&&typeof s==='number'&&s>0&&s<=MAX)best[k]=Math.floor(s);players.push({id:doc.id,nick:typeof v.nick==='string'?v.nick:'',best});if(doc.id===me&&!snap.metadata?.fromCache)mine=v;}
   if(nickIn&&mine&&document.activeElement!==nickIn&&!nickIn.value)nickIn.value=typeof mine.nick==='string'?mine.nick:'';render();},()=>say('The online table could not load right now.'));
  if(nickBtn)nickBtn.addEventListener('click',async()=>{let n=(nickIn.value||'').replace(/[^A-Za-z0-9 _.\-]/g,'').replace(/\s+/g,' ').trim().slice(0,16);
   if(/https?|www\.|\.(com|net|org)/i.test(n)){say('Nicknames cannot have links.');return;}
   nickBtn.disabled=true;try{const ref=db.doc('players/'+me);const cur=await ref.get();const v=cur.exists?{...cur.data()}:{};await ref.set({nick:n,joined:v.joined||Date.now(),seen:Date.now(),best:v.best||{}});nickIn.value=n;say(n?'Nickname saved.':'Nickname cleared.');}catch(e){say('Your nickname could not be saved. You may not have permission to post here.');}nickBtn.disabled=false;});
  if(nickIn)nickIn.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter')nickBtn.click();});
 });
})();
