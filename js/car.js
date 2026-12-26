'use strict';
const CarModel = (()=>{
const T=THREE;
// side profiles [z, y]; car faces +z
const PROFILES={
 coupe:{body:[[-2.25,.35],[-2.3,.95],[-1.7,1.02],[-.9,1.0],[.85,.92],[2.1,.72],[2.3,.5],[2.25,.28]],cab:[[-1.55,.98],[-.75,1.42],[.2,1.42],[1.0,.92]],wb:1.38,r:.36},
 sedan:{body:[[-2.35,.38],[-2.4,1.02],[-1.6,1.08],[.9,.98],[2.2,.8],[2.4,.55],[2.35,.3]],cab:[[-1.55,1.04],[-.95,1.5],[.35,1.5],[1.05,.98]],wb:1.45,r:.36},
 muscle:{body:[[-2.45,.4],[-2.48,1.08],[-1.5,1.1],[.6,1.02],[2.4,.92],[2.52,.65],[2.45,.34]],cab:[[-1.5,1.08],[-.8,1.45],[.05,1.45],[.7,1.02]],wb:1.5,r:.37},
 super:{body:[[-2.2,.34],[-2.28,.9],[-1.4,.98],[-.4,.86],[.9,.74],[2.15,.46],[2.3,.3],[2.2,.22]],cab:[[-1.2,.9],[-.3,1.2],[.35,1.18],[1.15,.72]],wb:1.36,r:.36},
 hyper:{body:[[-2.3,.3],[-2.38,.88],[-1.5,1.0],[-.3,.86],[1.0,.76],[2.2,.48],[2.38,.28],[2.3,.2]],cab:[[-1.35,.92],[-.2,1.18],[.5,1.14],[1.3,.72]],wb:1.42,r:.37},
 gt:{body:[[-2.2,.32],[-2.25,.92],[-1.2,.98],[.2,.9],[1.4,.78],[2.3,.56],[2.35,.26]],cab:[[-1.5,.94],[-.75,1.3],[-.05,1.28],[.55,.86]],wb:1.4,r:.37},
 rear:{body:[[-2.15,.36],[-2.22,.82],[-1.5,1.0],[.8,.92],[1.5,.82],[2.1,.66],[2.25,.45],[2.15,.28]],cab:[[-1.7,.92],[-.6,1.36],[.2,1.36],[.95,.9]],wb:1.26,r:.36},
};
const std=o=>new T.MeshStandardMaterial(o);
const tyreM=std({color:'#111214',roughness:.95}),carbon=std({color:'#15171b',roughness:.45,metalness:.5}),chrome=std({color:'#cfd4da',metalness:1,roughness:.2});
Tex.use(tyreM,'tread',4,1,.8);tyreM.color.set('#1d1f23');
Tex.use(carbon,'carbon',6,6,.5);carbon.color.set('#2a2d33');
const box=new T.BoxGeometry(1,1,1);
function B(g,m,x,y,z,sx,sy,sz){const o=new T.Mesh(box,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=true;g.add(o);return o;}
function extrude(pts,width,taper,topTaper,baseY){
  const s=new T.Shape();s.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)s.lineTo(pts[i][0],pts[i][1]);s.closePath();
  const bev=.09,g=new T.ExtrudeGeometry(s,{depth:width-bev*2,bevelEnabled:true,bevelSize:bev,bevelThickness:bev,bevelSegments:3,steps:6});
  g.translate(0,0,-(width-bev*2)/2);g.rotateY(-Math.PI/2);
  const p=g.attributes.position;let ymax=0;for(let i=0;i<p.count;i++)ymax=Math.max(ymax,p.getY(i));
  for(let i=0;i<p.count;i++){const z=p.getZ(i),y=p.getY(i);let k=1-taper*Math.pow(Math.min(1,Math.abs(z)/2.4),4);
    k*=1-topTaper*Math.max(0,(y-baseY)/(ymax-baseY||1));p.setX(i,p.getX(i)*k);}
  g.computeVertexNormals();return g;
}
function paintMat(c,finish){
  const m=new T.MeshPhysicalMaterial({color:c});
  const f={Gloss:[.25,.1,1],Metallic:[.28,.75,1],Matte:[.8,.15,0],Pearl:[.2,.45,1]}[finish];
  m.roughness=f[0];m.metalness=f[1];m.clearcoat=f[2];m.clearcoatRoughness=.06;
  if(finish==='Pearl'){m.iridescence=.8;m.iridescenceIOR=1.6;}
  return m;
}
function wheel(r,w,style,rim){
  const g=new T.Group(),spin=new T.Group();g.add(spin);
  const t=new T.Mesh(new T.TorusGeometry(r-.11,.11,10,28),tyreM);t.rotation.y=Math.PI/2;t.scale.z=w/.22;t.castShadow=true;spin.add(t);
  const m=std({color:{Silver:'#c9ced4',Black:'#1b1d21',Gold:'#caa13a',Bronze:'#8c5a34',Red:'#b3121f'}[rim],metalness:.9,roughness:.3});
  const disc=new T.Mesh(new T.CylinderGeometry(r*.5,r*.5,.04,20),std({color:'#555a60',metalness:.8,roughness:.4}));disc.rotation.z=Math.PI/2;spin.add(disc);
  const lip=new T.Mesh(new T.TorusGeometry(r*.7,.025,8,28),m);lip.rotation.y=Math.PI/2;
  const face=w*.42;
  for(const s of[-1,1]){const l=lip.clone();l.position.x=s*face*(style==='Deep dish'?.6:1);spin.add(l);
    const n={'Five spoke':5,'Multi spoke':12,'Turbofan':18,'Split six':6,'Deep dish':8}[style];
    for(let i=0;i<n;i++){const a=i/n*Math.PI*2;for(const off of style==='Split six'?[-.12,.12]:[0]){
      const sp=B(spin,m,s*face*(style==='Deep dish'?.45:.9),Math.sin(a+off)*r*.35,Math.cos(a+off)*r*.35,.03,style==='Turbofan'?.09:style==='Five spoke'?.08:.035,r*.7);sp.rotation.x=-(a+off);}}
    const hub=new T.Mesh(new T.CylinderGeometry(.07,.07,.05,10),chrome);hub.rotation.z=Math.PI/2;hub.position.x=s*face;spin.add(hub);}
  g.userData.spin=spin;return g;
}
function label(text,bg,fg,w,h){return new T.MeshBasicMaterial({transparent:true,map:World.canvasTex(256,128,(g)=>{if(bg){g.fillStyle=bg;g.beginPath();g.arc(128,64,62,0,7);g.fill();}g.fillStyle=fg;g.font='italic bold '+(bg?72:38)+'px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(text,128,68);})});}

function build(car,cfg){
  const c=Object.assign(defaults(car),cfg||{});
  const root=new T.Group(),body=new T.Group();root.add(body);
  const paint=paintMat(c.color,c.finish),accent=paintMat(c.color==='#f4f4f4'?'#c0121c':'#f4f4f4','Gloss');
  const trim=std({color:{Black:'#17181c',Tan:'#a8783f',Red:'#7d1219',White:'#cfcfcf',Blue:'#173a70'}[c.interior],roughness:.8});
  const glass=new T.MeshPhysicalMaterial({color:'#0c141c',metalness:.2,roughness:.03,transparent:true,opacity:{Clear:.34,Smoke:.6,Limo:.9}[c.tint]});
  const head=new T.MeshStandardMaterial({color:'#eef6ff',emissive:'#dbeaff',emissiveIntensity:.5});
  const tail=new T.MeshStandardMaterial({color:'#7a0000',emissive:'#ff1010',emissiveIntensity:.5});
  const formula=car.body==='formula';
  const P=formula?{wb:1.75,r:.36}:PROFILES[car.body];
  const wide=c.kit==='Widebody'?1.08:1,W=2.0*wide,lift={Low:-.07,Standard:0,Raised:.1}[c.height];
  let roof=null;
  const steering=new T.Group(),interior=new T.Group();body.add(interior);
  if(formula){
    B(body,carbon,0,.22,0,1.5,.08,3.9);
    const hull=new T.Mesh(extrude([[-1.9,.25],[-1.8,.62],[-.9,.86],[-.55,.66],[.45,.62],[1.3,.52],[2.7,.32],[2.7,.24]],.74,.45,.25,.3),paint);hull.castShadow=true;body.add(hull);
    for(const s of[-1,1]){B(body,paint,s*.62,.46,-.55,.45,.38,1.5);B(body,carbon,s*.62,.5,.22,.4,.26,.06);
      for(const z of[1.75,-1.75]){B(body,carbon,s*.62,.4,z,.75,.05,.07);B(body,carbon,s*.62,.5,z-.25,.75,.05,.07);}
      B(body,carbon,s*1.02,.3,2.62,.05,.3,.6);B(body,carbon,s*.82,.98,-2.0,.05,.6,.7);B(body,tail,s*.82,1.0,-2.36,.06,.3,.03);}
    B(body,accent,0,.2,2.65,2.05,.05,.45);B(body,paint,0,.33,2.5,1.9,.04,.22);
    B(body,paint,0,1.2,-2.05,1.65,.06,.42);B(body,accent,0,.98,-2.1,1.65,.04,.3);B(body,carbon,0,.75,-2.0,.1,.6,.2);
    const halo=new T.Mesh(new T.TorusGeometry(.36,.035,8,24,Math.PI),carbon);halo.position.set(0,.86,-.05);halo.rotation.x=Math.PI/2;body.add(halo);B(body,carbon,0,.74,.32,.06,.28,.06).rotation.x=.3;
    B(body,std({color:c.color==='#f4f4f4'?'#d00':'#fff'}),0,.83,-.45,.3,.3,.32);B(body,carbon,0,.96,-.85,.3,.4,.5);
    B(body,tail,0,.45,-1.96,.14,.14,.04);
    steering.position.set(0,.7,.22);B(steering,carbon,0,0,0,.34,.16,.04);B(steering,std({color:'#0af',emissive:'#0af'}),0,.02,-.03,.12,.05,.01);
    for(const s of[-1,1])B(steering,trim,s*.18,-.01,0,.05,.2,.05);
  }else{
    const shift=p=>[p[0],p[1]+lift];
    const hull=new T.Mesh(extrude(P.body.map(shift),W,.14,.1,.5+lift),paint);hull.castShadow=hull.receiveShadow=true;body.add(hull);
    const cabPts=P.cab.map(shift);
    const gl=new T.Mesh(extrude(cabPts,1.68,.06,.22,.95+lift),glass);body.add(gl);
    const roofZ=(cabPts[1][0]+cabPts[2][0])/2,roofL=cabPts[2][0]-cabPts[1][0];
    roof=B(body,c.livery==='Two-tone'?carbon:paint,0,cabPts[1][1]+.02,roofZ,1.24,.07,roofL+.12);
    for(const s of[-1,1]){const a=cabPts[2],b=cabPts[3],len=Math.hypot(b[0]-a[0],b[1]-a[1]);
      const pil=B(body,paint,s*.7,(a[1]+b[1])/2,(a[0]+b[0])/2,.07,.07,len);pil.rotation.x=Math.atan2(a[1]-b[1],b[0]-a[0]);
      B(body,paint,s*(W/2+.1),cabPts[3][1]+.14,cabPts[3][0]-.25,.17,.1,.12);
      B(body,carbon,s*(W/2-.04),.34+lift,0,.1,.2,P.wb*2-.8);
      const nose=P.body[P.body.length-2][0],tz=P.body[1][0];
      B(body,head,s*.6,.6+lift,nose-.06,.4,.09,.08);B(body,tail,s*.62,.78+lift,tz-.04,.46,.09,.08);
      for(const z of[P.wb,-P.wb]){const a2=new T.Mesh(new T.TorusGeometry(P.r+.09,c.kit==='Stock'?.045:.08,6,20,Math.PI),c.kit==='Widebody'?paint:carbon);a2.rotation.y=Math.PI/2;a2.position.set(s*(W/2-.02),P.r,z);body.add(a2);}
    }
    const front=P.body[P.body.length-1][0],rear=P.body[0][0];
    B(body,carbon,0,.42+lift,front+.03,1.1,.2,.06);
    if(car.body==='sedan'||car.body==='coupe'&&car.cat==='Isar')for(const s of[-1,1])B(body,chrome,s*.19,.58+lift,front+.07,.3,.16,.03);
    if(c.splitter==='Yes'||c.kit!=='Stock')B(body,carbon,0,.22+lift,front-.02,W*.92,.05,.42);
    if(c.diffuser==='Yes'){B(body,carbon,0,.28+lift,rear+.1,W*.8,.12,.4);for(let i=-2;i<=2;i++)B(body,carbon,i*.3,.22+lift,rear,.04,.2,.4);}
    const ex={Stock:.07,Sport:.1,Race:.13}[c.exhaust];
    if(car.cyl)for(const s of c.exhaust==='Race'?[-.6,-.3,.3,.6]:[-.5,.5]){const e=new T.Mesh(new T.CylinderGeometry(ex,ex,.2,12),chrome);e.rotation.x=Math.PI/2;e.position.set(s,.44+lift,rear-.04);body.add(e);}
    let sp=c.spoiler;if(sp==='Stock')sp=car.df>1.4?'GT wing':car.df>.75?'Wing':'Lip';
    const ty=P.body[2][1]+lift;
    if(sp==='Lip')B(body,carbon,0,P.body[1][1]+lift+.05,rear+.15,W*.82,.05,.22);
    if(sp==='Wing'){B(body,carbon,0,ty+.18,rear+.3,W*.85,.05,.36);for(const s of[-.6,.6])B(body,carbon,s,ty+.05,rear+.32,.06,.24,.16);}
    if(sp==='GT wing'){B(body,carbon,0,ty+.46,rear+.22,W*.98,.06,.44);for(const s of[-.55,.55])B(body,carbon,s,ty+.22,rear+.35,.06,.5,.14);for(const s of[-1,1])B(body,paint,s*W*.49,ty+.45,rear+.22,.04,.22,.5);}
    const hood=(z,x,sx,m)=>{ // strip that follows the top profile
      const pts=P.body.slice(1,-1);for(let i=0;i<pts.length-1;i++){const a=pts[i],b=pts[i+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]);
        const o=B(body,m,x,(a[1]+b[1])/2+lift+.095,(a[0]+b[0])/2,sx,.012,L);o.rotation.x=-Math.atan2(b[1]-a[1],b[0]-a[0]);}};
    if(c.livery==='Twin stripes'){for(const s of[-.22,.22]){hood(0,s,.24,accent);B(body,accent,s,cabPts[1][1]+.062,roofZ,.2,.01,roofL+.12);}}
    if(c.livery==='Side flash')for(const s of[-1,1]){B(body,accent,s*(W/2+.004),.66+lift,-.2,.015,.1,2.4);B(body,std({color:'#e10'}),s*(W/2+.006),.54+lift,-.6,.015,.07,1.8);}
    const side=(mat,w,h,z)=>{for(const s of[-1,1]){const m=new T.Mesh(new T.PlaneGeometry(w,h),mat);m.position.set(s*(W/2+.02),.66+lift,z);m.rotation.y=s*Math.PI/2;body.add(m);}};
    if(c.livery==='Race number')side(label(String(car.id+7),'#fff','#111'),.9,.45,0);
    if(c.decal==='Velocity X')side(label('VELOCITY X',null,'#fff'),1.6,.8,-.1);
    if(c.decal==='Flames')for(const s of[-1,1])for(let i=0;i<5;i++)B(body,std({color:i%2?'#fb0':'#f40',emissive:'#420'}),s*(W/2+.01),.46+lift+i*.07,.7-i*.12,.012,.05,1.3-i*.18);
    if(c.decal==='Chequers')for(const s of[-1,1])for(let i=0;i<10;i++)for(let j=0;j<2;j++)if((i+j)%2)B(body,accent,s*(W/2+.008),.5+lift+j*.12,-1+i*.12,.012,.12,.12);
    // cockpit
    const dashZ=cabPts[3][0]-.3,dy=cabPts[3][1]+.08,belt=Math.max(cabPts[0][1],cabPts[3][1])+.05;
    B(interior,trim,0,belt,(cabPts[0][0]+dashZ)/2,1.55,.03,dashZ-cabPts[0][0]);
    B(interior,trim,0,dy-.05,dashZ,1.5,.14,.42);B(interior,carbon,.38,dy+.05,dashZ-.14,.44,.1,.12);
    B(interior,std({color:'#001018',emissive:'#08a0c8',emissiveIntensity:.6}),-.05,dy-.02,dashZ-.22,.34,.16,.02);
    for(const s of[-.38,.38]){B(interior,trim,s,belt+.03,dashZ-1.25,.46,.14,.5);B(interior,trim,s,belt+.16,dashZ-1.55,.46,.34,.12);}
    steering.position.set(.38,dy-.05,dashZ-.34);
    const sw=new T.Mesh(new T.TorusGeometry(.17,.025,8,24),carbon);steering.add(sw);B(steering,carbon,0,0,0,.32,.04,.02);
  }
  interior.add(steering);
  const wheels=[];
  for(const z of[P.wb,-P.wb])for(const s of[1,-1]){const rearW=z<0;const w=wheel(P.r,formula?(rearW?.52:.4):(c.kit==='Widebody'?.38:.3),c.wheels,c.rimColor);
    w.position.set(s*(formula?.98:W/2-.12),P.r,z);root.add(w);wheels.push(w);
    if(c.tyreType!=='Street'){const band=new T.Mesh(new T.TorusGeometry(P.r-.12,.012,6,24),std({color:{Sport:'#e33',Slick:'#fd2','Off-road':'#999'}[c.tyreType],emissive:'#220000'}));band.rotation.y=Math.PI/2;band.position.x=s*(formula?(rearW?.27:.21):.17);w.userData.spin.add(band);}}
  const seat=formula?{x:0,y:1.04,z:-.42}:{x:.38,y:P.cab[1][1]+lift-.11,z:P.cab[3][0]-1.25};
  root.userData={body,wheels,steering,tail,head,seat,roof,formula,front:formula?2.9:2.4,paint};
  return root;
}
function simple(color){
  const g=new T.Group(),m=std({color,roughness:.35,metalness:.5});
  B(g,m,0,.7,0,1.9,.6,4.3);B(g,std({color:'#1a2530',roughness:.1,metalness:.6}),0,1.2,-.2,1.7,.5,2.1);
  for(const x of[-.9,.9])for(const z of[-1.35,1.35])B(g,tyreM,x,.34,z,.28,.66,.66);
  B(g,std({color:'#fff',emissive:'#ffd'}),0,.72,2.16,1.5,.12,.04);B(g,std({color:'#900',emissive:'#f00'}),0,.75,-2.16,1.5,.12,.04);
  return g;
}
function defaults(car){return {color:car.color,finish:'Metallic',livery:car.body==='formula'?'None':'None',decal:'None',wheels:'Five spoke',rimColor:'Silver',tyreType:car.body==='formula'?'Slick':'Sport',spoiler:'Stock',kit:'Stock',splitter:'No',diffuser:'No',exhaust:'Stock',height:'Standard',tint:'Smoke',interior:'Black'};}
return {build,simple,defaults};
})();
