'use strict';
// On-screen controls for phones and tablets
const Touch=(()=>{
const coarse=matchMedia('(pointer: coarse)').matches;
const root=$('touch'),padEl=$('steer'),knob=padEl.firstElementChild,replayBar=$('replaybar');
const on=()=>S.set.touch==='on'||(S.set.touch!=='off'&&coarse);
let steerId=null;const held=new Map();
function steerAt(x){const r=padEl.getBoundingClientRect(),v=clamp((x-r.left-r.width/2)/(r.width*.38),-1,1);touch.steer=-v;knob.style.transform=`translateX(${v*r.width*.32}px)`;}
function steerEnd(){steerId=null;touch.steer=0;knob.style.transform='';}
padEl.addEventListener('pointerdown',e=>{e.preventDefault();Sound.start();steerId=e.pointerId;try{padEl.setPointerCapture(e.pointerId);}catch(_){}steerAt(e.clientX);});
padEl.addEventListener('pointermove',e=>{if(e.pointerId===steerId)steerAt(e.clientX);});
for(const t of['pointerup','pointercancel','lostpointercapture'])padEl.addEventListener(t,e=>{if(e.pointerId===steerId)steerEnd();});
// held pedals
for(const b of root.querySelectorAll('[data-hold]')){
  const k=b.dataset.hold;
  const set=v=>{touch[k]=k==='handbrake'?v:v?1:0;b.classList.toggle('on',v);};
  b.addEventListener('pointerdown',e=>{e.preventDefault();Sound.start();try{b.setPointerCapture(e.pointerId);}catch(_){}held.set(b,set);set(true);});
  for(const t of['pointerup','pointercancel','lostpointercapture'])b.addEventListener(t,()=>set(false));
}
// one-shot buttons reuse the keyboard actions
for(const b of document.querySelectorAll('[data-tap]'))b.addEventListener('pointerdown',e=>{e.preventDefault();const a=b.dataset.tap;if(a==='map')UI.toggleMap();else pressed[S.set.keys[a]]=true;});
function release(){steerEnd();for(const set of held.values())set(false);held.clear();}
addEventListener('blur',release);
addEventListener('contextmenu',e=>{if(on()&&e.target.tagName!=='INPUT')e.preventDefault();});
let shown=false;
function sync(){
  const enabled=on(),drive=enabled&&G.state==='drive';
  document.body.classList.toggle('touch',enabled);
  if(shown&&!drive)release();
  shown=drive;root.hidden=!drive;replayBar.hidden=G.state!=='replay';
  root.classList.toggle('manual',!S.set.auto);
}
return {sync,coarse};
})();
