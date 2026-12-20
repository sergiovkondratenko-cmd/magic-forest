import {saffron,saffronSkin} from './mycelium.js'
import {sedge,boletus,boleteMaterial} from './real/understory.js'
import {groundcover,doorstepGap} from './groundcover.js'
import {meadowPaths} from './meadow.js'
import {wildflower,flowerMaterial} from './wildflowers.js'
// Botanical models are constructed once per species and detail tier. All trees have
// real volumes; even the silhouettes at high altitude are solid meshes.
import * as THREE from 'three';
import {buildBirds} from './birds.js';
import {woodlandMaterial} from './foliage.js';
import {arbor,orchardTypes,speciesList} from './arbor.js';

const tau = Math.PI * 2;
const V = (x=0,y=0,z=0) => new THREE.Vector3(x,y,z);
const radial = (r,y,a) => V(r*Math.cos(a), y, r*Math.sin(a));
const col = (c,k=1) => new THREE.Color(c).multiplyScalar(k);

function specimen(species, tier, rng, compact) {
  const P=[], C=[], N=[],G=[];
  if(speciesList.includes(species)||['bush','berry'].includes(species))return arbor(species,tier,rng,compact);
  const textured=['snag','stump'].includes(species);
  const near=tier===0, mid=tier===1, far=tier===2;
  const R = (a,b)=> a+(b-a)*rng();
  const tri = (a,b,c,tone,lum=1,tag=0,center=null,uv=null) => {
    const n=b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    const tint=col(tone,lum);
    // Unshared vertices carry a soft radial normal over broad crowns and
    // the same per-face projection on all three corners of each branch.
    const axis=Math.abs(n.x)>.66?0:Math.abs(n.y)>.65?1:2;
    let i=0;
    for (const p of [a,b,c]) {
      P.push(...p); C.push(...tint);
      if(center){
        const smooth=p.clone().sub(center).normalize();
        N.push(...smooth.lerp(n,.28).normalize());
      }else N.push(...n);
      if(textured){
        if(uv)G.push(...uv[i++],tag);
        else G.push((axis===0?p.z:p.x)/11,(axis===1?p.z:p.y)/11,tag);
      }
    }
  };
  // Taper a twig along a pair of endpoints.
  function limb(a,b,ra,rb,c,segments=6) {
    const e=b.clone().sub(a).normalize();
    const s=e.clone().cross(Math.abs(e.x)<.7 ? V(1,0,0):V(0,0,1)).normalize();
    const t=e.clone().cross(s);
    function edge(p,r,i) {
      const ang=i*tau/segments;
      return p.clone().addScaledVector(s,r*Math.cos(ang)).addScaledVector(t,r*Math.sin(ang));
    }
    const bark=textured&&ra>.19;
    const texU=tau*ra/(segments*6), texV=a.distanceTo(b)/10;
    for (let i=0;i<segments;i++) {
      const l=edge(a,ra,i),r=edge(a,ra,i+1),u=edge(b,rb,i),v=edge(b,rb,i+1);
      const tone=col(c,R(.77,1.13));
      if(bark){
        const x=i*texU,x2=x+texU;
        tri(l,r,u,tone,1,1,null,[[x,0],[x2,0],[x,texV]]);
        if(rb>0)tri(r,v,u,tone,1,1,null,[[x2,0],[x2,texV],[x,texV]]);
      }else{
        tri(l,r,u,tone);
        if(rb>0)tri(r,v,u,tone);
      }
    }
  }
  // Layered radial profiles with irregular, shaded lower surfaces.
  function lobe(center,rx,ry,rz,c,n=6,jitter=.12,belly=0) {
    const angle=rng()*tau;
    // Stagger the shoulders for softer crowns, fruit and mushroom caps.
    const tag=textured&&rx>1.4?2:0;
    const rounded=!far&&(rx>3.5||(near&&rx>.45));
    if(rounded)n=Math.max(5,n-2);
    const ring=Array.from({length:n},(_,i)=>{
      const a=i*tau/n+angle;
      return center.clone().add(V(rx*Math.cos(a)*R(1-jitter,1+jitter),ry*(belly+R(-jitter,jitter)),rz*Math.sin(a)*R(1-jitter,1+jitter)));
    });
    const top=center.clone().add(V(rx*jitter,ry,0)),base=center.clone().add(V(0,-ry,0));
    if(rounded){
      const high=[],low=[];
      for(let i=0;i<n;i++){
        const a=(i+.5)*tau/n+angle;
        high.push(center.clone().add(V(rx*.79*Math.cos(a),ry*(.56+belly+R(-jitter,jitter)),rz*.79*Math.sin(a))));
        low.push(center.clone().add(V(rx*.91*Math.cos(a-tau*.5/n),ry*(-.43+belly+R(-jitter,jitter)),rz*.91*Math.sin(a-tau*.5/n))));
      }
      for(let i=0;i<n;i++){
        const next=(i+1)%n;
        tri(high[i],top,high[next],c,R(1.04,1.29),tag,tag?center:null);
        tri(low[i],high[i],low[next],c,R(.79,1.08),tag,tag?center:null);
        tri(high[i],high[next],low[next],c,R(.89,1.18),tag,tag?center:null);
        tri(low[i],low[next],base,c,R(.56,.79),tag,tag?center:null);
      }
      return;
    }
    for(let i=0;i<n;i++) {
      const a=ring[i],b=ring[(i+1)%n];
      tri(a,top,b,c,R(1.02,1.25),tag,tag?center:null);
      tri(a,b,base,c,R(.55,.82),tag,tag?center:null);
    }
  }
  function leaf(p,yaw,len,rise,width,c){
    const tip=p.clone().add(radial(len,rise,yaw));
    const mid=p.clone().lerp(tip,.45); mid.y+=.13*len;
    const side=radial(width,0,yaw+Math.PI/2);
    const a=mid.clone().add(side),b=mid.clone().sub(side);
    tri(p,a,tip,c); tri(p,tip,b,c,.79);
  }
  const bark='#775945';
  if(species==='snag'){
    // A few dead stems survived the felling, stripped to thin lateral twigs.
    const root=V(0,-.9),tip=V(1.8,34,-.5)
    limb(root,tip,.51,.06,'#79614e',near?6:4)
    for(let j=0;j<(near?18:10);j++){
      const t=.31+.037*j,a=j*2.4
      const fork=root.clone().lerp(tip,t),len=R(.9,5)*(1.4-t)
      const b=fork.clone().add(radial(len,len*R(.3,1.9),a))
      limb(fork,b,.14,.015,'#665445',3)
      if(near)limb(fork.clone().lerp(b,.62),b.clone().add(radial(.9,1.4,a+1.4)),.053,0,'#716150',3)
    }
  } else if(species==='coppice'||species==='sapling'){
    // Willow-like shoots share a rootstock. Single saplings remain narrow
    // and carry separate leafy sprays on exposed, reddish stems.
    const stool=species==='coppice',twig=stool?'#985931':'#80553c'
    const count=stool?(near?9:5):1
    for(let j=0;j<count;j++){
      const a=j*2.4,ht=stool?5.6+1.55*Math.cos(j*4.1):12
      const r=stool?.76+.29*(j%5):.64
      const root=radial(stool?.28:0,-.49,a)
      const tip=radial(r,ht,a)
      const bow=radial(r*.52,ht*.47,a+.18)
      if(near){
        limb(root,bow,stool?.09:.17,stool?.061:.1,twig,4)
        limb(bow,tip,stool?.064:.11,.022,twig,3)
      }else limb(root,tip,stool?.11:.19,.04,twig,3)
      const shoots=stool?(near?3:1):(near?12:6)
      for(let k=0;k<shoots;k++){
        const pos=stool?.48+k*.21:.32+.65*k/shoots
        const side=a+k*2.4,base=root.clone().lerp(tip,pos)
        const end=base.clone().add(radial((stool?1.1:2.1)*R(.52,1.05),R(.4,1.55),side))
        const green=['#619534','#87b340','#4d7633','#668936','#9fbb48'][(k+j)%5]
        limb(base,end,stool?.044:.076,0,twig,3)
        if(near){
          for(let l=0;l<5;l++){
            const spin=side+l*2.4
            const node=base.clone().lerp(end,.44+l*.14)
            leaf(node,spin,R(.46,1.13),R(-.18,.66),R(.15,.38),green)
          }
        }else for(let l=0;l<4;l++)leaf(end,side+l*2.4,stool?1.18:1.66,R(-.51,1.1),.52,green)
      }
      if(near)for(let k=0;k<6;k++)leaf(tip,k*2.4,.77,R(.04,.76),.28,k%2?'#84ad41':'#a5c647')
    }
  } else if(species==='fallen'){
    const a=V(-3.2,-.14,.8),b=V(3.6,.29,-.64)
    limb(a,b,.36,.1,'#79604d',5)
    for(let j=0;j<3;j++){
      const p=a.clone().lerp(b,.24+.32*j)
      limb(p,p.clone().add(radial(1.79,.55,1.2+j*3.1)),.105,0,'#6d5239',3)
    }
  } else if(species==='stump'){
    const n=near?10:6;
    limb(V(0,-1),V(0,2.35),1.85,1.51,'#835233',n);
    const point=(r,i)=>radial(r,2.35,i*tau/n);
    for(let i=0;i<n;i++){
      tri(point(1.51,i),point(0,0),point(1.51,i+1),'#f2bf76');
      if(!near)continue;
      if(i%2===0)limb(point(1,i),radial(2.9,-.15,tau*i/n),.73,.33,bark,5);
      for(const [j,r] of [.5,1.09,1.35].entries()){
        const a=point(r,i),b=point(r,i+1);
        a.y=b.y=2.36;
        limb(a,b,.04,.04,j===2?'#844623':'#bd7f45',3);
      }
      if(i<4)lobe(point(1.37,i),.54,.3,.42,'#869538',4);
    }
  } else if(species==='reeds'){
    // Fanned, folded leaves and scattered seed heads. At a distance keep
    // the green and straw-coloured silhouettes, not hundreds of capsules.
    for(let i=0;i<(near?11:mid?7:4);i++){
      const a=i*2.4, len=R(5.7,9.8)
      const p=radial(R(.09,.62),-.3,a)
      const tone=['#779640','#526f28','#93ab40','#738f36','#bd9f4e','#527734'][i%6]
      const tip=p.clone().add(radial(R(1.13,2.95),len,a))
      const side=radial(near?R(.10,.20):mid?.28:.57,0,a+Math.PI/2)
      const midleaf=p.clone().add(radial(R(.34,.76),len*.68,a))
      const b=midleaf.clone().add(side),d=midleaf.clone().sub(side)
      if(far){
        tri(p.clone().sub(side),p.clone().add(side),tip,tone)
      }else if(mid){
        tri(p,b,d,tone,.78);tri(b,tip,d,tone,1.17)
      }else{
        const bent=i%4===3
        const toe=tip.clone().add(radial(.53,bent?-.51:.54,a))
        const low=p.clone().add(side.clone().multiplyScalar(.68))
        const high=p.clone().sub(side.clone().multiplyScalar(.68))
        tri(low,b,midleaf,tone,.94);tri(low,midleaf,high,tone,.8)
        tri(high,midleaf,d,tone,.61)
        tri(b,tip,midleaf,tone,1.13);tri(midleaf,tip,d,tone,.88)
        if(bent)tri(tip.clone().add(side),toe,tip.clone().sub(side),tone,1.18)
      }
    }
    if(near || mid){
      const p=V(0,-.18,0),q=V(.32,8.04,-.66),tip=V(.36,9.47,-.79)
      limb(p,q,.064,.046,'#767835',3)
      limb(q,tip,.165,.136,'#793f20',near?5:3)
      if(near){
        limb(tip,tip.clone().add(V(0,.18,0)),.14,.046,'#a26537',5)
        limb(tip,tip.clone().add(V(.05,.67,-.05)),.04,.017,'#684627',3)
      }
    }
  } else if(species==='grass') {
    // Keep the established, taller tussocks between the fine ground covers.
    return sedge(R,near?1:2).scale(7.3,8.1,7.3);
  } else if(species==='capSaffron'&&near){
    return saffron(compact);
  } else if(species==='capBolete'&&near){
    return boletus(R,0).scale(3.69,5.34,3.69);
  } else if(species==='needles'){
    // Sprays of fallen needles push out of the textured mat near the caps.
    for(let i=0;i<(near?33:9);i++){
      const angle=tau*rng(), tip=R(.18,.5), lift=R(.02,.12);
      const a=radial(R(.15,.77),-.04,i*2.4);
      const b=a.clone().add(radial(tip,lift,angle));
      const m=a.clone().lerp(b,.55);
      m.y+=.067;
      const side=radial(.015,0,angle+Math.PI*.5);
      const l=m.clone().add(side),r=m.clone().sub(side);
      const tone=['#e4a74d','#9c652b','#784022','#c88f45'][i%4];
      tri(a,l,r,tone);tri(b,r,l,tone,.81);
    }
  } else if(species.startsWith('cap')){
    // Soft brown porcini and fluted chanterelles at the foot of the forest,
    // orange milk caps with concentric markings beneath the pines (plate 8).
    const bolete=species==='capBolete',milk=species==='capSaffron';
    const rim=milk?.44:bolete?.56:.47;
    const shade=bolete?'#ac6129':milk?'#fa8922':'#ffb62a';
    const underside=bolete?'#f4d592':milk?'#ffaf50':'#ffcb54';
    const n=near?(milk?16:11):6;
    limb(V(0,-.19),V(.026,rim-.065),bolete?.176:.076,bolete?.103:.058,
      bolete?'#fee0ac':milk?'#ffb059':'#ffd77a',near?8:4);
    const outline=!near?[[0,bolete?.23:0],[1,0],[0,-.118]]:
      bolete?[[0,.238],[.59,.19],[.95,.089],[1,0],[.52,-.037],[0,-.047]]:
      milk?[[0,-.06],[.4,-.03],[.54,-.019],[.7,.014],[.82,.023],[.96,.038],[1,-.006],[.55,-.089],[0,-.18]]:
      [[0,-.096],[.53,-.047],[.96,.034],[1,-.003],[.4,-.136],[0,-.206]];
    const ring=outline.map(([r,h])=>Array.from({length:n},(_,i)=>{
      const a=i*tau/n;
      const lobes=Math.sin(3*a)+.79*Math.cos(5*a);
      const radius=r*.31*(1+lobes*(bolete?.013:milk?.038:.088));
      const height=rim+h+r*lobes*(bolete?.007:milk?.013:.049);
      return radial(radius,height,a).add(V(.026));
    }));
    for(let j=1;j<ring.length;j++){
      const under=j>ring.length-(near?3:2);
      const tone=under?underside:near&&milk?[null,'#cf591c','#ed8027','#fe9e33','#e47016','#ff9730','#ffb746'][j]:shade;
      for(let i=0;i<n;i++){
        const k=(i+1)%n,l=ring[j-1],r=ring[j];
        const light=under?(i%2?.86:1.25):R(.93,1.08);
        if(j>1)tri(l[i],l[k],r[i],tone,light);
        if(j<ring.length-1)tri(r[i],l[k],r[k],tone,light);
      }
    }
  } else {
    return wildflower(species,tier,rng,compact);
  }
  return done();

  function done(){
    const geom=new THREE.BufferGeometry();
    if(textured)geom.setAttribute('growth',new THREE.Float32BufferAttribute(G,3));
    for(const [k,a] of [['position',P],['normal',N],['color',C]])geom.setAttribute(k,new THREE.Float32BufferAttribute(a,3));
    return geom;
  }
}

export function buildPlants(c) {
  const batches=new Map(), trunks=[], summit=[];
  // Upper and lower elevations, in map units, let the camera pass through
  // foliage and through the cavity under the trees on the cone.
  const wood={oak:[37,2.1],lime:[37,2.1],fir:[52,1.5],apple:[22,1.48],pear:[22,1.48],
              birch:[39,1.1],pine:[48,1.5],plum:[22,1.48],cherry:[22,1.48],
              stump:[2.35,1.85],snag:[34,.51],sapling:[12,.24],coppice:[7,.44]};
  let rand=c.rng(23307);
  const R=(a,b)=>a+(b-a)*rand();
  const pick=a=>a[Math.floor(rand()*a.length)];
  const shade=(a,b)=>col('#ffffff',R(a,b));
  const footprint=(x,y,id)=>Math.hypot(x-c.sites[id][0],y-c.sites[id][1]);
  const canopies=speciesList;
  const transform=new THREE.Object3D();
  function plant(type,x,y,s,stretch=1,h=c.base(x,y),color=shade(.85,1.12)) {
    if(!batches.has(type)) batches.set(type,[]);
    transform.position.set(x,h,-y);
    if(type==='needles'){
      const pitch=Math.atan(c.relief*c.layers.hill[0].properties.height/hr);
      transform.rotation.set(pitch,Math.atan2(x-hx,hy-y),0,'YXZ');
    }else transform.rotation.set(0,rand()*tau,0,'YXZ');
    // Leave the animated doorstep free of the taller atlas grasses, too.
    if(type==='grass'&&(doorstepGap(c,x,y)<1.6||c.within(x,y,'village')))return;
    transform.scale.set(s,stretch*s,s);
    transform.updateMatrix();
    const r=canopies.includes(type)?s*stretch*(type==='fir'||type==='pine'?63:orchardTypes.includes(type)?32:55):s*stretch*(type==='reeds'?12:type==='snag'?34:type==='sapling'?13:7);
    const m=transform.matrix.clone();
    const trunk=wood[type];
    if(trunk){
      const [height,rad]=trunk;
      trunks.push([x,y,h-s*.46,h+height*stretch*s,s*rad]);
      if(type==='fir'&&Math.hypot(x-hx,y-hy)<hr*.56)summit.push([x,y,s*rad]);
    }else if(type==='fallen'){
      // A fallen limb lies nearly flat. Short overlapping sections avoid
      // turning the entire area of the log into a vertical obstacle.
      for(let j=0;j<11;j++){
        const t=j*.1,axis=V(-3.2+6.8*t,-.14+.43*t,.8-1.44*t).applyMatrix4(m);
        trunks.push([axis.x,-axis.z,axis.y-.34*s,axis.y+.28*s,.36*s])
      }
    }
    batches.get(type).push({m,color,sphere:new THREE.Sphere(V(x,h+r*.5,-y),r*.82+4)});
  }
  function addTree(type,x,y,s,h,rooted=true){
    // Partition existing stems without drawing a new site or consuming a
    // location random number. Summit pines retain the atlas distribution.
    const variant=Math.abs(Math.sin(x*9.12+y*6.84));
    if(type==='lime'&&variant<.51)type='birch';
    if(type==='fir'&&Math.hypot(x-hx,y-hy)>hr&&variant<.57)type='pine';
    if(type==='apple'&&variant<.48)type='cherry';
    if(type==='pear'&&variant<.54)type='plum';
    const fruit=orchardTypes.includes(type);
    const ht=type==='fir'||type==='pine'?63:fruit?32:55;
    const stretch=R(.86,1.23);
    plant(type,x,y,s,stretch,h,col(pick(['#fffecf','#fcfefb','#ffffed','#fff6cb','#d6efe1']),R(.91,1.14)));
    if(rooted){
      c.block(x,y,(fruit?1.37:type==='fir'||type==='pine'?1.55:type==='birch'?1.1:2)*s);
      c.treeShadow(x,y,(fruit?12:type==='fir'||type==='pine'?14:18)*s,ht*stretch*s);
    }
  }
  const {axis_x:hx,axis_y:hy,radius:hr}=c.layers.hill[0].properties
  const margin=(x,y)=>Math.hypot(x-hx,y-hy)-hr
  const approaches=[...(c.access||[]),c.climb].filter(Boolean);
  const approach=(x,y)=>(Math.abs(x-hx)<12&&y>285&&y<hy)||
    (x>375&&y<600&&approaches.some(path=>c.distance(x,y,path)<(path===c.climb?(x>=764&&y<=125?29:6):5.2)));
  const bank=(x,y,r)=>y>1020&&x>300&&x<960&&c.distance(x,y,c.layers.water[0].geometry.coordinates[0])<r
  // Source positions have priority over generated infill. Never thin out the
  // registered clearing and hillside, even on the lowest density setting.
  for(const {properties:p, geometry:{coordinates:[x,y]}} of c.layers.vegetation) {
    if(+p.link===20) {
      const s=c.scale(20)*R(.41,.61);
      addTree(p.kind==='pine'?'fir':pick(['oak','lime']),x,y,s,2.5+p.z*c.relief,false);
    } else {
      const form=p.form||(p.kind==='old_stump'?'stump':'sapling')
      const s=c.scale(24)*(form==='stump'?R(.51,1):R(.69,1.19))
      const stretch=R(.7,1.28)
      plant(form,x,y,s,stretch)
      c.shadow(x,y,(form==='snag'?1.8:3.4)*s)
      c.block(x,y,(form==='stump'?1.5:form==='sapling'?.21:.47)*s)
    }
  }

  // Preserve canopy coverage on the larger cone while leaving sunlight
  // through the entire meandering cleft and the summit opening.
  rand=c.rng(6241)
  for(let n=0;n<385*c.density;n++){
    const r=Math.sqrt(rand())*(hr-3),a=tau*rand()
    const x=hx+r*Math.sin(a),y=hy+r*Math.cos(a)
    if(r<18||y<hy&&Math.abs(x-hx)<15)continue
    addTree(r<hr*.56?'fir':pick(['oak','lime']),x,y,c.scale(20)*R(.45,.7),c.surface(x,y),false)
  }
  // Orient small trees just outside each lip. Overhanging crowns and low
  // shrubs interrupt the view of the winding opening without sealing it.
  const slit=c.layers.fissure[0].properties.sections;
  const edge=(x,y)=>Math.hypot(x-hx,y-hy);
  rand=c.rng(6026);
  for(let i=0;i<slit.length;i++){
    const row=slit[i],r=edge(row.x,row.y);
    for(const sign of [-1,1]){
      const x=(sign<0?row.left:row.right)+sign*R(1.5,2.6),y=row.y;
      if(edge(x,y)<hr)plant('bush',x,y,R(.26,.69),1,c.surface(x,y)-.5);
      if(i<6||i%2!==Number(sign<0)||r<12)continue;
      const tx=x+sign*R(1.8,3.5);
      if(edge(tx,y)>hr-1)continue;
      addTree(r<hr*.56?'fir':pick(['lime','oak']),tx,y,c.scale(20)*R(.31,.51),c.surface(tx,y),false);
    }
  }
  for(let i=0;i<11;i++){
    const a=.32+i*(tau-.64)/11,r=R(10.6,14.7);
    const x=hx+r*Math.sin(a),y=hy-r*Math.cos(a);
    addTree('fir',x,y,c.scale(20)*R(.39,.52),c.surface(x,y),false);
    const u=hx+8*Math.sin(a),v=hy-8*Math.cos(a);
    plant('bush',u,v,R(.28,.53),1,c.surface(u,v)-.39);
  }
  // Broken screens on the clearing side, leaving Katya's path clear.
  for(const sign of [-1,1]){
    for(let j=0;j<2;j++){
      const x=hx+sign*(5+j*3),y=hy-hr-4-j*6;
      addTree(j?'lime':'oak',x,y,c.scale(20)*R(.42,.6),c.base(x,y));
    }
    for(let i=0;i<19;i++){
      const x=hx+sign*R(2.8,10),y=hy-hr-R(0,12);
      plant('bush',x,y,R(.46,1.04));
    }
  }

  // Dense stands on the upper cone. Reject new stems exactly where the
  // fissure comes up, near the skylight, and along the close-up sight line.
  rand=c.rng(8294);
  const crown=hr*.56;
  const countAtStart=summit.length;
  const target=countAtStart+Math.round(310*c.density);
  for(let n=0;n<3200&&summit.length<target;n++){
    const r=R(14,crown-2),a=tau*rand(),x=hx+r*Math.sin(a),y=hy+r*Math.cos(a);
    if(y<hy&&Math.abs(x-hx)<11)continue;
    if(Math.hypot(x-hx-26,y-hy+3)<6.5)continue;
    const size=c.scale(20)*R(.29,.57);
    if(summit.some(([u,v,b])=>(u-x)**2+(v-y)**2<(3.9+b+1.5*size)**2))continue;
    addTree('fir',x,y,size,c.surface(x,y),false);
  }
  // Plate 8. Reproducible colonies of forest mushrooms with small clear
  // spaces between the caps. Keep the patch locations when density changes.
  rand=c.rng(42261);
  // Do not bury the new colonies inside the trunks.
  const stemCells=new Map();
  for(const [x,y,r] of summit){
    const k=Math.floor(x/6)+Math.floor(y/6)*1024;
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const key=k+i+j*1024;
      if(!stemCells.has(key))stemCells.set(key,[]);
      stemCells.get(key).push([x,y,r]);
    }
  }
  for(const id of [13,19]){
    const upper=id===19;
    const [cx,cy]=c.sites[id],radius=upper?crown:17;
    const cells=new Map();
    const valid=(x,y)=>{
      const r=footprint(x,y,id);
      return r<radius&&(!upper||r>7.1&&(y>hy||Math.abs(x-hx)>10));
    }
    function mushroom(x,y,kind){
      if(!valid(x,y))return;
      if(upper&&stemCells.get(Math.floor(x/6)+1024*Math.floor(y/6))?.some(
        ([a,b,r])=>(x-a)**2+(y-b)**2<(r+.22)**2))return;
      const tx=Math.floor(x),ty=Math.floor(y);
      const size=kind==='capBolete'?R(.65,1.2):kind==='capChanterelle'?R(.40,.82):R(.42,.94);
      for(let i=tx-1;i<=tx+1;i++)for(let j=ty-1;j<=ty+1;j++){
        const nearby=cells.get(i+j*2048);
        if(nearby?.some(([u,v,s])=>(x-u)**2+(y-v)**2<(.34*(s+size))**2))return;
      }
      const cell=tx+2048*ty;
      if(!cells.has(cell))cells.set(cell,[]);
      cells.get(cell).push([x,y,size]);
      const s=c.scale(id)*size,h=upper?c.surface(x,y):c.base(x,y);
      plant(kind,x,y,s,R(.9,1.12),h);
      if(upper)plant('needles',x,y,R(.69,1.32),1,h);
      else c.shadow(x,y,.41*s);
    }
    for(let j=0;j<(upper?1470:79);j++){
      const a=rand()*tau,r=radius*Math.sqrt(rand());
      let x=cx+r*Math.cos(a),y=cy+r*Math.sin(a);
      // A few particularly rich patches are close to the inspection views.
      if(j<7){x=cx+(upper?26:0)+R(-2.4,2.4);y=cy+R(-2.8,2.8)}
      const kind=upper?'capSaffron':rand()<.56?'capChanterelle':'capBolete';
      for(let i=0;i<8;i++){
        const t=rand()*tau,d=R(.1,upper?4.6:2.7);
        mushroom(x+Math.sin(t)*d,y+Math.cos(t)*d,kind);
      }
    }
  }
  rand=c.rng(59038);
  const views=Object.values(c.views??{}).filter(p=>Array.isArray(p)&&p.length>=4&&!(p[5]>100))
    .map(([x,y,u,v])=>[[x,y],[u,v]]);
  const reserves=[[1,24],[2,23],[5,27],[6,22],[7,23],[13,21],[14,22],[15,22],[16,37],[22,30],[25,24],[26,24],[27,23],[28,15],[32,46],[33,46],[36,26]];
  const inView=(x,y,extra=0)=>views.some(line=>c.distance(x,y,line)<5+extra);
  function treeSpot(x,y){
    if(c.nearRoad(x,y,6)||margin(x,y)<8||bank(x,y,23))return false;
    if(approach(x,y))return false;
    if(x>1150&&y<600&&c.distance(x,y,c.layers.gorge[0].geometry.coordinates)<26)return false
    // Low grass between the water and the houses, as on page 14.
    if(x>393&&x<545&&y<1075&&y>1002+.22*(x-535))return false
    if(x>=510&&x<790&&y>1042&&y<1108)return false
    if(c.within(x,y,'water')||c.within(x,y,'rock')||c.within(x,y,'meadow')||
       c.within(x,y,'clearing')||c.within(x,y,'sand')||c.within(x,y,'village')||
       c.within(x,y,'reeds')||c.within(x,y,'structure'))return false;
    return !reserves.some(([i,r])=>footprint(x,y,i)<r)&&!inView(x,y,2);
  }
  // Index occupied ground in plan cells to keep planting near-linear as
  // the outer forest grows. A second seed preserves the central proposals.
  const occupied=new Map();
  function available(x,y,spacing){
    const k=Math.floor(x/20)+Math.floor(y/20)*1024;
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      if(occupied.get(k+i+j*1024)?.some(p=>(x-p.x)**2+(y-p.y)**2<((p.spacing+spacing)*.49)**2))return false;
    }
    if(!occupied.has(k))occupied.set(k,[]);
    occupied.get(k).push({x,y,spacing});
    return true;
  }
  const x0=c.X0??0,y0=c.Y0??0,outerWidth=c.W-x0,outerHeight=c.H-y0;
  const areaRatio=(outerWidth*outerHeight)/(1536*1224);
  let trees=0;
  // Prefix-stable proposals: the same trees persist as density increases.
  const count=Math.round(2410*c.density);
  for(let i=0;i<17000&&trees<count;i++) {
    const x=rand()*1536,y=rand()*1224;
    const s=R(.64,1.24);
    if(!treeSpot(x,y)||!c.clear(x,y,7))continue;
    const orchard=c.within(x,y,'orchard');
    const spacing=(orchard?10:13)*s;
    if(!available(x,y,spacing))continue;
    const evergreen=.25+.18*Math.sin(x*.012+y*.006)+.16*Math.sin(y*.021)+.26*(y>1000);
    const type=orchard?pick(orchardTypes):rand()<evergreen?'fir':pick(['oak','lime']);
    const fringe=x>357&&x<895&&y>978&&y<1130
    const size=fringe?.41+.25*(1+Math.sin(x*.11+y*.09))*.5:1
    addTree(type,x,y,s*(orchard?c.scale(28):size),c.base(x,y));
    trees++;
  }
  // Extend each forest across the old frame without a visible seam.
  // Birch-coloured and deep-green groups vary with the moisture of the land.
  rand=c.rng(31431);
  let outerTrees=0,lowerTrees=0;
  const extension=Math.round(2070*(areaRatio-1)*c.density);
  for(let i=0;i<26000&&outerTrees<extension;i++){
    const x=R(x0,c.W),y=R(y0,c.H);
    if(x>=0&&x<=1536&&y>=0&&y<=1224)continue;
    if(!treeSpot(x,y)||!c.clear(x,y,7))continue;
    const s=R(.63,1.24);
    if(!available(x,y,s*13.4))continue;
    const pine=.30+.18*Math.sin(x*.012+y*.006)+.16*Math.sin(y*.021)+.26*(y>1000);
    addTree(rand()<pine?'fir':pick(['oak','lime']),x,y,s,c.base(x,y));
    outerTrees++;
  }
  // The low wood between Katya's road and the foot of the ridge thickens
  // into a continuous belt. Respect the hidden climb through the rocks.
  rand=c.rng(13731);
  for(let i=0;i<1700&&lowerTrees<Math.round(130*c.density);i++){
    const x=R(632,1080),y=R(Math.max(y0,-170),205);
    if(!treeSpot(x,y)||!c.clear(x,y,6))continue;
    const s=R(.57,1.06);
    if(!available(x,y,s*11.5))continue;
    addTree(pick(['fir','fir','oak','lime']),x,y,s,c.base(x,y));
    lowerTrees++;
  }
  // Every cell of the whole meadow gets a flower, not just the centres of
  // individual patches. Softly changing dominant colours suggest colonies.
  rand=c.rng(87130);
  const flowerPalette=['blue','poppy','poppy','cream','sun','sun'];
  const meadow=c.layers.meadow[0].geometry.coordinates[0];
  const xs=meadow.map(p=>p[0]),ys=meadow.map(p=>p[1]);
  const xMax=Math.max(...xs),yMax=Math.max(...ys);
  const spacing=1.40;
  for(let x=Math.min(...xs);x<xMax;x+=spacing){
    for(let y=Math.min(...ys);y<yMax;y+=spacing){
      const px=x+R(0,spacing),py=y+R(0,spacing);
      if(!c.inside(px,py,meadow))continue;
      const noise=Math.sin(px*.21+py*.08)+Math.sin(py*.29-px*.11)+Math.cos(px*.38);
      const tone=['cream','sun','poppy','blue'][Math.max(0,Math.min(3,Math.floor(noise+2)))];
      plant(rand()<.24?tone:pick(flowerPalette),px,py,R(.64,1.29)*c.scale(21));
    }
  }
  // Both nest and raft sit in pockets of water, with a continuous belt of
  // emergent plants. Sample the actual marsh after each shoreline revision.
  const [nx,ny]=c.sites[15], nest=.72*c.scale(15);
  const [rx,ry]=c.sites[14];
  const marsh=c.layers.reeds[0].geometry.coordinates[0];
  const raft=c.layers.structure.find(f=>Number(f.properties.link)===14).geometry.coordinates[0];
  const xMarsh=marsh.map(p=>p[0]), yMarsh=marsh.map(p=>p[1]);
  const left=Math.min(...xMarsh),right=Math.max(...xMarsh);
  const low=Math.min(...yMarsh),high=Math.max(...yMarsh);
  function tuft(x,y,scale){
    if(!c.inside(x,y,marsh)||c.within(x,y,'structure'))return;
    const bed=c.base(x,y);
    if(bed>-.22)return;
    const tint=rand()<.18?'#ffda9c':'#fffff1';
    plant('reeds',x,y,scale,1-bed/(scale*8),bed,col(tint,R(.74,1.15)));
  }
  rand=c.rng(87514);
  const samples=Math.ceil((right-left)*(high-low)*.425);
  for(let i=0;i<samples;i++){
    const x=R(left,right),y=R(low,high);
    if(!c.inside(x,y,marsh))continue;
    const d=footprint(x,y,15),v=y-ny,u=x-nx;
    if(d<4.46*nest)continue;
    if(v>0&&v<12*nest&&Math.abs(u-.158*v)<(5.45*nest-.22*v))continue;
    if(Math.hypot(x-rx,y-ry)<17&&c.distance(x,y,raft)<1.25)continue;
    const density=Math.sin(x*.15+y*.09)+Math.cos(y*.41-x*.07)+Math.sin((x-y)*.61);
    if(d>10&&density<-1.6&&rand()<.78)continue;
    tuft(x,y,R(.63,1.12)*(d<7*nest?.81:1));
  }
  // Thicker, offset clumps in every direction around the angled raft.
  // Offset from the log ends as well as the long sides. No sightline is
  // cleared through the reeds, even on the side facing the inspection view.
  rand=c.rng(49571);
  for(let i=0;i<72;i++){
    const a=tau*(i+rand())/72,dx=Math.cos(a),dy=Math.sin(a);
    let inside=0,outside=22;
    for(let j=0;j<8;j++){
      const r=.5*(inside+outside);
      if(c.inside(rx+r*dx,ry+r*dy,raft))inside=r;else outside=r;
    }
    for(let j=0;j<4;j++){
      const r=outside+R(2+j*1.45,4.6+j*1.95);
      const skew=R(-1.22,1.22);
      const x=rx+r*dx-skew*dy,y=ry+r*dy+skew*dx;
      if(c.distance(x,y,raft)>1.25)tuft(x,y,R(.75,1.19));
    }
  }
  // Ground layer. Keep berries concentrated under the apple and pear trees.
  rand=c.rng(91576);
  for(let i=0;i<8900*c.density*areaRatio;i++){
    const x=R(x0,c.W),y=R(y0,c.H);
    if(margin(x,y)<1||bank(x,y,8)||c.within(x,y,'water')||c.within(x,y,'rock')||
       c.within(x,y,'sand')||c.within(x,y,'structure')||c.nearRoad(x,y,-1))continue;
    const bush=rand()<(c.within(x,y,'orchard')?.4:.145)&&Math.hypot(x-1284,y-557)>10;
    if(bush&&!c.within(x,y,'clearing')&&!c.within(x,y,'meadow')&&!c.within(x,y,'village')&&
      !approach(x,y)&&
      !inView(x,y)&&c.clear(x,y,5)&&!reserves.some(([id,r])=>footprint(x,y,id)<r*.64)){
      const s=R(.43,1.25);
      plant(c.within(x,y,'orchard')?'berry':'bush',x,y,s);
      c.shadow(x,y,4*s);
    } else {
      for(let j=0;j<3;j++)plant('grass',x+R(-2,2),y+R(-2,2),R(.42,1.18));
    }
  }
  // A band of mixed woodland now separates the small cutting from the
  // surrounding traffic. Reserve space around the mole's front door only.
  const savedRand=rand
  rand=c.rng(7314)
  const [mx,my]=c.sites[27]
  for(const [dx,dy] of [[-9,4],[3,9],[11,1],[-10,-9],[13,-10],[-5,13]]){
    const x=mx+dx,y=my+dy
    if(c.clear(x,y,3)&&!c.nearRoad(x,y,3)&&margin(x,y)>2&&!inView(x,y))
      addTree(pick(['oak','lime']),x,y,R(.55,.88),c.base(x,y))
  }
  let grove=0
  const clearing=c.layers.clearing[0].geometry.coordinates[0]
  for(let i=0;i<1700&&grove<168*c.density;i++){
    const x=R(342,828),y=R(154,396)
    if(!treeSpot(x,y)||!c.clear(x,y,10)||c.distance(x,y,clearing)<7)continue
    if(Math.abs(x-467-(y-240)*.795)<19&&y>252)continue
    if(Math.abs(x-hx)<14&&y>208)continue
    addTree(pick(['oak','lime','lime','fir']),x,y,R(.61,.91),c.base(x,y))
    grove++
  }
  // Irregular pockets of grass and loose branches under the young shoots.
  for(let i=0;i<900*c.density;i++){
    const x=R(425,649),y=R(217,327)
    if(!c.inside(x,y,clearing)||footprint(x,y,25)<13||footprint(x,y,26)<7)continue
    if(i%13===0)plant('fallen',x,y,R(.52,1.1))
    for(let j=0;j<3;j++)plant('grass',x+R(-1,1),y+R(-1,1),R(.5,1.12))
  }
  // Plate 15. A low, fruit-bearing aisle on either side of the orchard
  // inspection point; the lane through its middle is left open to walk.
  rand=c.rng(582)
  for(const [type,x,y,s] of [['apple',1277.7,561,.59],['pear',1290.6,563,.61],
    ['plum',1277.1,570,.74],['cherry',1292.2,573,.72]]){
    if(!c.clear(x,y,2))continue
    const scale=s*c.scale(28)
    plant(type,x,y,scale,.97)
    c.block(x,y,1.3*scale)
    c.treeShadow(x,y,10*scale,25*scale)
  }
  for(const [x,y,s] of [[1280.1,560,.70],[1288.5,561,.71],[1279.9,566,1.03],[1289,569,1.14]]){
    plant('berry',x,y,s*c.scale(28))
  }
  rand=savedRand
  // Reuse a fixed instance buffer per species/LOD. Camera updates only upload
  // visible matrices. Extra frustum margin covers the angular update threshold.
  const material = new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  const woodMaterial=woodlandMaterial(c.rng(2816));
  const draws=[],perches=[];
  const compact=typeof matchMedia==='function'&&matchMedia('(pointer:coarse)').matches;
  const floor=groundcover(c,compact);
  const capMaterial=boleteMaterial(),milkSkin=saffronSkin();
  const petals=flowerMaterial();
  const compileCap=capMaterial.onBeforeCompile;
  capMaterial.onBeforeCompile=shader=>{
    compileCap(shader);
    // Its procedural grain is measured in metres, while the template
    // retains this atlas's cap breadth and stem height.
    shader.vertexShader=shader.vertexShader.replace('localP=position;', 'localP=position/vec3(3.69,5.34,3.69);');
  };
  for(const [type,plants] of batches){
    const tree=canopies.includes(type);
    const ranges=tree?[orchardTypes.includes(type)?47:compact?49:73,compact?167:246,Infinity]:
      type==='berry'||type==='bush'?[33,157]:
      type==='sapling'||type==='coppice'?[86,330]:type==='snag'?[86,530]:type==='fallen'?[65,120]:
      type==='grass'?[35,93]:type==='reeds'?[38,114,910]:
      type==='needles'?[10,21]:type==='capSaffron'?[compact?6:8,72]:type==='capBolete'?[compact?8:11,72]:type.startsWith('cap')?[14,72]:
      type==='stump'?[55,510]:['sun','poppy','blue','cream'].includes(type)?[compact?11:14,compact?52:72,720]:[72,225];
    const lod=ranges.map((_,tier)=>{
      const geometry=specimen(type,tier,c.rng(type.charCodeAt(0)*764+type.length*73),compact);
      const skin=type==='capSaffron'&&!tier?milkSkin:geometry.attributes.venation?petals:
        geometry.attributes.growth?woodMaterial:type==='capBolete'&&!tier?capMaterial:material;
      const mesh=new THREE.InstancedMesh(geometry,skin,plants.length);
      mesh.frustumCulled=false;
      mesh.count=0;
      mesh.name=type+' '+tier;
      if(geometry.attributes.growth&&woodMaterial.userData.depth)mesh.customDepthMaterial=woodMaterial.userData.depth;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.setColorAt(0,new THREE.Color());
      mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      c.group.add(mesh);
      return mesh;
    });
    if(tree&&type!=='fir'&&type!=='pine'){
      const elbow=lod[0].geometry.userData.perch
      for(const plant of plants){
        const perch=elbow.clone().applyMatrix4(plant.m)
        perch.trunk=V(0,0,0).setFromMatrixPosition(plant.m)
        perches.push(perch)
      }
    }
    // A single crown or stretch of reeds contains thousands of plants.
    // Cull whole patches first, keeping one draw per species and LOD.
    const patches=new Map();
    for(const item of plants){
      const {x,z}=item.sphere.center;
      const key=Math.floor(x/72)+Math.floor(z/72)*1024;
      if(!patches.has(key))patches.set(key,{sphere:new THREE.Sphere(),items:[]});
      const patch=patches.get(key);
      patch.sphere.union(item.sphere);
      patch.items.push(item);
    }
    draws.push({lod,ranges,patches:Array.from(patches.values())});
  }
  const birds=buildBirds(c,perches,batches.get('reeds'))
  const frustum=new THREE.Frustum(), mat=new THREE.Matrix4();
  const pos=V(1e5,0,0), quat=new THREE.Quaternion();
  let prevFov,prevAspect,prevFar;
  function outside(sphere,dist){
    const radius=sphere.radius+dist*.11;
    for(const plane of frustum.planes)if(plane.distanceToPoint(sphere.center)<-radius)return true;
    return false;
  }
  function update(camera,t=0) {
    birds.update(camera,t)
    floor(camera,t);
    if(woodMaterial.userData.time)woodMaterial.userData.time.value=t;
    const far=c.group.parent?.fog?.far??4000;
    if(pos.distanceToSquared(camera.position)<9&&quat.angleTo(camera.quaternion)<.075&&
      prevFov===camera.fov&&prevAspect===camera.aspect&&prevFar===far)return;
    pos.copy(camera.position);quat.copy(camera.quaternion);
    prevFov=camera.fov;prevAspect=camera.aspect;prevFar=far;
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(mat.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for (const {lod,ranges,patches} of draws) {
      for(const mesh of lod)mesh.count=0;
      const maxDist=Math.min(far,ranges[ranges.length-1]);
      for(const {sphere:bounds,items} of patches){
        const d=pos.distanceTo(bounds.center);
        if(d>maxDist+bounds.radius||outside(bounds,d+bounds.radius))continue;
        for(const {sphere,m,color} of items){
          const dist=pos.distanceTo(sphere.center);
          if(dist>maxDist+sphere.radius||outside(sphere,dist))continue;
          const mesh=lod[dist<ranges[0]?0:dist<ranges[1]||lod.length===2?1:2];
          mesh.setMatrixAt(mesh.count,m);
          mesh.setColorAt(mesh.count++,color);
        }
      }
      for(const mesh of lod){
        mesh.visible=mesh.count>0;
        if(!mesh.visible)continue;
        for(const attribute of [mesh.instanceMatrix,mesh.instanceColor]){
          attribute.clearUpdateRanges();
          attribute.addUpdateRange(0,mesh.count*attribute.itemSize);
          attribute.needsUpdate=true;
        }
      }
    }
  }
  const colony=batches.get('capSaffron')
  const land=c.group.parent?.getObjectByName('land')
  land?.traverse(o=>o.material?.userData?.pineContacts?.(colony))
  // Frame a large cap beside the inspection point. Re-evaluate
  // after changing density, relief or size, since stems reject nearby caps.
  const milkTarget=new THREE.Vector3()
  let score=Infinity
  for(const {m} of colony){
    const x=m.elements[12],h=m.elements[13],z=m.elements[14]
    const distance=(x-hx-25.72)**2+(z+hy)**2
    const rank=distance-.31*m.elements[5]
    if(rank<score){
      score=rank
      milkTarget.set(x,h+.34*m.elements[5],z)
    }
  }
  const reach=Math.max(.79,c.scale(19))
  const eye=milkTarget.clone().add(V(1.04,.72,.82).multiplyScalar(reach))
  const milkDistance=eye.distanceTo(milkTarget)
  const milkView=[eye.x,-eye.z,milkTarget.x,-milkTarget.z,Math.asin((milkTarget.y-eye.y)/milkDistance),eye.y]
  const botany=Object.fromEntries(Array.from(batches,([name,items])=>[name,items.length]));
  return {update,milkView,milkDistance,paths:meadowPaths(batches),botany,trunks,birdView:birds.birdView,forestNestView:birds.forestNestView,reedNestView:birds.reedNestView,birdNests:birds.nests,birdRoutes:birds.routes,summitPines:summit.length,outerTrees,lowerTrees};
}
