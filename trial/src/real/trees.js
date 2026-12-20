// Hazel coppice, mixed broadleaf woodland and regeneration. Metres, Y up.
// The fine veins, twig sprays and bark are drawn once per glade, locally.
// Nothing turns towards the viewer; even the foliage at the horizon is fixed
// to a branch in 3D. Near the entrance each leaf has its own folded lamina.
import * as T from 'three';

const V = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
const TAU = Math.PI*2;
const radial = (a,r,y) => V(r*Math.cos(a),y,r*Math.sin(a));
function rng(n){
  return (a=0,b=1) => {
    n = (Math.imul(1664525,n)+1013904223) >>> 0;
    return a + (b-a)*n/4294967296;
  };
}
function canvas(size){
  const el=document.createElement('canvas');
  el.width=el.height=size;
  return el.getContext('2d');
}
function texture(ctx){
  const map=new T.CanvasTexture(ctx.canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.anisotropy=4;
  return map;
}

// Continuous value noise on a torus; long broken vertical furrows, growth
// ridges and patches of lichen share one height field with the normal map.
function bark(){
  const size=512,c=canvas(size),d=c.createImageData(size,size),rand=rng(583);
  const grid=Float32Array.from({length:size*size},()=>rand(-1,1));
  function noise(u,v,w,h){
    const i=Math.floor(u*w),j=Math.floor(v*h);
    let a=u*w-i,b=v*h-j;
    a=a*a*(3-2*a); b=b*b*(3-2*b);
    const x=i&(w-1),y=(j&(h-1))*size,x1=(i+1)&(w-1),y1=((j+1)&(h-1))*size;
    return (grid[x+y]*(1-a)+grid[x1+y]*a)*(1-b)+(grid[x+y1]*(1-a)+grid[x1+y1]*a)*b;
  }
  const h=new Float32Array(size*size);
  for(let j=0,k=0;j<size;j++) for(let i=0;i<size;i++,k++){
    const v=j/size,u=i/size,s=u+.015*noise(u,v,8,4)+.005*noise(u,v,32,16)+.002*noise(u,v,128,64);
    const fissure=Math.pow(Math.abs(noise(s,v,32,4)),.4);
    const f=noise(s,v,64,8)*.6+noise(s,v,128,32)*.38+noise(s,v,256,128)*.22+grid[k]*.12;
    const plate=noise(s,v,8,4), lichen=Math.max(0,noise(u,v,16,16)+.48*noise(u,v,64,64)+grid[k]*.17-.57);
    h[k]=f+fissure*1.6+plate*.5;
    const grey=52+h[k]*60+grid[k]*13,idx=k*4;
    d.data[idx]=grey+18+lichen*60;
    d.data[idx+1]=grey+7+lichen*93;
    d.data[idx+2]=grey-6+lichen*64;
    d.data[idx+3]=255;
  }
  c.putImageData(d,0,0);
  const bump=canvas(size),normal=V();
  for(let j=0,k=0;j<size;j++) for(let i=0;i<size;i++,k++){
    const dx = h[((i+1)%size)+j*size]-h[((i+size-1)%size)+j*size];
    const dy = h[i+((j+1)%size)*size]-h[i+((j+size-1)%size)*size];
    normal.set(-dx,dy,1.1).normalize();
    d.data[4*k]=127+normal.x*127;
    d.data[4*k+1]=127+normal.y*127;
    d.data[4*k+2]=127+normal.z*127;
  }
  bump.putImageData(d,0,0);
  const normalMap=texture(bump);
  normalMap.colorSpace=T.NoColorSpace;
  return new T.MeshStandardMaterial({map:texture(c),normalMap,vertexColors:true,roughness:.94,side:T.DoubleSide});
}

// Paper-coloured, peeling birch bark with horizontal lenticels and old
// branch scars. Keep the fissure map as very fine relief under the flakes.
function silverBirch(base){
  const ctx=canvas(512),rand=rng(55165);
  ctx.fillStyle='#d9d6c9';ctx.fillRect(0,0,512,512);
  ctx.globalAlpha=.17;ctx.drawImage(base.map.image,0,0);
  ctx.globalAlpha=1;
  for(let k=0;k<2600;k++){
    const x=rand(-24,512),y=rand(0,512),length=rand(2,45);
    ctx.strokeStyle=k%2?'rgba(37,30,32,.115)':'rgba(254,254,230,.37)';
    ctx.lineWidth=rand(.3,1.48);
    ctx.beginPath();ctx.moveTo(x,y);
    ctx.quadraticCurveTo(x+length*.56,y+rand(-1.8,1.65),x+length,y+rand(-1.7,1.7));ctx.stroke();
  }
  for(let i=0;i<112;i++){
    const x=rand(0,512),y=rand(0,512),w=rand(4,36);
    for(let j=0;j<(i<7?53:5);j++){
      const start=rand(-.64,.68)*w,dy=i<7?rand(-9,11):rand(-1.5,1.6);
      const dx=rand(.03,.54)*w;
      ctx.strokeStyle=j%5?'rgba(35,26,21,.67)':'rgba(112,86,65,.67)';
      ctx.lineWidth=rand(.5,i<7?3.21:1.55);
      ctx.beginPath();ctx.moveTo(x+start,y+dy);
      ctx.lineTo(x+start+dx,y+dy+rand(-1,1));ctx.stroke();
    }
  }
  const m=base.clone();
  m.map=texture(ctx);m.normalScale.set(.31,.31);
  return m;
}

// Doubly toothed margins, arching lateral veins and alternating branches.
function leaf(ctx,rand,rich,variant=0){
  ctx.beginPath();
  ctx.moveTo(0,0);
  function outline(t){
    const base=Math.sin(Math.PI*Math.pow(t,variant===1?1.5:.66))**.62;
    if(variant===1)return base*(.31+.044*Math.cos(t*31));       // lobed oak leaves
    if(variant===2)return base*.256;                           // hornbeam
    if(variant===3)return base*(.46-.28*t);                    // birch
    return base*(.46-.13*t);
  }
  for (const sign of [-1,1]){
    for(let i=0;i<=84;i++){
      const t=sign===-1?i/84:1-i/84;
      const x=outline(t)*(i%2?rand(.93,.99):1)*(i%4?.97:1.02);
      ctx.lineTo(sign*x+.022*Math.sin(t*5),-t*.95+x*.30*(1-t));
    }
  }
  ctx.closePath();
  const wash=ctx.createLinearGradient(-.38,0,.38,-.05);
  wash.addColorStop(0,'#a0be44');
  wash.addColorStop(.49,'#60852c');
  wash.addColorStop(.51,'#85ac38');
  wash.addColorStop(1,'#a9c44a');
  ctx.fillStyle=wash;
  ctx.fill();
  if(!rich){
    ctx.fillStyle=rand()<.55?'rgba(255,241,157,'+rand(.05,.24)+')':'rgba(5,50,14,'+rand(.1,.36)+')';
    ctx.fill();
    ctx.strokeStyle='rgba(192,203,116,.32)';
    ctx.lineWidth=.009;
    for(const sign of [-1,1]) for(let i=1;i<=6;i++){
      const t=i/8;
      ctx.beginPath();ctx.moveTo(0,-.95*t+.071);
      ctx.lineTo(sign*outline(t),-.92*t);ctx.stroke();
    }
  }
  if(rich){
    ctx.save();
    ctx.clip();
    for(let i=0;i<11500;i++){
      ctx.fillStyle=i&1?'rgba(255,248,123,.22)':'rgba(22,58,4,.20)';
      ctx.fillRect(rand(-.4,.4),rand(-1,0),rand(.001,.011),rand(.001,.008));
    }
    ctx.strokeStyle='rgba(210,231,112,.73)';
    ctx.lineWidth=.005;
    for(const sign of [-1,1]) for(let i=0;i<9;i++){
      const t=.045+i*.09,t1=t+.135,tip=sign*outline(t1);
      ctx.beginPath();
      ctx.moveTo(.022*Math.sin(t*5),-t*.95);
      ctx.quadraticCurveTo(tip*.6,.038-t*.96,tip,-t1*.95);
      ctx.stroke();
      ctx.save();
      ctx.lineWidth=.002;
      for(let j=1;j<=7;j++){
        ctx.beginPath();
        const q=j/8,p=tip*q,y=-t*.95-.13*q*q;
        ctx.moveTo(p,y);
        ctx.lineTo(p+sign*.037,y-.086);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }
  ctx.beginPath();ctx.moveTo(0,.11);
  ctx.bezierCurveTo(.008,-.17,.037,-.55,-.021,-.895);
  ctx.strokeStyle='#bac86e';ctx.lineWidth=.013;ctx.stroke();
}

function leafAtlas(spray){
  const ctx=canvas(1024),rand=rng(9301);
  for(let k=0;k<4;k++){
    ctx.save();
    ctx.translate(256+512*(k%2),512*(k>>1)+507);
    ctx.beginPath();ctx.rect(-254,-505,508,508);ctx.clip();
    if(spray){
      // The enclosing volume is made from many differently tilted sprays.
      const twig=(x,y,a,l,n)=>{
        ctx.save();ctx.translate(x,y);ctx.rotate(a);
        ctx.strokeStyle='#614729';
        ctx.lineWidth=n>6?3.7:2.1;ctx.beginPath();ctx.lineTo(0,0);ctx.lineTo(0,-l);ctx.stroke();
        for(let i=1;i<=n;i++){
          const side=i%2?1:-1,s=rand(43,71),f=i/n;
          if(n>6 && f>.08 && f<.86)twig(0,-l*f,side*rand(.86,1.35),209*(1-.59*f),f>.65?3:5);
          if(n<=6 || f>.55){
            ctx.save();
            ctx.translate(0,-l*f);ctx.rotate(side*rand(.12,1.64));
            ctx.scale(s*rand(.85,1.05),s);
            leaf(ctx,rand,false,k);ctx.restore();
          }
        }
        ctx.restore();
      };
      twig(0,0,.065*(k-1.5),421,11);
    }else{
      ctx.translate(0,-55);ctx.scale(463+rand(-40,40),464);
      leaf(ctx,rand,true);
    }
    ctx.restore();
  }
  return texture(ctx);
}

function foliage(clock,spray){
  const material=new T.MeshStandardMaterial({side:T.DoubleSide,alphaTest:spray?.31:.44,map:leafAtlas(spray),roughness:.77,vertexColors:true});
  material.onBeforeCompile=shader=>{
    shader.uniforms.woodTime=clock;
    shader.vertexShader='uniform float woodTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec4 branch = vec4(position,1.);
      #ifdef USE_INSTANCING
        branch=instanceMatrix*branch;
      #endif
      float phase=dot(branch.xyz,vec3(1.1,1.7,.67))+woodTime*1.85;
      float motion=sin(phase)*.6 + sin(1.8*phase+.7*woodTime)*.29+sin(phase*3.4)*.11;
      float freeTip = smoothstep(.0,.75,fract(uv.y*2.));
      transformed+=vec3(.012,.009,-.005)*motion*freeTip*clamp(branch.y*.25,.3,2.);
    `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',`
      #include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
        float through = max(0.,-dot(directionalLights[0].direction,normal));
        reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(.15,.13,.075) * directionalLights[0].color * through;
      #endif
    `);
  };
  return material;
}

class Batch {
  p=[]; c=[]; uv=[]; index=[];
  vertex(point,col,u,v){
    this.p.push(point.x,point.y,point.z);
    this.c.push(col.r,col.g,col.b);
    this.uv.push(u,v);
  }
  strip(width){
    const start=this.p.length/3-2*width;
    for(let j=start;j<start+width-1;j++)this.index.push(j,j+1,j+width,j+1,j+width+1,j+width);
  }
  geometry(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));
    g.setIndex(this.index);g.computeVertexNormals();
    return g;
  }
}

// A narrow spatial grid of tapered capsules follows the very same skeleton
// as the bark, including bent leaders, solid forks and arching hazel canes.
// Flexible twigs and the leaves never block a visitor. Culling has no effect.
function woodCollisions(){
  const cells=new Map(),cell=n=>Math.floor(n*.5);
  function insert(axes,transform,w=1,h=1){
    for(const [a,b,ra,rb] of axes){
      const p=transform?a.clone().applyMatrix4(transform):a;
      const q=transform?b.clone().applyMatrix4(transform):b;
      const d=q.clone().sub(p),len=d.length();
      if(len<.0001)continue;
      const scale=(w+Math.max(0,h-w)*(1-Math.abs(d.y)/len))*1.1;
      if(Math.max(ra,rb)*scale<.028)continue;
      const r=.067+scale*ra,dr=scale*(rb-ra),pad=Math.max(r,r+dr);
      const axis={p,d,r,dr,inv:1/(len*len)};
      for(let i=cell(Math.min(p.x,q.x)-pad);i<=cell(Math.max(p.x,q.x)+pad);i++){
        for(let j=cell(Math.min(p.z,q.z)-pad);j<=cell(Math.max(p.z,q.z)+pad);j++){
          const key=i+j*128;
          if(!cells.has(key))cells.set(key,[]);
          cells.get(key).push(axis);
        }
      }
    }
  }
  function blocked(x,y,z){
    const list=cells.get(cell(x)+128*cell(z));
    if(!list)return false;
    for(const {p,d,r,dr,inv} of list){
      const dx=x-p.x,dy=y-p.y,dz=z-p.z;
      const t=Math.min(1,Math.max(0,(d.x*dx+d.y*dy+d.z*dz)*inv));
      if((dx-d.x*t)**2+(dy-d.y*t)**2+(dz-d.z*t)**2<(r+t*dr)**2)return true;
    }
    return false;
  }
  return {insert,blocked};
}

// Parallel transport a tapered, irregular ring along the centre line.
function bough(batch,points,radii,count,color){
  const centre=points[0];
  if(radii[0]>.016){
    batch.axes??=[];
    for(let i=1;i<points.length;i++)batch.axes.push([points[i-1],points[i],radii[i-1],radii[i]]);
  }
  let u=0,right=V(1,0,.3),v=0;
  const freq=Math.min(4,1/Math.max(.16,radii[0]*1.6));
  for(let i=0;i<points.length;i++){
    const p=points[i],prev=points[Math.max(0,i-1)],axis=points[Math.min(i+1,points.length-1)].clone().sub(prev).normalize();
    right.addScaledVector(axis,-right.dot(axis)).normalize();
    const side=V().crossVectors(axis,right);
    v+=prev.distanceTo(p)*freq*.88;
    for(let j=0;j<=count;j++){
      const a=TAU*j/count,r=radii[i]*(1+.08*Math.cos(4*a+centre.z)+.033*Math.sin(3*a+centre.x+i));
      u= Math.max(1,Math.round(radii[0]*TAU*freq)) * j/count;
      const vertex=p.clone().addScaledVector(right,Math.cos(a)*r).addScaledVector(side,Math.sin(a)*r);
      const tint=color.clone().multiplyScalar(.93+.13*Math.sin(a*3+centre.z));
      if(centre.y<.01&&vertex.y<.95)tint.lerp(new T.Color(0x859345),Math.min(1,.55*(.95-vertex.y)));
      batch.vertex(vertex,tint,u,v);
    }
    if(i)batch.strip(count+1);
  }
}

// Both edges and central rib bend in world space. One repeat of a four-tile atlas.
function blade(batch,origin,tip,width,tilt,color,rand,coarse=false){
  const axis=tip.clone().sub(origin),dir=axis.clone().normalize();
  const span=V().crossVectors(dir,V(0,1,0)).normalize().applyAxisAngle(dir,tilt);
  const up=V().crossVectors(span,dir);
  const tx=rand()>.5?.5:0,ty=rand()>.5?.5:0;
  const n=coarse?1:2;
  for(let i=0;i<=n;i++){
    const t=i/n,mid=origin.clone().addScaledVector(axis,t);
    if(i===1 && !coarse)mid.y+=width*.14;
    for(let j=0;j<=n;j++){
      const x=j/n-.5;
      const p=mid.clone().addScaledVector(span,x*width).addScaledVector(up,Math.abs(x)*width*.28);
      batch.vertex(p,color,tx+.5*j/n,ty+.499*t);
    }
    if(i)batch.strip(n+1);
  }
}

// Reusable, forked crowns. Each stem follows a wandering apical leader;
// the lower laterals are wider, with occasional broken limbs under the crown.
function treeTemplate(variant,far,sapling){
  const rand=rng(771+215*variant+Number(far)*9+Number(sapling)*41);
  const lightWood=variant%3===1;
  const H=sapling?4.55:lightWood?18.4:15.2;
  const R=sapling?.075:lightWood?.214:.352;
  const W=sapling?1.35:lightWood?3.18:3.95;
  const wood=new Batch(),green=new Batch();
  const barkColor=new T.Color(lightWood?0xf9f8ec:0xd7cec0).multiplyScalar(lightWood?.81:.76);
  const leafColor=new T.Color([0xc4dfd3,0xecf3b8,0xccecac,0xeaf5dc][variant%4]);
  const leader=[],radii=[],segments=far?7:10;
  const drift=radial(rand(0,TAU),rand(.04,.28)*W,0);
  for(let i=0;i<=segments;i++){
    const t=i/segments;
    const p=drift.clone().multiplyScalar(t).add(radial(rand(0,TAU),t*W*rand(.04,.18),i?t*H:-R*1.18));
    leader.push(p);
    radii.push(R*(i?Math.max(.04,1-t**1.48):1.34));
  }
  bough(wood,leader,radii,far?6:10,barkColor);
  if(!far && !sapling){
    // Roots disappear unevenly back into the bank.
    const n=3+(variant%4);
    for(let i=0;i<n;i++){
      const a=TAU*i/n+rand(-.42,.4),r=rand(.28,.77)*R;
      bough(wood,[V(0,r*1.87,0),radial(a,R*.88,.03),radial(a+.1,rand(1.4,2.3)*R,-.09),radial(a-.15,rand(2.6,4)*R,-.38)],
        [r*.66,r,r*.59,0],6,barkColor);
    }
  }

  function shoot(p,a,t){
    const len=W*rand(.3,.54)*(far?1.25:1);
    const tint=leafColor.clone().multiplyScalar((.5+t*.58)*rand(.74,1.32));
    for(let q=0;q<(far?4:6);q++){
      const direction=a+q*2.4;
      const off=radial(direction,rand(.45,.98)*len,len*rand(-.61,.97));
      blade(green,p,p.clone().add(off),len*rand(.74,1.1),rand(-1.3,1.3),tint.clone().multiplyScalar(rand(.76,1.15)),rand,true);
    }
  }
  const n=far?8:sapling?9:12;
  for(let i=0;i<n;i++){
    const t=(sapling?.19:.27)+i/n*(sapling?.79:.7);
    const u=t*segments,j=Math.floor(u),base=leader[j].clone().lerp(leader[j+1],u-j);
    const a=i*2.4+rand(-.47,.47),dead=!sapling && i<2 && rand()<.54;
    const w=W*rand(.66,1.11)*(1.11-t*t*.8)*(dead?.5:1);
    const rise=H*(dead?rand(-.06,.06):rand(.1,.199));
    const b=base.clone().add(radial(a,w*.4,rise*rand(.23,.45)));
    const c=b.clone().add(radial(a+rand(-.55,.55),w*.35,rise*.22));
    const tip=c.clone().add(radial(a+rand(-.54,.77),w*.24,rise*.49));
    const r=R*rand(.23,.49)*(1-.7*t);
    if(far)bough(wood,[base,b,c,tip],[r,r*.73,r*.49,.009],4,barkColor);
    else bough(wood,new T.CatmullRomCurve3([base,b,c,tip]).getPoints(6),
      [r,r*.85,r*.73,r*.60,r*.49,r*.26,sapling?.001:.004],4,barkColor);
    if(dead)continue;
    for(let k=0;k<(far?2:3);k++){
      const start=k===2?b:c;
      const angle=a+(k%2?1:-1)*rand(.59,1.52);
      const fork=start.clone().add(radial(angle,w*rand(.22,.41),H*rand(-.04,.084)));
      const end=fork.clone().add(radial(angle+rand(-.4,.4),w*.124,H*.026));
      if(!far)bough(wood,[start,fork,end],[r*.48,r*.22,.002],3,barkColor);
      else bough(wood,[start,end],[r*.46,.015],3,barkColor);
      shoot(end,angle,t);
    }
    shoot(tip,a,t);
  }
  shoot(leader.at(-1),0,1);
  return {wood:wood.geometry(),green:green.geometry(),H,R,lightWood,axes:wood.axes};
}

function woodland(parent,site,trunks,material,fronds,hits){
  const rand=rng(12941);
  const treeSets=new Map(),silver=silverBirch(material);
  const occupied=[];
  function plant(x,z,far,sapling){
    const spacing=sapling?1.87:far?4.51:3.16;
    if(!site.clear(x,z,sapling?.19:.66) || Math.hypot(x,z-1)<(sapling?4.5:6))return;
    if(occupied.some(([xx,zz])=>(xx-x)**2+(zz-z)**2<spacing**2))return;
    // Leave a break in the upper canopy on the sunward side.
    if(!sapling && x< -2 && x> -13 && Math.abs(z+.75*x-1)<3.4)return;
    const y=site.ground(x,z);
    if(!Number.isFinite(y) || site.roof(x,z)>y)return;
    const variant=Math.floor(rand(0,far?3:sapling?3:6));
    const key=variant+(far?10:sapling?20:0);
    if(!treeSets.has(key)){
      treeSets.set(key,{...treeTemplate(variant,far,sapling),far,sapling,instances:[]});
    }
    const tree=treeSets.get(key);
    const w=rand(.68,1.21)*(far?1.17:1),h=rand(.77,1.33);
    const mat=new T.Matrix4().makeRotationY(rand(0,TAU)).scale(V(w,h,w)).setPosition(x,y,z);
    const col=new T.Color().setHSL(rand(.15,.31),rand(.02,.27),rand(.81,.97));
    const bounds=new T.Box3();
    for(const geometry of [tree.wood,tree.green]){
      if(!geometry.boundingBox)geometry.computeBoundingBox();
      bounds.union(geometry.boundingBox);
    }
    bounds.applyMatrix4(mat).expandByScalar(.34);
    tree.instances.push({mat,col,bounds});
    occupied.push([x,z]);
    if(!far){
      trunks.push([x,z,tree.R*w,tree.H*h]);
      hits.insert(tree.axes,mat,w,h);
    }
  }
  for(let i=0;i<1010;i++)plant(rand(-21,21),rand(-20,24),false,false);
  for(let i=0;i<425;i++)plant(rand(-15,16),rand(-14,20),false,true);
  for(let i=0;i<2750;i++)plant(rand(-41,41),rand(-40,45),true,false);
  for(const tree of treeSets.values()){
    tree.meshes=[];
    for(const isLeaves of [true,false]){
      const m=new T.InstancedMesh(isLeaves?tree.green:tree.wood,isLeaves?fronds:tree.lightWood?silver:material,tree.instances.length);
      m.name=(tree.sapling?'Подрост':tree.far?'Опушка':'Лес')+(isLeaves?' • листва':' • стволы');
      tree.meshes.push(m);
      m.frustumCulled=false;
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      m.castShadow=!tree.far;
      m.receiveShadow=!tree.far;
      parent.add(m);
    }
  }
  // Cull the individual trees, not the bounding sphere of the whole grove.
  // At 46 m the exponential haze has already reached 99% opacity.
  const frustum=new T.Frustum(),pv=new T.Matrix4(),eye=V(),q=new T.Quaternion();
  let aspect=0,fov=0;
  return camera=>{
    const bake=!camera||camera.isOrthographicCamera;
    if(!bake){
      if(aspect===camera.aspect&&fov===camera.fov&&eye.distanceToSquared(camera.position)<.0025&&q.angleTo(camera.quaternion)<.003)return;
      eye.copy(camera.position);q.copy(camera.quaternion);
      aspect=camera.aspect;fov=camera.fov;
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    }else aspect=0;
    for(const {instances,meshes,far} of treeSets.values()){
      let count=0;
      for(const {mat,col,bounds} of instances){
        if(bake?far:!frustum.intersectsBox(bounds)||bounds.distanceToPoint(eye)>46)continue;
        for(const mesh of meshes){
          mesh.setMatrixAt(count,mat);
          mesh.setColorAt(count,col);
        }
        count++;
      }
      for(const mesh of meshes){
        mesh.count=count;
        mesh.visible=count>0;
        if(!count)continue;
        mesh.instanceMatrix.needsUpdate=true;
        mesh.instanceColor.needsUpdate=true;
      }
    }
  };
}

// Fine streaks and rough fibre on the pericarp.
function pericarp(){
  const ctx=canvas(256),rand=rng(9173);
  ctx.fillStyle='#f4f2e8';ctx.fillRect(0,0,256,256);
  for(let i=0;i<2000;i++){
    const x=rand(0,256),y=rand(-80,256);
    ctx.beginPath();ctx.moveTo(x,y);
    ctx.quadraticCurveTo(x+rand(-2.4,2.4),y+32,x+rand(-2.2,2.2),y+rand(31,118));
    ctx.strokeStyle=i%2?'rgba(106,72,29,.175)':'rgba(255,251,211,.29)';
    ctx.lineWidth=rand(.21,1.4);ctx.stroke();
  }
  const map=texture(ctx);
  return new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.00017,roughness:.61,vertexColors:true,side:T.DoubleSide});
}

// Corylus avellana. The nuts are not painted on the leaves: each small
// cluster hangs from a peduncle and has scalloped, flared green bracts.
function nuts(batch,wood,at,rand){
  const stalk=at.clone().add(radial(rand(0,TAU),.015,-.042));
  bough(wood,[at,stalk],[.0028,.0022],5,new T.Color(0x9bb255));
  const n=rand()>.48?3:2;
  const phase=rand(0,TAU);
  for(let k=0;k<n;k++){
    const a=phase+k*TAU/n;
    const axis=radial(a,.74,-.87+Math.sin(phase+4*k)*.25).normalize();
    const span=radial(a+Math.PI*.5,1,0),side=V().crossVectors(axis,span);
    const seed=stalk.clone().addScaledVector(axis,.009);
    const l=rand(.032,.042),r=l*.392;
    const shell=new T.Color(rand()<.48?0xdb742e:0xe3954a);
    const husk=new T.Color(rand()<.53?0xb3ad38:0xd2bd58);
    function lathe(height,radius,color,fray){
      for(let j=0;j<=18;j++){
        const theta=j*TAU/18;
        const ripple=Math.sin(theta*5+a)+.5*Math.cos(7*theta+a);
        const ht=height*l + fray*(.39*ripple+(j%2?.78:-.14));
        const width=r*radius + .22*fray*ripple;
        const b=seed.clone().addScaledVector(axis,ht);
        b.addScaledVector(span,Math.cos(theta)*width);
        b.addScaledVector(side,Math.sin(theta)*width);
        batch.vertex(b,color.clone().multiplyScalar(j%2?.79:1.18),j/18,height*.72+.22);
      }
    }
    lathe(-.3,.02,husk,0);
    lathe(.03,.84,husk,0);batch.strip(19);
    lathe(.29,1.07,husk,.0021);batch.strip(19);
    lathe(.45,1.21,husk,.0125);batch.strip(19);
    lathe(0,.65,new T.Color(0xf7c875),0);
    lathe(.38,1,shell,0);batch.strip(19);
    lathe(.72,.87,shell,0);batch.strip(19);
    lathe(.94,.48,new T.Color(0xf1aa57),0);batch.strip(19);
    lathe(1,.01,new T.Color(0x8b5727),0);batch.strip(19);
  }
}

function hazel(parent,site,material,fronds,leaves,hits){
  const rand=rng(27586);
  const wood=new Batch(),green=new Batch(),canopy=new Batch(),fruit=new Batch();
  const x=-.19,z=-5.21,root=V(x,site.roof(x,z)-.14,z);
  const barkTint=new T.Color(0xd2bea0);
  const shootTint=new T.Color(0xc2cc72);
  // Alternate phyllotaxis. The thin petiole is part of the lamina artwork.
  function spray(p,end,bearing,fruiting){
    const q=p.clone().lerp(end,.45);
    q.y+=rand(.03,.106);
    bough(wood,[p,q,end],[.004,.003,.001],4,shootTint);
    const n=9;
    for(let i=1;i<=n;i++){
      const off=i/(n+1);
      const base=off<.45?p.clone().lerp(q,off/.45):q.clone().lerp(end,(off-.45)/.55);
      const side=i%2?1:-1;
      const a=bearing+side*rand(.66,1.62);
      const scale=rand(.115,.214)*(i===1?.78:1);
      const tip=base.clone().addScaledVector(radial(a,1,rand(-1.15,.43)).normalize(),scale);
      const tint=new T.Color(i===n?0xeaf39e:rand()>.5?0xceeab2:0xe8f7d2);
      tint.multiplyScalar(rand(.63,1.1));
      blade(green,base,tip,scale*rand(.74,1.03),rand(-.89,.89),tint,rand);
    }
    if(fruiting)nuts(fruit,wood,end,rand);
  }

  function fan(start,end,fine,droop){
    const angle=Math.atan2(end.z-start.z,end.x-start.x);
    const mid=start.clone().lerp(end,.5);
    mid.y+=rand(.08,.26);
    bough(wood,[start,mid,end],[.012,.008,.0022],5,barkTint);
    const n=fine?7:8;
    for(let i=0;i<n;i++){
      const t=.21+.78*i/(n-1),base=t<.5?start.clone().lerp(mid,t*2):mid.clone().lerp(end,t*2-1);
      const a=i===n-1?angle:angle+(i%2?1:-1)*rand(.47,1.68);
      const tip=base.clone().add(radial(a,rand(.19,.49),rand(-.29,.25)-droop));
      if(fine)spray(base,tip,a,i===n-2&&rand()>.6);
      else{
        const col=new T.Color(rand()<.5?0xd2e8ad:0xe2f0cb).multiplyScalar(rand(.66,1.04));
        tip.addScaledVector(tip.clone().sub(base),.85);
        blade(canopy,base,tip,rand(.48,.98),rand(-1.21,1.21),col,rand);
      }
    }
  }

  // The forward whips arch out of the same stool and fall around the door,
  // leaving an opening for someone standing at a child's eye level.
  function cane(tip,bow,rank,hero){
    const start=root.clone().add(radial(rand(0,TAU),rand(.04,.34),-.04));
    const a=Math.atan2(tip.z-start.z,tip.x-start.x);
    const apex=tip.clone().lerp(start,.43).add(radial(a+Math.PI/2,rand(-.58,.58),0));
    apex.y=bow;
    const bend=tip.clone().lerp(apex,.24);
    bend.y=tip.y*.38+apex.y*.62;
    const curve=new T.CatmullRomCurve3([start,start.clone().add(radial(a,.62,1.19)),apex,bend,tip]);
    const coords=curve.getPoints(16);
    bough(wood,coords,coords.map((_,i)=>.004+(.069+.025*Math.sin(rank))*(1-i/16)**1.2),9,barkTint);
    for(let j=0;j<15;j++){
      const t=.22+.76*j/14;
      const p=curve.getPoint(t);
      const angle=a+(j%2?1:-1)*rand(.85,1.86);
      const inset=hero && t>.81;
      const off=radial(angle,rand(.5,1.25)*(inset?.49:1),rand(-.38,.59));
      const q=p.clone().add(off);
      if(inset && Math.abs(q.x)<.64 && q.y<1.55)q.x=Math.sign(tip.x)*.9;
      fan(p,q,hero && t>.63,inset?.079:0);
    }
    if(hero){
      // Close-up pairs. A second, off-axis shoot leaves room below each nut.
      for(let k=-1;k<=1;k++){
        const end=tip.clone().add(radial(a+k*1.02,rand(.12,.27),rand(-.27,-.09)));
        spray(tip,end,a+k*.91,true);
      }
    }
  }

  const whips=[
    [-1.36,1.09,.91,4.05],[1.37,1.37,1.51,4.1],[-.8,1.38,1.62,4.65],
    [.18,2.18,1.17,5.13],[2.16,.95,.83,4.93],[-2.62,1.18,.12,4.4],
    [-.03,2.39,.26,4.84],[2.95,1.01,-.51,4.32],[-3.12,1.84,-.8,4.83]
  ];
  whips.forEach(([x,y,z,h],i)=>cane(V(x,y,z),h,i,true));
  for(let i=0;i<14;i++){
    const a=TAU*i/14;
    const tip=root.clone().add(radial(a,rand(1.22,3.96),rand(-.74,3.21)));
    if(tip.z< -1.33)cane(tip,Math.max(tip.y+.62,rand(4.42,6.4)),i,false);
  }

  function add(batch,mat,name){
    const m=new T.Mesh(batch.geometry(),mat);
    m.name='Лещина • '+name;m.castShadow=m.receiveShadow=true;parent.add(m);
  }
  hits.insert(wood.axes);
  add(wood,material,'побеги');
  add(green,leaves,'листья');
  add(canopy,fronds,'крона');
  add(fruit,pericarp(),'орехи');
}

export function forest(parent,site){
  const clock={value:0},trunks=[],hits=woodCollisions();
  const material=bark(),fronds=foliage(clock,true),leaves=foliage(clock,false);
  const cull=woodland(parent,site,trunks,material,fronds,hits);
  hazel(parent,site,material,fronds,leaves,hits);
  cull();
  return {trunks,blocked:hits.blocked,update(t,camera){
    clock.value=camera?.isOrthographicCamera?0:t;
    cull(camera);
  }};
}

// The atlas uses the same species textures on its own survey-scale skeletons.
export {bark,silverBirch,leafAtlas}
