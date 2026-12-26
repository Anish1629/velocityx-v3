'use strict';
const World = (()=>{
const T = THREE;
const clamp=(v,a,b)=>v<a?a:v>b?b:v, smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
let seed=7; const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;

function rawH(x,z){
  let h=0;
  const m=smooth((-z-620)/330)*(1-smooth((Math.abs(x)-1000)/300));
  if(m>0) h+=m*(46+30*Math.sin(x/190)*Math.cos(z/170)+12*Math.sin(x/83+z/97));
  const d=smooth((x-650)/250)*(1-smooth((Math.abs(z)-900)/300));
  if(d>0) h+=d*(5+4.5*Math.sin(x/41+Math.sin(z/70))*Math.sin(z/57));
  if(x<-1500) h-=Math.min(10,(-1500-x)/12);
  return h;
}
const inInlet=(x,z)=>x<-1220&&Math.abs(z-60)<90;

/* ---------- road splines ---------- */
function resample(pts,closed,step){
  const out=[]; const n=pts.length, segs=closed?n:n-1; let carry=0;
  for(let i=0;i<segs;i++){const a=pts[i],b=pts[(i+1)%n],L=Math.hypot(b[0]-a[0],b[1]-a[1]);
    let t=carry; while(t<L){out.push([a[0]+(b[0]-a[0])*t/L,a[1]+(b[1]-a[1])*t/L]);t+=step;} carry=t-L;}
  if(!closed) out.push(pts[n-1]);
  return out;
}
function spline(ctrl,closed){
  const c=new T.CatmullRomCurve3(ctrl.map(p=>new T.Vector3(p[0],0,p[1])),closed,'centripetal');
  const d=c.getPoints(ctrl.length*60).map(v=>[v.x,v.z]); if(closed)d.pop();
  return resample(d,closed,6);
}
function rounded(poly,r){ // closed polygon with rounded corners
  const out=[],n=poly.length;
  for(let i=0;i<n;i++){const p=poly[(i+n-1)%n],c=poly[i],q=poly[(i+1)%n];
    const u=(a,b)=>{const L=Math.hypot(a[0]-b[0],a[1]-b[1]);return[(a[0]-b[0])/L,(a[1]-b[1])/L]};
    const A=u(p,c),B=u(q,c),s=[c[0]+A[0]*r,c[1]+A[1]*r],e=[c[0]+B[0]*r,c[1]+B[1]*r];
    for(let k=0;k<=10;k++){const t=k/10,m=1-t;out.push([m*m*s[0]+2*m*t*c[0]+t*t*e[0],m*m*s[1]+2*m*t*c[1]+t*t*e[1]]);}
  }
  return resample(out,true,6);
}

const roads=[]; const grid=new Map(), CELL=40;
function addRoad(xz,opt){
  const o=Object.assign({w:14,closed:false,kind:'road'},opt);
  let y=xz.map(p=>rawH(p[0],p[1])); const n=y.length;
  for(let pass=0;pass<3;pass++){const s=y.slice();for(let i=0;i<n;i++){let a=0,c=0;for(let k=-7;k<=7;k++){let j=i+k;if(o.closed)j=(j+n)%n;else j=clamp(j,0,n-1);a+=s[j];c++;}y[i]=a/c;}}
  o.pts=xz.map((p,i)=>({x:p[0],z:p[1],y:inInlet(p[0],p[1])?Math.max(y[i],3.5*smooth((90-Math.abs(p[1]-60))/45)):y[i]}));
  roads.push(o);
  const segs=o.closed?n:n-1;
  for(let i=0;i<segs;i++){const a=o.pts[i],b=o.pts[(i+1)%n],s={a,b,w:o.w,kind:o.kind};
    const k=Math.floor((a.x+b.x)/2/CELL)+','+Math.floor((a.z+b.z)/2/CELL); if(!grid.has(k))grid.set(k,[]); grid.get(k).push(s);}
  return o;
}
const hit={d:1e9,y:0,w:0,kind:null};
function nearestRoad(x,z){
  hit.d=1e9;hit.kind=null; const cx=Math.floor(x/CELL),cz=Math.floor(z/CELL); let best=1e9;
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const l=grid.get((cx+i)+','+(cz+j)); if(!l)continue;
    for(const s of l){const dx=s.b.x-s.a.x,dz=s.b.z-s.a.z,t=clamp(((x-s.a.x)*dx+(z-s.a.z)*dz)/(dx*dx+dz*dz||1),0,1);
      const d=Math.hypot(x-s.a.x-dx*t,z-s.a.z-dz*t), edge=d-s.w/2;
      if(edge<best){best=edge;hit.d=d;hit.y=s.a.y+(s.b.y-s.a.y)*t;hit.w=s.w;hit.kind=s.kind;}}}
  return hit;
}
function ground(x,z){
  const r=nearestRoad(x,z);
  if(r.kind){const e=r.d-r.w/2; if(e<=1) return {y:r.y,surf:'road'};
    const t=smooth((e-1)/22), h=rawH(x,z); return {y:r.y+(h-r.y)*t,surf:surfAt(x,z)};}
  return {y:rawH(x,z),surf:surfAt(x,z)};
}
function surfAt(x,z){
  if(Math.abs(x)<430&&Math.abs(z)<430) return 'pave';
  if(x>620&&Math.abs(z)<1000) return 'sand';
  if(x<-1500) return 'water';
  return 'grass';
}
function region(x,z){
  if(Math.abs(x)<450&&Math.abs(z)<450)return 'Velocity City';
  if(z<-620&&Math.abs(x)<1150)return 'Serpent Mountains';
  if(x<-950)return 'Azure Coast';
  if(x>650&&Math.abs(z)<950)return 'Ember Desert';
  if(z>720)return 'Apex International';
  return 'Open Country';
}

/* ---------- tracks ---------- */
const tracks={};
function addTrack(id,name,road){tracks[id]={id,name,pts:road.pts,closed:road.closed,w:road.w};}
function defineRoads(){
  addTrack('apex','Apex International Circuit',addRoad(spline([[-250,900],[150,900],[380,930],[420,1040],[320,1110],[200,1060],[100,1130],[180,1240],[360,1220],[440,1310],[330,1400],[0,1380],[-180,1300],[-300,1360],[-430,1280],[-380,1150],[-240,1120],[-200,1030],[-360,990],[-380,920]],true),{closed:true,w:18,kind:'circuit'}));
  addTrack('city','Neon Streets',addRoad(rounded([[-360,-240],[0,-240],[0,-360],[360,-360],[360,0],[240,0],[240,360],[-120,360],[-120,120],[-360,120]],28),{closed:true,w:16,kind:'city'}));
  addTrack('pass','Serpent Pass',addRoad(spline([[-520,-760],[-330,-860],[-420,-980],[-250,-1010],[-160,-900],[-20,-960],[-110,-1100],[-330,-1150],[-360,-1270],[-100,-1300],[150,-1220],[90,-1090],[200,-1000],[330,-1110],[460,-1220],[620,-1120],[500,-980],[600,-850],[420,-760],[180,-800],[-100,-720],[-330,-700]],true),{closed:true,w:13}));
  addTrack('dunes','Dune Run',addRoad(spline([[760,-420],[1000,-520],[1270,-430],[1330,-200],[1150,-80],[1300,120],[1420,360],[1250,540],[1000,470],[880,620],[700,500],[820,270],[720,80],[840,-130]],true),{closed:true,w:14}));
  addTrack('coast','Azure Coast Highway',addRoad(spline([[-1180,-820],[-1330,-620],[-1390,-380],[-1340,-150],[-1370,60],[-1340,260],[-1420,480],[-1350,720],[-1150,900],[-900,980]],false),{w:18}));
  const ring=spline([[-1180,-820],[-800,-860],[-520,-760],[-100,-640],[420,-760],[760,-640],[760,-420],[720,80],[700,500],[650,820],[380,930],[0,780],[-500,840],[-900,980],[-1060,640],[-960,200],[-1040,-300]],true);
  addTrack('tour','Grand Tour',addRoad(ring,{closed:true,w:16}));
  // spurs and city grid
  for(const p of [[[0,-360],[10,-500],[-100,-640]],[[360,0],[540,20],[720,80]],[[-360,0],[-660,-20],[-960,200]],[[0,360],[-20,540],[0,780]],[[0,780],[-60,880],[-100,900]],[[-1340,-150],[-1200,-240],[-1040,-300]],[[-500,840],[-420,900],[-380,920]]]) addRoad(spline(p,false),{w:14});
  for(let v=-360;v<=360;v+=120){ addRoad(resample([[v,-360],[v,360]],false,6),{w:14,kind:'city'}); addRoad(resample([[-360,v],[360,v]],false,6),{w:14,kind:'city'}); }
  tracks.drag={id:'drag',name:'Desert Drag Strip',closed:false,w:20,pts:addRoad(resample([[950,780],[950,1380]],false,6),{w:20,kind:'circuit'}).pts};
  addRoad(spline([[650,820],[800,790],[950,780]],false),{w:12});
}

/* ---------- textures ---------- */
function canvasTex(w,h,draw,repeat){
  const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping;return t;
}
const noise=(g,w,h,base,amp,n)=>{g.fillStyle=base;g.fillRect(0,0,w,h);for(let i=0;i<n;i++){const v=rnd()<.5?0:255;g.fillStyle=`rgba(${v},${v},${v},${rnd()*amp})`;g.fillRect(rnd()*w,rnd()*h,2,2);}};

const colliders={boxes:new Map(),circles:new Map()};
function put(map,x,z,o){const k=Math.floor(x/CELL)+','+Math.floor(z/CELL);if(!map.has(k))map.set(k,[]);map.get(k).push(o);}
const mats={};
const dummy=new T.Object3D(), col=new T.Color();
function inst(scene,geo,mat,list,shadow){
  const m=new T.InstancedMesh(geo,mat,list.length);
  list.forEach((o,i)=>{dummy.position.set(o.x,o.y,o.z);dummy.rotation.set(o.rx||0,o.ry||0,0);dummy.scale.set(o.sx||1,o.sy||1,o.sz||1);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);if(o.c!==undefined)m.setColorAt(i,col.set(o.c));});
  m.castShadow=!!shadow;m.receiveShadow=true;m.computeBoundingSphere();scene.add(m);return m;
}
const clearOfRoad=(x,z,m)=>{const r=nearestRoad(x,z);return !r.kind||r.d>r.w/2+m;};

function buildTerrain(scene){
  const size=3800,seg=380,g=new T.PlaneGeometry(size,size,seg,seg);g.rotateX(-Math.PI/2);
  const p=g.attributes.position,cols=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);let y;
    const r=nearestRoad(x,z),raw=rawH(x,z);
    if(r.kind){const e=r.d-r.w/2,t=smooth((e-9)/24);y=(r.y-.3)*(1-t)+raw*t;}else y=raw;
    if(inInlet(x,z))y=-6;
    p.setY(i,y);
    const s=surfAt(x,z);
    if(y<-.8)col.set('#8d7f5c');else if(s==='pave')col.set('#4a4d52');else if(s==='sand')col.set('#c9a262');
    else if(x<-1390)col.set('#e3cf98');else if(z<-700&&y>62)col.set('#77736c');else col.set('#3f6b35');
    col.offsetHSL(0,0,(rnd()-.5)*.05);cols.set([col.r,col.g,col.b],i*3);}
  g.setAttribute('color',new T.BufferAttribute(cols,3));g.computeVertexNormals();
  for(let i=0;i<2600*4;i++)rnd(); // keeps the random sequence, so scenery stays where it was
  // gentle large-scale colour patches, to hide texture tiling
  const patch=Tex.fbm(64,3),colA=g.attributes.color;
  for(let i=0;i<p.count;i++){const k=1+(patch(p.getX(i)/size+.5,p.getZ(i)/size+.5)-.5)*.7;colA.setXYZ(i,colA.getX(i)*k,colA.getY(i)*k,colA.getZ(i)*k*.96);}
  // sort triangles into grass / sand / paving / rock
  const src=g.index.array,lists=[[],[],[],[]];
  for(let t=0;t<src.length;t+=3){const a=src[t],b=src[t+1],c=src[t+2];
    const x=(p.getX(a)+p.getX(b)+p.getX(c))/3,y=(p.getY(a)+p.getY(b)+p.getY(c))/3,z=(p.getZ(a)+p.getZ(b)+p.getZ(c))/3,s=surfAt(x,z);
    lists[s==='pave'?2:(s==='sand'||y<-.8||x<-1390)?1:(z<-700&&y>52)?3:0].push(a,b,c);}
  g.setIndex(lists.flat());let at=0;lists.forEach((l,i)=>{g.addGroup(at,l.length,i);at+=l.length;});
  // [texture, metres per tile, bump strength, brightness]
  const ms=[['grass',9,.8,1.35],['sand',11,.7,1.1],['paving',12,.7,1.15],['rock',26,1,1.2]].map(([n,m,k,br])=>{
    const mat=Tex.use(new T.MeshStandardMaterial({vertexColors:true,roughness:1}),n,size/m,size/m,k);mat.color.setScalar(br);return mat;});
  const m=new T.Mesh(g,ms);m.receiveShadow=true;scene.add(m);
}
function ribbon(pts,closed,off,w,lift,vScale){
  const n=pts.length,pos=[],uv=[],idx=[];let len=0;const count=closed?n+1:n;
  for(let k=0;k<count;k++){const i=k%n,a=pts[closed?(i+n-1)%n:Math.max(0,i-1)],b=pts[closed?(i+1)%n:Math.min(n-1,i+1)],p=pts[i];
    let dx=b.x-a.x,dz=b.z-a.z;const L=Math.hypot(dx,dz)||1;dx/=L;dz/=L;const nx=dz,nz=-dx;
    if(k){const q=pts[(k-1)%n];len+=Math.hypot(p.x-q.x,p.z-q.z);}
    pos.push(p.x+nx*(off-w/2),p.y+lift,p.z+nz*(off-w/2),p.x+nx*(off+w/2),p.y+lift,p.z+nz*(off+w/2));
    uv.push(0,len/vScale,1,len/vScale);
    if(k){const v=k*2;idx.push(v-2,v,v-1,v-1,v,v+1);}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;
}
function buildRoads(scene){
  for(let i=0;i<18000*4;i++)rnd();
  mats.road=Tex.use(new T.MeshStandardMaterial({roughness:.85,metalness:0,side:T.DoubleSide}),'road',1,1,.55);
  mats.race=Tex.use(new T.MeshStandardMaterial({roughness:.8,side:T.DoubleSide}),'race',1,1,.45);
  const curbM=Tex.use(new T.MeshStandardMaterial({roughness:.7,side:T.DoubleSide}),'curb');
  const rail=new T.MeshStandardMaterial({color:'#aab2bd',metalness:.7,roughness:.35,side:T.DoubleSide});
  roads.forEach((r,i)=>{const m=new T.Mesh(ribbon(r.pts,r.closed,0,r.w,.04+(i%9)*.006,12),r.kind==='circuit'?mats.race:mats.road);m.receiveShadow=true;scene.add(m);
    if(r.kind==='circuit')for(const s of[-1,1])scene.add(new T.Mesh(ribbon(r.pts,r.closed,s*(r.w/2+.6),1.2,.1,6),curbM));});
  // bridge deck, rails and piers over the inlet
  const piers=[],posts=[];
  for(const r of roads)r.pts.forEach((p,i)=>{if(inInlet(p.x,p.z)){if(i%4==0)piers.push({x:p.x,y:p.y-5,z:p.z,sx:r.w*.6,sy:10,sz:2});
    const q=r.pts[Math.min(i+1,r.pts.length-1)],a=Math.atan2(q.x-p.x,q.z-p.z);
    for(const s of[-1,1])posts.push({x:p.x+Math.cos(a)*s*(r.w/2+.4),y:p.y+.6,z:p.z-Math.sin(a)*s*(r.w/2+.4),sx:.4,sy:1.2,sz:6.2,ry:a});}});
  const box=new T.BoxGeometry(1,1,1);
  if(piers.length){inst(scene,box,Tex.tiled(Tex.use(new T.MeshStandardMaterial({color:'#b0b2b4'}),'concrete'),6),piers,true);inst(scene,box,rail,posts);
    for(const o of posts)put(colliders.circles,o.x,o.z,{x:o.x,z:o.z,r:1});}
}
function buildCity(scene){
  const box=new T.BoxGeometry(1,1,1);box.translate(0,.5,0);
  const lit=canvasTex(64,128,(g,w,h)=>{g.fillStyle='#000';g.fillRect(0,0,w,h);for(let y=4;y<h-4;y+=8)for(let x=4;x<w-4;x+=10)if(rnd()<.5){g.fillStyle=rnd()<.8?'#ffd58a':'#9ed3ff';g.fillRect(x,y,6,4);}});
  mats.building=Tex.tiled(Tex.use(new T.MeshStandardMaterial({emissiveMap:lit,emissive:'#ffffff',emissiveIntensity:0,roughness:.35,metalness:.35}),'facade'),24,54);
  lit.wrapS=lit.wrapT=T.RepeatWrapping;
  const roof=Tex.tiled(Tex.use(new T.MeshStandardMaterial({color:'#8d9096',roughness:.95}),'gravel'),8);
  const list=[],signs=[],lamps=[],poles=[],walks=[];
  for(let bx=-300;bx<=300;bx+=120)for(let bz=-300;bz<=300;bz+=120){
    walks.push({x:bx,y:-.1,z:bz,sx:104,sy:.3,sz:104,c:'#8b8e93'});
    const park=(bx===60&&bz===60);
    if(!park)for(const ox of[-24,24])for(const oz of[-24,24]){
      if(!clearOfRoad(bx+ox,bz+oz,28))continue;
      const h=18+rnd()*rnd()*130+(Math.hypot(bx,bz)<200?35:0),w=28+rnd()*10,d=28+rnd()*10;
      list.push({x:bx+ox,y:0,z:bz+oz,sx:w,sy:h,sz:d,c:['#ffffff','#b9d0e8','#e8d6c0','#aab4c4','#cfe0dc'][rnd()*5|0]});
      put(colliders.boxes,bx+ox,bz+oz,{x:bx+ox,z:bz+oz,hx:w/2,hz:d/2});
      if(rnd()<.3)signs.push({x:bx+ox,y:8+rnd()*8,z:bz+oz+(d/2+.3)*(rnd()<.5?-1:1),n:rnd()*6|0});
    }
  }
  for(let v=-360;v<=360;v+=120)for(let s=-330;s<=330;s+=40)for(const [x,z] of [[v+9,s],[s,v+9]]){
    if(!clearOfRoad(x,z,.8))continue;poles.push({x,y:4,z,sx:.3,sy:8,sz:.3,c:'#555a61'});lamps.push({x,y:8.2,z});}
  inst(scene,box,[mats.building,mats.building,roof,roof,mats.building,mats.building],list,true);
  inst(scene,box,Tex.tiled(Tex.use(new T.MeshStandardMaterial({roughness:.9}),'paving'),8),walks);
  const cb=new T.BoxGeometry(1,1,1);inst(scene,cb,Tex.use(new T.MeshStandardMaterial({metalness:.4,roughness:.6}),'concrete',1,4),poles);
  mats.lamp=new T.MeshBasicMaterial({color:'#666'});inst(scene,new T.SphereGeometry(.5,8,6),mats.lamp,lamps);
  const ads=['VELOCITY X','NITRO COLA','APEX TYRES','KAZE MOTORS','NEON//FM','ISAR'];
  const adM=ads.map((s,i)=>new T.MeshBasicMaterial({map:canvasTex(256,96,(g)=>{g.fillStyle='#0b0d18';g.fillRect(0,0,256,96);const c=['#00e5ff','#ff2bd6','#ffe600','#39ff88','#ff6a2b','#7aa2ff'][i];g.strokeStyle=c;g.lineWidth=6;g.strokeRect(6,6,244,84);g.fillStyle=c;g.shadowColor=c;g.shadowBlur=14;g.font='bold 34px sans-serif';g.textAlign='center';g.fillText(s,128,60);}),side:T.DoubleSide}));
  for(const s of signs){const m=new T.Mesh(new T.PlaneGeometry(16,6),adM[s.n]);m.position.set(s.x,s.y,s.z);scene.add(m);}
}
function tunnel(scene,road,from,to,color){
  const pts=road.pts.slice(from,to),wall=[],lights=[],roof=[];
  pts.forEach((p,i)=>{const q=pts[Math.min(i+1,pts.length-1)],o=pts[Math.max(0,i-1)],a=Math.atan2(q.x-o.x,q.z-o.z),r=road.w/2+1;
    for(const s of[-1,1]){const x=p.x+Math.cos(a)*s*r,z=p.z-Math.sin(a)*s*r;wall.push({x,y:p.y+3,z,ry:a,sx:1,sy:6,sz:6.6});put(colliders.circles,x,z,{x,z,r:1});}
    roof.push({x:p.x,y:p.y+6.4,z:p.z,ry:a,sx:road.w+3,sy:.8,sz:6.6});
    if(i%3==0)lights.push({x:p.x,y:p.y+5.9,z:p.z,ry:a,sx:2,sy:.15,sz:.6});});
  const b=new T.BoxGeometry(1,1,1),m=Tex.tiled(Tex.use(new T.MeshStandardMaterial({color,roughness:.95}),'concrete',1,1,1.3),6);m.color.multiplyScalar(1.3);
  inst(scene,b,m,wall);inst(scene,b,m,roof,true);inst(scene,b,new T.MeshBasicMaterial({color:'#ffd27a'}),lights);
}
function buildNature(scene){
  const trunk=[],pine=[],palm=[],frond=[],rocks=[],cactus=[],houses=[],roofs=[];
  const tree=(x,z,r)=>put(colliders.circles,x,z,{x,z,r});
  for(let i=0;i<5200;i++){const x=-1100+rnd()*2150,z=-1500+rnd()*3050;
    if(Math.abs(x)<470&&Math.abs(z)<470)continue;if(x>640&&Math.abs(z)<1000)continue;if(z>830&&z<1460&&x>-500&&x<520)continue;
    if(!clearOfRoad(x,z,6))continue;const y=ground(x,z).y,s=.7+rnd()*.8,mount=z<-650;
    if(!mount&&rnd()<.55)continue;
    trunk.push({x,y:y+1.5*s,z,sx:s,sy:s,sz:s});pine.push({x,y:y+5.5*s,z,sx:s,sy:s,sz:s,c:['#1f4d2b','#2c5e31','#35652f'][rnd()*3|0]});tree(x,z,.7*s);
    if(mount&&rnd()<.2){const rx=x+8,rz=z+5;if(clearOfRoad(rx,rz,8)){const k=2+rnd()*6;rocks.push({x:rx,y:ground(rx,rz).y+k*.3,z:rz,sx:k,sy:k*.8,sz:k,ry:rnd()*6,c:'#6f6a63'});tree(rx,rz,k*.8);}}}
  for(let i=0;i<900;i++){const x=650+rnd()*1150,z=-950+rnd()*1900;if(!clearOfRoad(x,z,9)||(x>880&&x<1020&&z>740))continue;const y=ground(x,z).y;
    if(rnd()<.45){const big=rnd()<.06,k=big?18+rnd()*20:1+rnd()*4;if(big&&!clearOfRoad(x,z,45))continue;rocks.push({x,y:y+k*.2,z,sx:k,sy:k*(big?1.3:.7),sz:k,ry:rnd()*6,c:'#a9673f'});tree(x,z,k*.85);}
    else{const s=.7+rnd();cactus.push({x,y:y+2*s,z,sx:s,sy:s,sz:s});tree(x,z,.6*s);}}
  for(let z=-800;z<900;z+=17){for(const x of[-1440-rnd()*40,-1260+rnd()*30]){if(inInlet(x,z)||!clearOfRoad(x,z,5))continue;const y=ground(x,z).y;
    trunk.push({x,y:y+4,z,sx:.7,sy:2.7,sz:.7});tree(x,z,.6);
    for(let k=0;k<6;k++)frond.push({x:x+Math.sin(k*1.05)*2,y:y+8,z:z+Math.cos(k*1.05)*2,ry:k*1.05,rx:.35,sx:1,sy:.12,sz:4.4,c:'#2f7d3a'});}}
  for(let i=0;i<46;i++){const x=-1180+(rnd()-.5)*90,z=200+rnd()*520;if(!clearOfRoad(x,z,12))continue;const y=ground(x,z).y;
    houses.push({x,y:y+3,z,sx:10,sy:6,sz:9,c:['#f3ead8','#e7b7a0','#bcd9e6','#f6d27a'][rnd()*4|0]});roofs.push({x,y:y+8,z,ry:Math.PI/4,sx:8,sy:4,sz:8});put(colliders.boxes,x,z,{x,z,hx:5,hz:4.5});}
  const std=(c,n,rx,ry,k)=>Tex.use(new T.MeshStandardMaterial({color:c,roughness:1}),n,rx,ry,k);const b=new T.BoxGeometry(1,1,1);
  const wall=std('#ffffff','house',1,1),plaster=std('#ffffff','concrete',1,1,.5);
  inst(scene,new T.CylinderGeometry(.35,.5,3,10),std('#a07a58','bark',2,1.5),trunk,true);
  const pineM=std('#ffffff','needles',4,2);pineM.color.setScalar(1.45);
  inst(scene,new T.ConeGeometry(2.6,7,11),pineM,pine,true);
  inst(scene,b,std('#ffffff','leaf'),frond,true);
  const rockM=std('#ffffff','rock',1.5,1.5,1.4);rockM.flatShading=true;rockM.color.setScalar(1.25);
  inst(scene,new T.DodecahedronGeometry(1,0),rockM,rocks,true);
  inst(scene,new T.CylinderGeometry(.45,.55,4,14),std('#5a9a5c','cactus',1,1),cactus,true);
  inst(scene,b,[wall,wall,plaster,plaster,wall,wall],houses,true);inst(scene,new T.ConeGeometry(1,1,4),std('#c25a42','roofTiles',3,1.5),roofs,true);
}
function buildCircuit(scene){
  const b=new T.BoxGeometry(1,1,1),std=(c,o)=>Tex.tiled(Tex.use(new T.MeshStandardMaterial(Object.assign({color:c,roughness:.8},o)),'concrete',1,1,.8),5);
  const blk=(x,y,z,sx,sy,sz,c,solid)=>{const m=new T.Mesh(b,std(c));m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=m.receiveShadow=true;scene.add(m);if(solid)for(let k=-sx/2;k<=sx/2;k+=6)put(colliders.boxes,x+k,z,{x:x+k,z,hx:3,hz:sz/2});return m;};
  const fans=[];
  for(let row=0;row<6;row++){blk(-30,1+row*1.3,866-row*2.4,250,1,2.4,'#8c9199',row===0);
    for(let x=-150;x<92;x+=1.6)if(rnd()<.7)fans.push({x,y:2+row*1.3,z:866-row*2.4,sx:.6,sy:1,sz:.6,c:['#e33','#27d','#fd2','#2b6','#fff','#f80'][rnd()*6|0]});}
  blk(-30,12,855,256,.6,18,'#c0262c');for(let x=-150;x<=90;x+=40)blk(x,6,849,1,12,1,'#666');
  inst(scene,b,std('#ffffff'),fans);
  for(let i=0;i<9;i++){const x=-170+i*28;blk(x,4,940,26,8,16,'#d8dbe0',true);blk(x,2.6,931.8,20,5,.4,'#202329');blk(x,8.4,937,27,.8,22,i%2?'#c0262c':'#1b4db3');}
  blk(-40,.9,918,260,1.4,.8,'#e8e8e8',true);
  // start gantry and timing board
  for(const z of[889,911])blk(-60,4,z,1,8,1,'#333',false);blk(-60,8.4,900,1.2,1.6,23,'#15171c');
  const board=new T.Mesh(new T.PlaneGeometry(18,4),new T.MeshBasicMaterial({map:canvasTex(512,112,(g)=>{g.fillStyle='#07080c';g.fillRect(0,0,512,112);g.fillStyle='#ffd400';g.font='bold 52px monospace';g.textAlign='center';g.fillText('APEX  INTERNATIONAL',256,74);}),side:T.DoubleSide}));
  board.position.set(-60.7,11,900);board.rotation.y=-Math.PI/2;scene.add(board);
  for(let i=0;i<12;i++){const x=-240+i*55;blk(x,4,882,.2,8,.2,'#ddd');blk(x+1.6,7.2,882,3,1.8,.1,['#e33','#fd2','#2b6','#27d'][i%4]);}
  for(let i=0;i<3;i++)blk(-260+i*34,3,975,24,6,14,['#1b4db3','#c0262c','#2b2f36'][i],true); // paddock trucks
}
const peds=[],traffic=[];
function buildLife(scene){
  const cap=new T.CapsuleGeometry(.3,1,3,6);
  const m=new T.InstancedMesh(cap,new T.MeshStandardMaterial(),140);
  for(let i=0;i<140;i++){const bx=-300+120*(rnd()*6|0),bz=-300+120*(rnd()*6|0);peds.push({bx,bz,t:rnd()*4,v:.008+rnd()*.008});m.setColorAt(i,col.setHSL(rnd(),.6,.5));}
  m.frustumCulled=false;scene.add(m);peds.mesh=m;
  const lanes=roads.filter(r=>r.kind==='city'&&r!==roads[1]||r.closed&&r.w===16);
  for(let i=0;i<34;i++){const r=lanes[rnd()*lanes.length|0];const car=CarModel.simple(['#c33','#36c','#ddd','#333','#eb2','#4a6'][rnd()*6|0]);scene.add(car);traffic.push({r,i:rnd()*r.pts.length,dir:rnd()<.5?1:-1,mesh:car,v:9+rnd()*6,x:0,z:0,bump:0});}
}
function update(dt,px,pz,night){
  if(mats.sea){mats.sea.normalMap.offset.x=(mats.sea.normalMap.offset.x+dt*.03)%1;mats.sea.normalMap.offset.y=(mats.sea.normalMap.offset.y+dt*.015)%1;}
  if(peds.mesh){peds.forEach((p,i)=>{p.t=(p.t+p.v*dt*8/4)%4;const s=p.t|0,f=p.t-s,E=50;
      const c=[[-E+f*2*E,-E],[E,-E+f*2*E],[E-f*2*E,E],[-E,E-f*2*E]][s];
      dummy.position.set(p.bx+c[0],.85+Math.abs(Math.sin(p.t*220))*.06,p.bz+c[1]);dummy.rotation.set(0,0,0);dummy.scale.set(1,1,1);dummy.updateMatrix();peds.mesh.setMatrixAt(i,dummy.matrix);});
    peds.mesh.instanceMatrix.needsUpdate=true;}
  for(const t of traffic){if(!t.mesh.visible)continue;const n=t.r.pts.length;const near=Math.hypot(t.x-px,t.z-pz)<9;
    t.bump=Math.max(0,t.bump-dt);const v=(near||t.bump)?0:t.v;t.i+=t.dir*v*dt/6;
    if(t.r.closed)t.i=(t.i+n)%n;else if(t.i>=n-1){t.i=n-1.001;t.dir=-1;}else if(t.i<0){t.i=0;t.dir=1;}
    const k=t.i|0,f=t.i-k,a=t.r.pts[k],b=t.r.pts[(k+1)%n];const h=Math.atan2((b.x-a.x)*t.dir,(b.z-a.z)*t.dir);
    t.x=a.x+(b.x-a.x)*f-Math.cos(h)*3.4;t.z=a.z+(b.z-a.z)*f+Math.sin(h)*3.4;
    t.mesh.position.set(t.x,a.y+(b.y-a.y)*f,t.z);t.mesh.rotation.y=h;}
}
function collide(o,rad){ // push a {x,z,vx,vz} body out of static geometry; returns impact speed
  let impact=0;const cx=Math.floor(o.x/CELL),cz=Math.floor(o.z/CELL);
  const bounce=(nx,nz,pen)=>{o.x+=nx*pen;o.z+=nz*pen;const vn=o.vx*nx+o.vz*nz;if(vn<0){o.vx-=nx*vn*1.3;o.vz-=nz*vn*1.3;o.vx*=.93;o.vz*=.93;impact=Math.max(impact,-vn);}};
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const k=(cx+i)+','+(cz+j);
    for(const c of colliders.circles.get(k)||[]){const dx=o.x-c.x,dz=o.z-c.z,d=Math.hypot(dx,dz);if(d<c.r+rad&&d>0)bounce(dx/d,dz/d,c.r+rad-d);}
    for(const b of colliders.boxes.get(k)||[]){const dx=o.x-b.x,dz=o.z-b.z,px=b.hx+rad-Math.abs(dx),pz=b.hz+rad-Math.abs(dz);
      if(px>0&&pz>0){if(px<pz)bounce(Math.sign(dx)||1,0,px);else bounce(0,Math.sign(dz)||1,pz);}}}
  if(Math.abs(o.x)>1850){o.x=Math.sign(o.x)*1850;o.vx*=-.3;} if(Math.abs(o.z)>1850){o.z=Math.sign(o.z)*1850;o.vz*=-.3;}
  return impact;
}
function build(scene){
  defineRoads();buildTerrain(scene);buildRoads(scene);buildCity(scene);buildNature(scene);buildCircuit(scene);
  tunnel(scene,roads[2],Math.floor(tracks.pass.pts.length*.42),Math.floor(tracks.pass.pts.length*.50),'#5d5a55');
  tunnel(scene,roads.find(r=>r.kind==='city'&&r.pts[0].x===120&&r.pts[0].z===-360),28,56,'#40444c');
  const sea=new T.Mesh(new T.PlaneGeometry(2600,3800),new T.MeshStandardMaterial({color:'#0e5d78',roughness:.16,metalness:.6,normalMap:Tex.get('water').normalMap.clone()}));
  mats.sea=sea.material;mats.sea.normalMap.repeat.set(110,160);mats.sea.normalScale.set(.35,.35);
  sea.rotation.x=-Math.PI/2;sea.position.set(-2540,-1.2,0);scene.add(sea);
  buildLife(scene);
}
const viewpoints=[{n:'Summit Lookout',x:-100,z:-1300},{n:'Lighthouse Bend',x:-1420,z:480},{n:'Red Mesa',x:1420,z:360},{n:'Skyline Park',x:0,z:0},{n:'Apex Paddock',x:-200,z:945},{n:'Coast Bridge',x:-1370,z:60}];
return {build,update,ground,nearestRoad,collide,region,tracks,roads,traffic,mats,viewpoints,canvasTex,clamp,smooth};
})();
