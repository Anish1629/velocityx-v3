'use strict';
const UI=(()=>{
const el=(tag,attrs,...kids)=>{const e=document.createElement(tag);for(const k in attrs||{}){if(k.startsWith('on'))e[k]=attrs[k];else if(k==='class')e.className=attrs[k];else e.setAttribute(k,attrs[k]);}e.append(...kids.filter(x=>x!==null&&x!==undefined));return e;};
const btn=(label,fn,cls)=>el('button',{class:cls||'',type:'button',onclick:()=>{Sound.start();Sound.beep(520,.05,.08);fn();}},label);
const money=n=>Math.round(n).toLocaleString()+' cr';
const fmt=t=>t==null?'–':`${Math.floor(t/60)}:${(t%60).toFixed(2).padStart(5,'0')}`;
let capture=null,showMap=false,toastT;
const panel=$('panel');
function screen(title,body,opts={}){
  panel.replaceChildren();panel.className=opts.cls||'';panel.hidden=false;$('hud').hidden=true;
  panel.append(el('header',null,opts.back===false?null:btn('‹ Back',opts.back||menu,'back'),el('h2',null,title),el('span',{class:'credits'},money(S.credits))),el('div',{class:'body'},...body));
}
function inMenu(){G.state='menu';clearRace();if(G.mesh){scene.remove(G.mesh);G.mesh=null;}Sound.update(null);}
function menu(){
  inMenu();if(showId!==S.car||!showcase)showCar(S.car);save();
  panel.replaceChildren();panel.className='main';panel.hidden=false;$('hud').hidden=true;
  panel.append(el('h1',null,'VELOCITY ',el('b',null,'X')),el('nav',null,
    btn('Play',play,'primary'),btn('Career',career),btn('Open World',()=>go({mode:'free'})),btn('Garage',garage),btn('Car Collection',()=>collection('All')),btn('Customization',()=>customise('paint')),btn('Settings',()=>settings()),btn('Statistics',stats),btn('Exit',exit)),
    el('p',{class:'now'},`${CARS[S.car].name} · ${money(S.credits)}`));
}
function exit(){inMenu();screen('Progress saved',[el('p',null,'You can close this tab. Your credits, cars and records are stored in this browser.')]);}
function go(o){panel.hidden=true;startSession(o);}
function drive(){panel.hidden=true;$('hud').hidden=false;document.activeElement?.blur();window.focus();}

/* ---- play ---- */
const sel={mode:'quick',track:'apex',laps:2,ai:5,diff:1,weather:'Clear',time:14};
const MODES={quick:['Quick Race','Your car, any track, your rules'],circuit:['Circuit Racing','Multi-lap racing at Apex International'],street:['Street Racing','Night racing through the city'],drift:['Drift Challenge','90 seconds of score attack'],time:['Time Trial','Beat your record and the medal times'],drag:['Drag Race','Head to head over 600 m'],formula:['Formula Championship','Three rounds in open-wheel cars']};
function play(){
  inMenu();screen('Play',[el('div',{class:'cards'},...Object.entries(MODES).map(([k,[n,d]])=>el('button',{class:'card',type:'button',onclick:()=>{sel.mode=k;k==='formula'?formula():setup();}},el('strong',null,n),el('span',null,d))))]);
}
function pick(label,key,options,after){
  const s=el('select',{onchange:e=>{const v=e.target.value;sel[key]=isNaN(+v)?v:+v;after&&after();}},...options.map(([v,n])=>{const o=el('option',{value:v},n);if(String(sel[key])===String(v))o.selected=true;return o;}));
  return el('label',null,el('span',null,label),s);
}
function setup(){
  const m=sel.mode;
  if(m==='circuit')sel.track='apex';if(m==='street')sel.track='city';if(m==='drag')sel.track='drag';
  if(sel.track==='drag'&&m!=='drag')sel.track='apex';
  const fixed=['circuit','street','drag'].includes(m);
  const tracks=Object.values(World.tracks).filter(t=>t.id!=='drag').map(t=>[t.id,t.name]);
  const closed=World.tracks[sel.track].closed;
  const key=sel.track+':'+m,rec=S.records[key];
  screen(MODES[m][0],[el('p',{class:'sub'},TRACK_INFO[sel.track]),
    el('div',{class:'form'},fixed?null:pick('Track','track',tracks,setup),
      closed&&!['drift','drag'].includes(m)?pick('Laps','laps',[1,2,3,5,8].map(v=>[v,v])):null,
      ['quick','circuit','street'].includes(m)?pick('Opponents','ai',[1,3,5,7].map(v=>[v,v])):null,
      !['time','drift'].includes(m)?pick('Difficulty','diff',AI.LEVELS.map((l,i)=>[i,l.name])):null,
      pick('Weather','weather',WEATHERS.map(w=>[w,w])),
      pick('Time of day','time',[[6.6,'Sunrise'],[14,'Day'],[17.8,'Sunset'],[22,'Night']])),
    m==='time'?el('p',null,`Medals: gold ${fmt(TARGETS[sel.track]*.9)}, silver ${fmt(TARGETS[sel.track])}, bronze ${fmt(TARGETS[sel.track]*1.15)}. Times count one lap.`):null,
    rec?el('p',null,'Your record: '+(m==='drift'?rec.toLocaleString():fmt(rec))):null,
    el('p',null,`Driving: ${CARS[S.car].name}`),
    el('div',{class:'row'},btn('Change car',()=>garage(setup)),btn('Start',()=>go({...sel,laps:m==='time'?3:sel.laps}),'primary'))],{back:play});
}
function formula(){
  const owned=S.owned.filter(i=>CARS[i].body==='formula');
  screen('Formula Championship',[el('p',null,'Three rounds: Apex International, Coast Highway, Neon Streets. Points 25-18-15-12-10-8. Winning the title pays 80,000 cr.'),
    el('div',{class:'form'},pick('Difficulty','diff',AI.LEVELS.map((l,i)=>[i,l.name]))),
    owned.length?el('div',{class:'row'},...owned.map(i=>btn('Race the '+CARS[i].name,()=>{S.car=i;showId=-1;round({round:0,points:{}});},'primary')))
      :el('div',null,el('p',null,'You need a Formula car. The Apex Junior costs 60,000 cr.'),btn('Open collection',()=>collection('Formula')))],{back:play});
}
function round(champ){go({mode:'formula',track:['apex','coast','city'][champ.round],laps:champ.round===1?1:2,ai:5,diff:sel.diff,prize:30000,champ,time:[14,17.8,22][champ.round],weather:champ.round===2?'Cloudy':'Clear'});}

/* ---- career ---- */
function career(){
  inMenu();showCar(S.car);
  screen('Career',[el('p',{class:'sub'},'Finish in the top three to unlock the next event.'),el('ol',{class:'career'},...CAREER.map((e,i)=>{
    const hp=CARS[S.car].hp,ok=hp>=e.cls[0]&&hp<=e.cls[1]&&CARS[S.car].body!=='formula';
    return el('li',{class:i>S.career?'locked':''},el('div',null,el('strong',null,e.name+(i<S.career?' ✓':'')),el('span',null,`${World.tracks[e.track].name} · ${e.laps} lap(s) · ${AI.LEVELS[e.diff].name} · ${e.cls[0]}–${e.cls[1]} hp · ${money(e.prize)}`)),
      i>S.career?el('span',null,'Locked'):ok?btn('Race',()=>go({mode:'career',...e,career:i}),'primary'):btn('Change car',()=>garage(career)));}))]);
}

/* ---- garage and collection ---- */
function bars(s,before){
  const rows=[['Power',s.hp,1800,'hp'],['Top speed',s.top,470,'km/h'],['0–100',Physics.zeroTo100(s),8,'s'],['Weight',s.mass,2400,'kg'],['Grip',s.grip,2.2,'g'],['Downforce',s.df,5.5,'']];
  const old=before&&[before.hp,before.top,Physics.zeroTo100(before),before.mass,before.grip,before.df];
  return el('div',{class:'bars'},...rows.map(([n,v,max,u],i)=>{const f=x=>['0–100','Grip','Downforce'].includes(n)?x.toFixed(2):Math.round(x);
    const changed=old&&Math.abs(old[i]-v)>.004;
    return el('div',{class:'bar'},el('span',null,n),el('i',null,el('em',{style:`width:${Math.min(100,v/max*100)}%`})),el('b',{class:changed?'up':''},(changed?f(old[i])+' → ':'')+f(v)+' '+u));}));
}
function garage(back){
  const ret=typeof back==='function'?back:menu;inMenu();
  if(!S.owned.includes(showId))showCar(S.car);
  const c=CARS[showId];
  screen('Garage',[el('h3',null,c.name),el('p',{class:'sub'},`${c.drive} · ${c.cyl?c.cyl+' cylinders':'electric'}${c.turbo?' · forced induction':''}`),bars(specOf(c.id)),
    el('div',{class:'row'},btn('Customize',()=>customise('paint')),btn('Upgrade',()=>customise('upgrades')),btn(S.car===c.id?'Selected':'Select',()=>{S.car=c.id;save();ret===menu?garage():ret();},'primary')),
    el('p',null,'Your cars (drag the car to rotate it)'),el('div',{class:'list'},...S.owned.map(i=>btn(CARS[i].name,()=>{showCar(i);garage(back);},i===showId?'on':'')))],{cls:'side',back:ret});
}
function collection(cat){
  inMenu();if(showId<0)showCar(S.car);const c=CARS[showId],own=S.owned.includes(c.id);
  screen('Car Collection',[el('div',{class:'tabs'},...['All','Isar','Supercar','Hypercar','Stahl','Formula','Street'].map(k=>btn(k,()=>{const first=CARS.find(x=>k==='All'||x.cat===k);showCar(first.id);collection(k);},k===cat?'on':''))),
    el('h3',null,c.name),bars(specOf(c.id)),
    own?el('div',{class:'row'},btn(S.car===c.id?'Selected':'Select',()=>{S.car=c.id;save();collection(cat);},'primary'))
      :el('div',{class:'row'},el('span',null,money(c.price)),btn(S.credits>=c.price?'Buy':'Not enough credits',()=>{if(S.credits<c.price)return;S.credits-=c.price;S.owned.push(c.id);S.car=c.id;save();collection(cat);},'primary')),
    el('div',{class:'list'},...CARS.filter(x=>cat==='All'||x.cat===cat).map(x=>btn(`${x.name}${S.owned.includes(x.id)?' ✓':''}`,()=>{showCar(x.id);collection(cat);},x.id===showId?'on':'')))],{cls:'side'});
}
const cosmeticCost=2000;
function customise(tab){
  inMenu();if(!S.owned.includes(showId))showCar(S.car);const id=showId,c=CARS[id],cfg=cfgOf(id);
  const set=(k,v)=>{const owned=S.cfg[id]?._bought||[],tag=k+':'+v,free=k==='color'||owned.includes(tag)||v===CarModel.defaults(c)[k];
    if(!free&&S.credits<cosmeticCost){toast('Not enough credits');return;}
    if(!free){S.credits-=cosmeticCost;owned.push(tag);}
    S.cfg[id]={...S.cfg[id],[k]:v,_bought:owned};save();showCar(id);customise(tab);};
  const body=[el('h3',null,c.name),el('div',{class:'tabs'},...[['paint','Paint'],['parts','Parts'],['upgrades','Upgrades']].map(([k,n])=>btn(n,()=>customise(k),k===tab?'on':'')))];
  const chooser=k=>el('div',{class:'opt'},el('span',null,COSMETIC_NAMES[k]),el('div',null,...COSMETICS[k].map(v=>btn(v,()=>set(k,v),cfg[k]===v?'on':''))));
  if(tab==='paint')body.push(el('p',{class:'sub'},`Paint is free. Each new part costs ${money(cosmeticCost)} once.`),
    el('div',{class:'swatches'},...PAINTS.map(p=>el('button',{type:'button',style:'background:'+p,'aria-label':'Paint '+p,onclick:()=>set('color',p)})),el('input',{type:'color',value:cfg.color.length===7?cfg.color:'#ff0000','aria-label':'Custom paint',onchange:e=>set('color',e.target.value)})),
    ...['finish','livery','decal','tint','interior'].map(chooser));
  if(tab==='parts')body.push(...['wheels','rimColor','tyreType','spoiler','kit','splitter','diffuser','exhaust','height'].map(chooser),bars(specOf(id)));
  if(tab==='upgrades'){const up=S.up[id]||{};
    body.push(bars(specOf(id)),...Object.entries(UPGRADES).map(([k,n])=>{const l=up[k]||0,cost=upgradeCost(c,l),next=Physics.spec(c,cfg,{...up,[k]:l+1});
      const prev=el('div',{class:'preview'});
      return el('div',{class:'opt'},el('span',null,`${n}  ${'●'.repeat(l)}${'○'.repeat(3-l)}`),el('div',null,l<3?btn('Preview',()=>prev.replaceChildren(bars(next,specOf(id)))):null,
        l<3?btn('Buy · '+money(cost),()=>{if(S.credits<cost){toast('Not enough credits');return;}S.credits-=cost;S.up[id]={...up,[k]:l+1};save();customise(tab);}):el('b',null,'Maxed')),prev);}));}
  screen('Customization',body,{cls:'side',back:()=>garage()});
}

/* ---- statistics and settings ---- */
function table(rows){return el('table',null,...rows.map(([a,b])=>el('tr',null,el('td',null,a),el('td',null,String(b)))));}
function stats(){
  inMenu();const s=S.stats;
  screen('Statistics',[table([['Races entered',s.races],['Wins',s.wins],['Distance driven',s.km.toFixed(1)+' km'],['Top speed reached',Math.round(s.topSpeed)+' km/h'],['Time at the wheel',fmt(s.driveTime)],['Best drift score',s.drift.toLocaleString()],['Credits earned',money(s.earned)],['Cars owned',`${S.owned.length} of ${CARS.length}`],['Career progress',`${S.career} of ${CAREER.length}`],['Discoveries',S.found.length]]),
    el('h3',null,'Personal records'),table(Object.entries(S.records).map(([k,v])=>{const [t,m]=k.split(':');return [`${World.tracks[t].name} (${m})`,m==='drift'?v.toLocaleString():fmt(v)];}))]);
}
function settings(back){
  if(!back)inMenu();const s=S.set;
  const apply=()=>{applyQuality();Sound.setVolumes(s);document.documentElement.style.setProperty('--hud',s.hudScale);document.body.classList.toggle('contrast',s.highContrast);save();};
  const slider=(n,k,min,max,step)=>el('label',null,el('span',null,n),el('input',{type:'range',min,max,step,value:s[k],oninput:e=>{s[k]=+e.target.value;apply();}}));
  const check=(n,k)=>{const i=el('input',{type:'checkbox',onchange:e=>{s[k]=e.target.checked;apply();}});i.checked=s[k];return el('label',null,el('span',null,n),i);};
  const choose=(n,k,opts)=>el('label',null,el('span',null,n),el('select',{onchange:e=>{const v=e.target.value;s[k]=isNaN(+v)?v:+v;apply();}},...opts.map(([v,t])=>{const o=el('option',{value:v},t);if(String(s[k])===String(v))o.selected=true;return o;})));
  const again=()=>settings(back);
  const keyRow=a=>el('label',null,el('span',null,a),btn(s.keys[a],()=>{UI.capture=code=>{UI.capture=null;s.keys[a]=code;save();again();};toast('Press the new key for '+a);}));
  const padRow=a=>el('label',null,el('span',null,a),el('input',{type:'number',min:0,max:16,value:s.pad[a],onchange:e=>{s.pad[a]=+e.target.value;save();}}));
  screen('Settings',[el('h3',null,'Graphics'),el('div',{class:'form'},choose('Quality','quality',[['low','Low'],['medium','Medium'],['high','High']]),choose('Resolution','scale',[[.5,'50%'],[.75,'75%'],[1,'100%']]),choose('Frame-rate cap','fps',[[0,'Display rate'],[60,'60 fps'],[30,'30 fps']]),
      el('label',null,el('span',null,'Window'),btn('Toggle fullscreen',()=>{const p=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();p?.catch(()=>toast('Fullscreen is blocked here. Open the game in its own tab.'));}))),
    el('h3',null,'Sound'),el('div',{class:'form'},slider('Master','master',0,1,.05),slider('Engine','engine',0,1,.05),slider('Effects','fx',0,1,.05),slider('Ambience','ambient',0,1,.05)),
    el('h3',null,'Driving'),el('div',{class:'form'},check('Automatic gearbox','auto'),check('ABS','abs'),check('Traction control','tc'),check('Stability control','stability'),check('Braking assistance','brakeAssist'),check('Steering assistance','steerAssist'),slider('Steering sensitivity','sens',.5,1.6,.05),slider('Camera follow speed','cam',.4,2,.1)),
    el('h3',null,'Accessibility'),el('div',{class:'form'},check('Speed blur','blur'),check('Camera shake','shake'),check('High-contrast HUD','highContrast'),slider('HUD size','hudScale',.8,1.5,.05),check('Controller vibration','vibration'),choose('Touch controls','touch',[['auto','Auto'],['on','On'],['off','Off']])),
    el('h3',null,'Keys'),el('p',{class:'sub'},'Arrow keys also drive; Q and E also shift. Ctrl+W closes a browser tab, so use Q to shift down while accelerating.'),el('div',{class:'form'},...Object.keys(s.keys).map(keyRow)),
    el('h3',null,'Controller buttons (standard mapping index)'),el('div',{class:'form'},...Object.keys(s.pad).map(padRow)),
    el('h3',null,'Testing (draft only)'),el('div',{class:'row'},
      btn('Add 1,000,000 credits',()=>{S.credits+=1000000;save();again();}),
      btn('Unlock all cars and career events',()=>{S.owned=CARS.map(c=>c.id);S.career=CAREER.length;save();again();toast('Everything unlocked');})),
    btn('Reset all progress',()=>screen('Reset progress?',[el('p',null,'This erases your credits, cars and records.'),el('div',{class:'row'},btn('Keep my progress',again,'primary'),btn('Erase',()=>{S=structuredClone(DEFAULT_SAVE);save();showId=-1;apply();menu();}))],{back:again}))],{back:back||menu});
}

/* ---- in-race ---- */
function pause(){
  if(G.state!=='drive')return;G.state='paused';Sound.update(null);
  const resume=()=>{G.state='drive';drive();};
  const show=()=>screen('Paused',[el('div',{class:'row col'},btn('Resume',resume,'primary'),G.race?btn('Restart',()=>go(G.last)):null,
    G.mode==='free'?pick2('Weather',WEATHERS,env.weather,v=>{env.weather=v;applyEnv();}):null,
    G.mode==='free'?pick2('Time',['06:00','12:00','18:00','22:00'],null,v=>{env.time=parseInt(v)+(v==='06:00'?.6:v==='18:00'?-.2:0);applyEnv();}):null,
    btn('Settings',()=>settings(()=>{if(G.car)G.car.spec=specOf(S.car);show();})),btn('Quit to menu',menu))],{back:false});
  show();
}
function pick2(label,opts,cur,fn){return el('label',null,el('span',null,label),el('select',{onchange:e=>fn(e.target.value)},el('option',{value:''},'Change…'),...opts.map(o=>el('option',{value:o},o))));}
function results(title,lines,o,r){
  G.state='results';Sound.update(null);
  const show=()=>screen(title,[table(lines),el('div',{class:'row'},
    o.champ&&o.champ.round<2?btn('Next round',()=>{o.champ.round++;round(o.champ);},'primary'):null,
    !o.champ?btn('Race again',()=>go(o),'primary'):null,
    r.replay.length>20?btn('Watch replay',()=>startReplay(r)):null,
    btn('Main menu',menu))],{back:false});
  G.showResults=show;show();
}
function replay(){panel.hidden=true;$('hud').hidden=true;toast('Replay. Press C for camera, Esc to return.');}
function toast(msg,ms=3500){const t=$('toast');t.textContent=msg;t.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>t.hidden=true,ms);}
let flashT;function flash(msg){$('centre').textContent=msg;clearTimeout(flashT);flashT=setTimeout(()=>$('centre').textContent='',1100);}

/* ---- HUD ---- */
const dial=$('dial'),dg=dial.getContext('2d'),map=$('map'),mg=map.getContext('2d');
let mapBase=null;const MAP=600,w2m=v=>(v+1850)/3700*MAP;
function buildMap(){mapBase=document.createElement('canvas');mapBase.width=mapBase.height=MAP;const g=mapBase.getContext('2d');
  g.fillStyle='#152019';g.fillRect(0,0,MAP,MAP);g.fillStyle='#0d3a4d';g.fillRect(0,0,w2m(-1500),MAP);g.fillStyle='#3a3020';g.fillRect(w2m(650),w2m(-950),w2m(1850)-w2m(650),w2m(950)-w2m(-950));
  g.strokeStyle='#8a93a3';g.lineCap='round';for(const r of World.roads){g.lineWidth=r.w>15?3:2;g.beginPath();r.pts.forEach((p,i)=>g[i?'lineTo':'moveTo'](w2m(p.x),w2m(p.z)));if(r.closed)g.closePath();g.stroke();}}
function drawMap(){
  if(!mapBase)buildMap();const c=G.car,W=map.width;mg.clearRect(0,0,W,W);mg.save();
  if(showMap){mg.drawImage(mapBase,0,0,W,W);}
  else{mg.beginPath();mg.arc(W/2,W/2,W/2,0,7);mg.clip();mg.translate(W/2,W/2);mg.rotate(c.h-Math.PI);const z=2.6;mg.scale(z,z);mg.drawImage(mapBase,-w2m(c.x),-w2m(c.z));
    mg.translate(-w2m(c.x),-w2m(c.z));}
  const s=showMap?W/MAP:1,dot=(x,z,col,r)=>{mg.fillStyle=col;mg.beginPath();mg.arc(w2m(x)*s,w2m(z)*s,r,0,7);mg.fill();};
  const rr=showMap?5:2.2;
  if(G.race){const tr=G.race.tr;mg.strokeStyle='#00e5ff';mg.lineWidth=showMap?3:1.6;mg.beginPath();tr.pts.forEach((p,i)=>mg[i?'lineTo':'moveTo'](w2m(p.x)*s,w2m(p.z)*s));if(tr.closed)mg.closePath();mg.stroke();
    for(const d of G.race.rivals)dot(d.x,d.z,'#ff3d6e',rr);if(gate.visible)dot(gate.position.x,gate.position.z,'#fff',rr);}
  else for(const v of World.viewpoints)if(!S.found.includes(v.n))dot(v.x,v.z,'#ffd400',rr);
  if(showMap){mg.fillStyle='#fff';mg.font='14px sans-serif';mg.textAlign='center';for(const [n,x,z] of[['CITY',0,30],['MOUNTAINS',0,-1420],['COAST',-1300,-920],['DESERT',1150,-700],['CIRCUIT',0,1520]])mg.fillText(n,w2m(x)*s,w2m(z)*s);dot(c.x,c.z,'#39ff88',7);}
  mg.restore();if(!showMap){mg.fillStyle='#39ff88';mg.beginPath();mg.moveTo(W/2,W/2-9);mg.lineTo(W/2+6,W/2+7);mg.lineTo(W/2-6,W/2+7);mg.fill();}
}
function hud(){
  const c=G.car,r=G.race,kmh=Math.abs(c.u)*3.6,W=dial.width,m=W/2;
  dg.clearRect(0,0,W,W);dg.fillStyle='rgba(8,10,16,.72)';dg.beginPath();dg.arc(m,m,m-2,0,7);dg.fill();
  const a0=Math.PI*.75,a1=Math.PI*2.25,f=c.rpm/c.maxRpm;
  dg.lineWidth=14;dg.strokeStyle='#232838';dg.beginPath();dg.arc(m,m,m-18,a0,a1);dg.stroke();
  dg.strokeStyle=f>.9?'#ff2b4e':f>.75?'#ffb000':'#00e5ff';dg.beginPath();dg.arc(m,m,m-18,a0,a0+(a1-a0)*f);dg.stroke();
  dg.fillStyle='#aab3c5';dg.font='12px sans-serif';dg.textAlign='center';const top=Math.round(c.maxRpm/1000);for(let i=0;i<=top;i++){const a=a0+(a1-a0)*i/(c.maxRpm/1000);dg.fillText(i,m+Math.cos(a)*(m-38),m+Math.sin(a)*(m-38)+4);}
  dg.fillStyle='#fff';dg.font='italic bold 52px sans-serif';dg.fillText(Math.round(kmh),m,m+8);dg.font='13px sans-serif';dg.fillStyle='#aab3c5';dg.fillText('km/h',m,m+28);
  dg.fillStyle='#ffd400';dg.font='bold 36px sans-serif';dg.fillText(c.gear<0?'R':c.gear===0?'N':c.gear,m,m+72);
  dg.font='bold 11px sans-serif';dg.fillStyle=c.abs?'#ffb000':'#3a4152';dg.fillText('ABS',m-34,m-34);dg.fillStyle=c.tc?'#ffb000':'#3a4152';dg.fillText('TC',m+34,m-34);
  const top3=$('info'),lines=[];
  if(r){const m2=r.o.mode;
    if(m2==='drift')lines.push(['SCORE',Math.round(r.drift).toLocaleString()],['CHAIN',r.chain?`${Math.round(r.chain).toLocaleString()} ×${r.combo.toFixed(1)}`:'–'],['TIME LEFT',fmt(Math.max(0,r.limit-r.time))]);
    else{if(r.rivals.length)lines.push(['POS',`${position()} / ${r.rivals.length+1}`]);
      if(r.tr.closed&&m2!=='drag')lines.push(['LAP',`${Math.min(r.lap,r.laps)} / ${r.laps}`]);
      lines.push(['TIME',fmt(r.time)]);
      if(r.tr.closed&&m2!=='drag')lines.push(['THIS LAP',fmt(r.time-r.lapStart)],['BEST LAP',fmt(r.best)]);
      else lines.push(['RECORD',fmt(S.records[r.o.track+':'+m2])]);
      const total=r.finishDist?r.len:r.tr.closed?r.laps*r.tr.len:r.tr.len-r.startDist, done=r.finishDist?r.dist-r.startDist:r.tr.closed?r.dist:r.dist-r.startDist;
      $('progress').firstElementChild.style.width=clamp(done/total*100,0,100)+'%';}
  }else lines.push(['AREA',World.region(c.x,c.z)],['CREDITS',money(S.credits)],['CLOCK',String(env.time|0).padStart(2,'0')+':'+String((env.time%1*60)|0).padStart(2,'0')]);
  $('progress').hidden=!r||r.o.mode==='drift';
  top3.replaceChildren(...lines.map(([a,b])=>el('div',null,el('span',null,a),el('b',null,b))));
  $('warn').textContent=r&&!r.done?(r.wrong>1?'WRONG WAY':r.off>1.5?'OFF COURSE — press R':''):'';
  $('camname').textContent=CAMS[G.cam];
  drawMap();
}
return {menu,pause,results,replay,toast,flash,drive,hud,fmt,get capture(){return capture},set capture(v){capture=v},toggleMap(){showMap=!showMap;map.classList.toggle('big',showMap);}};
})();
