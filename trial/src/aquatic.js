// Freshwater fauna of the Dnipro floodplain. All organisms are actual meshes.
// Model coordinates are metres (except for fish, whose unit is body length).
// Motion and distribution are illustrative, not a census of a particular lake.
import * as T from 'three'
const {PI,cos,sin,min,max,abs,sqrt,hypot}=Math, TAU=2*PI
const V=(...p)=>new T.Vector3(...p)
const tint=(color,v=1)=>new T.Color(color).multiplyScalar(v)
const mix=(a,b,t)=>tint(a).lerp(tint(b),Math.min(1,Math.max(0,t)))

// Indexed, individually coloured surfaces. Disconnected parts (e.g. eyes,
// raised fin rays or barbels) can still use a single draw per species.
function builder(){
 const pos=[],rgb=[],index=[],region=[]
 function point(p,c,tag=0){
  pos.push(...p);rgb.push(...tint(c));region.push(tag);return region.length-1
 }
 function join(a,b,closed=true){
  for(let j=0;j<a.length-(closed?0:1);j++){
   const k=(j+1)%a.length
   index.push(a[j],a[k],b[j],b[j],a[k],b[k])
  }
 }
 function ring(n,fn){return Array.from({length:n},(_,i)=>fn(TAU*i/n,i))}
 function oval(x,y,z,rx,ry,rz,c,n=8,m=5,tag=0){
  let last
  for(let i=0;i<=m;i++){
   const u=(i/m-.5)*PI,h=sin(u),r=max(.002,cos(u))
   const row=ring(n,a=>point([x+h*rx,y+r*ry*cos(a),z+r*rz*sin(a)],typeof c==='function'?c(h,a):c,tag))
   if(last)join(last,row)
   last=row
  }
 }
 function tube(path,r,c,n=5,tag=0){
  let last,up
  for(let i=0;i<path.length;i++){
   const p=V(...path[i]),d=V(...path[min(path.length-1,i+1)]).sub(V(...path[max(i-1,0)])).normalize()
   up??=abs(d.y)<.8?V(0,1,0):V(0,0,1)
   const left=d.clone().cross(up).normalize()
   up=left.clone().cross(d).normalize()
   const radius=Array.isArray(r)?r[i]:r
   const row=ring(n,a=>point(p.clone().addScaledVector(up,radius*cos(a)).addScaledVector(left,radius*sin(a)),c,tag))
   if(last)join(last,row)
   last=row
  }
 }
 function finish(){
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  geo.setAttribute('region',new T.Float32BufferAttribute(region,1))
  geo.setIndex(index);geo.computeVertexNormals()
  return geo
 }
 return {point,ring,join,oval,tube,finish,tri:(a,b,c)=>index.push(a,b,c)}
}
// Shape stations run from the caudal peduncle to the mouth. A long
// flattened, broad head and a ventral fin distinguish Silurus from Esox.
const fishes={
 roach:['#244e52','#9aaf9b','#fff4d5','#c7512d',.13,.069],
 rudd:['#43533b','#c59e47','#ffe4a4','#dc3f21',.153,.070],
 bleak:['#265068','#b9dee2','#f7fbeb','#85a4a0',.087,.043],
 tench:['#33412b','#919040','#e2bd65','#615031',.15,.095],
 perch:['#243c29','#a5ad52','#f4d993','#df5221',.143,.077],
 pike:['#354335','#8b9146','#ebd8aa','#98844c',.078,.063],
 catfish:['#263939','#525b4e','#d7cda2','#584e36',.096,.122]
}
function fish(kind){
 const [back,side,belly,fin,h,w]=fishes[kind],cat=kind==='catfish',pike=kind==='pike',perch=kind==='perch'
 const {oval,point,join,ring,tube,finish}=builder()
 const profile=cat?
  [[-.405,.24,.07],[-.32,.43,.14],[-.21,.67,.27],[-.07,.85,.53],[.12,1,.79],[.23,1,.93],[.32,.92,1],[.41,.77,.91],[.48,.52,.54],[.5,.17,.2]]:
  pike?
  [[-.32,.26,.23],[-.235,.65,.49],[-.17,.8,.59],[.03,1,.94],[.17,.94,1],[.253,.88,.83],[.33,.64,.66],[.39,.43,.61],[.475,.33,.51],[.5,.15,.22]]:
  [[-.31,.2,.17],[-.24,.39,.35],[-.13,.72,.62],[.015,.91,.92],[.14,1,1],[.225,.96,.94],[.295,.82,.79],[.38,.61,.62],[.455,.36,.34],[.498,.08,.08]]
 let last
 for(const [x,b,d] of profile){
  const ring1=ring(cat||pike?24:12,(a,j)=>{
   const t=cos(a)
   const c=t>0?mix(side,back,t**1.4):mix(side,belly,(-t)**1.6)
   if(abs(t)<.008)c.multiplyScalar(.79)
   return point([x,h*t*b-h*(pike&&x>.335?.15:0),w*d*sin(a)],c,1)
  })
  if(last)join(last,ring1)
  last=ring1
 }
 // Fan of slightly corrugated rays swept aft. Interpolate at a few
 // stations so even the large forked tails can flex under propulsion.
 function fan(start,end,edge,col,n=9){
  let prev
  const a=V(...start),b=V(...end)
  for(let i=0;i<=n;i++){
   const f=i/n,ray=V(...edge(f))
   const row=[0,.53,1].map(t=>point(a.clone().lerp(b,f).lerp(ray,t),tint(col,(i%2?.83:1.16)*(1-.24*t)),2))
   if(prev)join(prev,row,false)
   prev=row
  }
 }
 const tail=cat?.065:pike?.112:.135
 fan([profile[0][0]+.01,-h*.21,0],[profile[0][0]+.01,h*.21,0],
  f=>[cat?-.454-.046*sin(PI*f):-.392-.11*abs(2*f-1)**1.65,tail*(2*f-1),.007*sin(f*PI)],mix(back,fin,.76),16)
 if(cat){
  fan([-.406,-.021,0],[.042,-.058,0],f=>[-.465+.46*f,-.042-.069*sin(PI*.77*f),.002],fin,24)
  fan([.1,h*.78,0],[.17,h*.82,0],f=>[.063+f*.07,h*(1+.53*f),0],fin)
 }else{
  const u=pike?-.24:-.13,v=pike?-.06:.12
  fan([u,h*.54,0],[v,h*.84,0],f=>[u-.06+(v-u)*f,h*(.7+.83*f+.3*sin(PI*f)),0],mix(fin,back,.76),14)
  if(perch)fan([.08,h*.92,0],[.28,h*.76,0],f=>[.048+.20*f,h*(1+.65*sin(f*2.2)+.12*cos(15*PI*f)),0],back,20)
  fan([-.26,-.25*h,0],[-.08,-.72*h,0],f=>[-.305+.146*f,-h*(.77+.62*f),0],fin)
 }
 for(const s of [-1,1]){
  fan([.105,-h*.44,s*w*.7],[.194,-h*.32,s*w*.71],f=>[.004+.081*f,-h*(.74+.39*f),s*w*(1.27+.35*sin(PI*f))],fin)
  if(!cat)fan([-.008,-.76*h,s*.013],[.057,-.76*h,s*.013],f=>[-.088+.086*f,-h*(1.04+.32*f),s*.047],fin,6)
  const x=cat?.383:pike?.338:.392,y=h*(cat?.31:.22),z=s*w*(cat?.89:pike?.62:.56)
  const r=cat?.013:pike?.017:.025
  oval(x,y,z,r*1.35,r*1.34,r*.48,0x201f13)
  oval(x,y,z+s*r*.27,r,r,r*.5,kind==='roach'?0xf66620:0xf3c35e)
  oval(x,y,z+s*r*.5,r*.65,r*.68,r*.51,0x050f13)
  oval(x+.21*r,y+.22*r,z+s*r*.95,r*.18,r*.17,r*.1,0xf4ffff,5,3)
  // Gill seam, lip and paired barbels.
  tube([[.275,h*.55,w*.64*s],[.232,0,s*w*.99],[.26,-h*.46,s*w*.76],[.31,-h*.69,s*w*.51]],.004,back)
  tube([[.5,-.12*h,0],[.478,-.14*h,s*w*(cat?.57:.42)],[pike?.39:.445,-.19*h,s*w*(cat?.819:pike?.62:.42)]],.0036,0x302821)
  if(cat){
   tube([[.451,.003,.08*s],[.414,.002,.163*s],[.328,-.024,.207*s],[.213,-.051,.217*s],[.082,-.067,.196*s]],[.006,.005,.0038,.0024,.001],0x998261,6)
   for(let j=0;j<2;j++)tube([[.458,-.025,s*(.032+j*.018)],[.429,-.064,s*(.053+j*.018)],[.339-.05*j,-.092,s*(.071+j*.02)]],[.004,.0026,.0009],belly)
  }
 }
 return finish()
}

function benthos(kind,rng){
 const {oval,point,ring,join,tube,finish,tri}=builder()
 if(kind==='mussel'){
  // Lopsided unionid valves. The edge of an open valve shows the nacre.
  for(const s of [-1,1]){
   let prev
   for(let i=0;i<=12;i++){
    const r=.015+.985*i/12
    const row=ring(18,a=>{
     const x=r*cos(a),z=r*sin(a)
     const c=i===12?0xede8cb:mix(0xb09662,0x323922,sqrt(r)*.84)
     return point([x*.061,.004+.013*(1-r*r)+.026*s*z,.032*s*z*(1+.22*x)+s*.028*(1-r*r)],tint(c,i%3===2?.62:1))
    })
    if(prev)join(prev,row)
    prev=row
   }
  }
 }
 if(kind==='snail'){
  oval(.002,.009,0,.044,.011,.016,0x726a43)
  let last
  for(let j=0;j<=42;j++){
   const f=j/42,a=f*TAU*3.7,w=.016*f+.0003,r=.018*f
   const row=ring(9,v=>point([-.031+.036*f+w*sin(v),.038+(r+w*cos(v))*cos(a), (r+w*cos(v))*sin(a)],mix(0x4b3824,0xce9c49,.37+.37*sin(5*v))))
   if(last)join(last,row)
   last=row
  }
  for(const s of [-1,1])tube([[.036,.011,.006*s],[.057,.031,.017*s]],[.0025,.0006],0xbdb57d,4,3)
 }
 if(kind==='crayfish'){
  // Narrow-clawed crayfish, olive carapace with russet joints. Four
  // pairs of ambulatory legs, telson fan and a separate pair of chelae.
  oval(.006,.029,0,.038,.024,.022,0x594c29,12,8)
  for(let j=0;j<6;j++)oval(-.027-.011*j,.028-.002*j,0,.012,.018-.0016*j,.018-.0013*j,j%2?0x766336:0x5c512f)
  for(let j=-2;j<=2;j++)oval(-.094+.003*abs(j),.012,.009*j,.017,.004,.006,0x8c542a)
  for(const s of [-1,1]){
   oval(.036,.041,s*.011,.005,.005,.005,0x141313)
   tube([[.037,.032,s*.006],[.075,.045,s*.015],[.128,.062,s*.046],[.17,.06,s*.068]],[.0016,.0011,.0008,.00025],0xc58747,4,3)
   for(let j=0;j<4;j++){
    const x=.017-.014*j
    tube([[x,.023,s*.012],[x+.008,.035,s*.047],[x-.007,.012,s*.062],[x-.014,.002,s*.072]],[.004,.0032,.002,.0007],j%2?0x875126:0x9d5d2c,5,3)
   }
   tube([[.018,.019,.01*s],[.034,.024,.041*s],[.059,.031,.046*s]],.0069,0x704222,7,3)
   oval(.068,.031,.046*s,.023,.009,.012,0x94522b,8,5,3)
   for(const j of [-1,1])tube([[.079,.031,s*.046],[.094,.03,s*(.046+.008*j)],[.119,.032,s*(.043+.006*j)]],[.008,.005,.0014],0xb57238,5,3)
  }
 }
 if(kind==='rock'){
  const g=new T.IcosahedronGeometry(1,1),p=g.attributes.position
  for(let i=0;i<p.count;i+=3){
   const c=tint(0x746b50,.55+.65*rng())
   const a=ring(3,(_,j)=>{
    const {x,y,z}=V().fromBufferAttribute(p,i+j)
    const d=.93+.18*sin(14*x-9*y+8*z)
    return point([d*x,.74*d*y,.84*d*z],mix(c,0x55632f,max(0,y)*.61),4)
   })
   // Three's source is non-indexed triangle soup.
   tri(...a)
  }
  g.dispose()
 }
 if(kind==='weeds'||kind==='pondweed'){
  // Valisneria ribbons and whorled leaves. Each blade has a midrib, a
  // slight twist about its long axis and a separate current phase.
  const ribbon=kind==='weeds'
  for(let j=0;j<(ribbon?12:5);j++){
   const a=j*2.4+rng(),h=.35+.66*rng(),bend=.13+.29*rng()
   const stem=f=>V(cos(a)*(.046+bend*f*f)+f*.09,h*f,sin(a)*(.046+bend*f*f))
   const col=mix(0x3e661f,0x86ad39,rng())
   function leaf(root,len,width,azimuth){
    let prev
    for(let k=0;k<=5;k++){
     const f=k/5,angle=azimuth+f*1.56
     const p=ribbon?stem(f):root.clone().add(V(cos(azimuth)*f*len,len*f*(.12+.78*f),sin(azimuth)*len*f))
     const row=[-1,0,1].map(q=>{
      const r=width*(.08+.92*sin((f*.81+.19)*PI))
      return point(p.clone().add(V(q*cos(angle)*r,q===0?r*.39:0,q*sin(angle)*r)),tint(col,(.44+.75*p.y)*(q===0?1.25:.82)))
     })
     if(prev)join(prev,row,false)
     prev=row
    }
   }
   if(ribbon)leaf(null,h,.016+rng()*.015,a+.55)
   else{
    tube(Array.from({length:7},(_,i)=>stem(i/6)),.006,col,4)
    for(let i=0;i<12;i++)leaf(stem(.14+i*.071),.064+rng()*.047,.022,a+i*2.4)
   }
  }
 }
 return finish()
}

// Low-frequency mottling and the much finer flank scales are evaluated
// in the fish's rest pose so the markings move with the animal's skin.
function material(kind,time){
 const fish=!!fishes[kind],leaf=kind==='weeds'||kind==='pondweed'
 const mat=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,
  shininess:fish?51:19,specular:fish?0x55736c:0x22281c})
 const pattern=({
  pike:'float v=smoothstep(.55,.64,noise(q.xy*vec2(41.,74.)+vec2(2.,3.)*q.z)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.67,.65,.18),.75*v);',
  catfish:'diffuseColor.rgb*=.47+.71*noise(q.xy*31.+21.*q.z)+.82*noise(q.xy*81.);',
  perch:'diffuseColor.rgb*=1.-.69*smoothstep(.15,.78,cos(q.x*58.+2.*sin(q.y*12.)))*smoothstep(-.12,.02,q.y);'
 })[kind]||''
 const motion=fish?`
  float flex=beat*sin(swimTime*(${kind==='catfish'?'3.3':kind==='pike'?'4.6':'9.7'})+beat*9.+position.x*7.2);
  transformed.z+=flex*(.009+.135*pow(.5-position.x+.002,2.));
  transformed.y+=.004*cos(beat*2.+swimTime*3.+position.x);
 `:leaf?`
   transformed.x+=.09*position.y*sin(beat*7.+swimTime*1.25+position.y*1.32);
   transformed.z+=.055*position.y*cos(beat*5.+swimTime*.86+position.y*1.72);
 `:`
   if(region>2.5 && region<3.5)transformed.z+=position.x*.074*sin(swimTime*4.+beat+position.x*112.);
 `
 mat.customProgramCacheKey=()=>pattern?kind:fish?'small-fish':leaf?'water-grass':'benthos'
 mat.onBeforeCompile=s=>{
  s.uniforms.swimTime=time
  const vars='varying vec3 rest; varying float mark; uniform float swimTime; varying vec3 pool;\n'
  s.vertexShader=vars+'attribute float region; attribute float beat;\n'+s.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\nrest=position; mark=region; pool=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;'+motion)
  s.fragmentShader=vars+`
   float hashFish(vec2 p){vec3 h=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); h+=dot(h,h.yzx+33.33); return fract((h.x+h.y)*h.z);}
   float noise(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hashFish(i),hashFish(i+vec2(1,0)),f.x),mix(hashFish(i+vec2(0,1)),hashFish(i+vec2(1,1)),f.x),f.y);
   }
   `+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec3 q=rest;
    if(mark>.5&&mark<1.5){
     ${pattern}
     vec2 field=q.xy*vec2(82.,95.);
     field.x+=.5*mod(floor(field.y),2.);
     float glitter=smoothstep(.27,.54,length(fract(field)-.5));
     diffuseColor.rgb*=1.+(.48*noise(field*.47)-.25)+.13*glitter;
    }
    if(mark>3.5)diffuseColor.rgb*=.52+.56*noise(q.xy*6.+9.*q.z)+.49*noise(q.yz*26.+15.*q.x);
    float shimmer=sin(pool.x*.97+swimTime)+sin(pool.z*.86-swimTime*.85+sin(pool.x*.76));
    diffuseColor.rgb*=(vec3(.78,1.01,.98)+vec3(.17,.23,.18)*(1.-smoothstep(.0,.22,abs(shimmer))))*
      mix(vec3(1.),vec3(.57,.79,.93),smoothstep(3.,80.,-pool.y));
   `)
 }
 return mat
}

// An iron-bound chest has settled into silt, with one corner of the lid
// propped open by the coins. It is deliberately absent from the map.
function coffer(c,bed,random){
 const x=417,y=1109.8,z=bed(x,y)
 const root=new T.Group()
 root.position.set(x,z-.082/c.unit,-y)
 root.rotation.set(.052,-.51,-.098)
 root.scale.setScalar(1/c.unit);c.group.add(root)
 const m=new T.Matrix4(),v=new T.Vector3(),scale=new T.Vector3(),q=new T.Quaternion()
 // Fine waterlogged grain, darker growth rings and flecks of silt.
 const varnish=c.rng(8458),grain=new Uint8Array(256*128*4)
 for(let j=0;j<128;j++)for(let i=0;i<256;i++){
  const v=j+.8*sin(i*.057)+1.7*sin(.028*i+.064*j)
  const k=(i+256*j)*4
  const l=161+28*sin(v*.78)+21*sin(v*.21)+58*varnish()-52*max(0,cos(v*2.26))**7
  grain[k]=l*.88;grain[k+1]=l;grain[k+2]=l;grain[k+3]=255
 }
 const map=new T.DataTexture(grain,256,128)
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
 map.generateMipmaps=map.needsUpdate=true
 function instances(g,items,metal=false){
  const mesh=new T.InstancedMesh(g,new T.MeshStandardMaterial({map:items===wood?map:null,roughness:metal?.26:.87,metalness:metal?.43:.04}),items.length)
  for(const [i,[a,b,d,w,h,t,r,col]] of items.entries()){
   m.compose(v.set(a,b,d),q.setFromEuler(new T.Euler(...r)),scale.set(w,h,t))
   mesh.setMatrixAt(i,m);mesh.setColorAt(i,tint(col))
  }
  root.add(mesh)
 }
 const wood=[],metal=[],coins=[],mud=[]
 const oak=[0x66351b,0x532f1f,0x9b5b31,0x704425],band=0x403a24,bronze=0xb9842e
 for(let j=0;j<4;j++)for(const s of [-1,1]){
  wood.push([0,.059+j*.1,s*.272,.88,.096,.037,[0,0,0],oak[j]],[s*.423,.059+j*.1,0,.043,.096,.52,[0,0,0],oak[(j+1)%4]])
 }
 wood.push([0,.347,0,.818,.055,.543,[0,0,0],0x704612])
 for(const a of [-.337,.337]){
  for(const s of [-1,1])metal.push([a,.216,s*.299,.062,.39,.024,[0,0,0],band])
  for(let i=0;i<4;i++)metal.push([a,.09+i*.086,.317,.02,.021,.012,[0,0,0],bronze])
 }
 // Lid sections all pivot about the same hinge, including their bands.
 const c0=cos(.81),s0=sin(.81)
 for(let i=0;i<12;i++){
  const a=PI*(i+.5)/12
  const h=.21*sin(a),d=.282*(1-cos(a)),dh=.21*cos(a),dd=.282*sin(a)
  const y=.422+c0*h+s0*d,z=-.277+c0*d-s0*h
  const rot=-Math.atan2(c0*dh+s0*dd,c0*dd-s0*dh),w=hypot(dh,dd)*PI/12
  wood.push([0,y,z,.927,.037,w+.003,[rot,0,0],oak[i%4]])
  for(const sign of [-1,1]){
   metal.push([sign*.337,y+.025*cos(rot),z+.025*sin(rot),.06,.018,w+.003,[rot,0,0],band])
   if(i%2===0)metal.push([sign*.337,y+.037*cos(rot),z+.037*sin(rot),.017,.011,.019,[rot,0,0],bronze])
   wood.push([sign*.43,y-c0*h*.5,z+s0*h*.5,.03,h,.282*sin(a)*PI/12+.003,[-.81,0,0],oak[3]])
  }
 }
 metal.push([0,.35,.311,.084,.12,.025,[0,0,0],bronze],[0,.366,.329,.022,.052,.021,[0,0,0],band])
 for(let j=0;j<143;j++){
  const a=random()*.75-.375,d=random()*.444-.222
  coins.push([a,.392+random()*.049+.068*Math.exp(-6*(a*a+d*d)),d,.066,.011,.066,
   [random()-.5,random()*TAU,random()-.5],mix(0xe5951b,0xffef73,random())])
 }
 for(let j=0;j<19;j++){
  const a=random()*1.29-.645
  mud.push([a,.043,.26+random()*.21,.13+random()*.18,.049+random()*.093,.21,[0,random(),0],mix(0x474931,0x7d7155,random())])
 }
 instances(new T.BoxGeometry(),wood)
 instances(new T.BoxGeometry(),metal,true)
 instances(new T.CylinderGeometry(.5,.5,1,16),coins,true)
 instances(new T.IcosahedronGeometry(1,1),mud)
 return [x,y,z]
}

export function buildAquatic(c){
 const random=c.rng(317305),meter=1/c.unit,bed=(x,y)=>c.bedAt?.(x,y)??c.base(x,y)
 const rand=(a,b)=>a+random()*(b-a),pick=a=>a[Math.floor(random()*a.length)]
 const time={value:0},m=new T.Matrix4(),v=V(),s=V(),q=new T.Quaternion(),rotation=new T.Euler(0,0,0,'YXZ')
 const shoals=[],patches=[],meshes={},counts={}
 const views={
  17:[284,611,288,624,-.08,-2.13*meter],
  11:[777,814,785,824,-.045,-1.28*meter],
  9:[1413,863,1417,876,-.1,-2.57*meter]
 }
 const chest=coffer(c,bed,random)
 function safe(x,y){
  return x>c.X0+12&&x<c.W-12&&
   !(x>1150&&x<1234&&y<959)&&!(x>1262&&x<1370&&y>938)&&
   !c.inside(x,y,c.ford)&&!c.within(x,y,'reeds')
 }
 const grow=(kind)=>counts[kind]=(counts[kind]||0)+1
 function population(x,y,water,type,predator='',deep=false,angle=0){
  const long=water===3,linear=long||water===11
  const ax=cos(angle),ay=sin(angle)
  const rx=deep?10:linear?6.3:rand(6.9,10.3),ry=deep?1.24:linear?3.2:rand(4.3,6.4)
  if(!safe(x,y)||bed(x,y)>-1.93*meter)return
  const u=deep?predator==='catfish'?1.92:.91:predator?.413:.37
  // Keep the whole track, head and tail well inside the basin. Use
  // a safety margin for the high gradient of the banks at Long Lake.
  let floor=-Infinity
  const span=u*meter*.59+1.7
  for(let i=-rx-span;i<=rx+span+.5;i+=linear?1.7:3)
   for(let j=-ry-span;j<=ry+span+.5;j+=linear?1.6:3){
    const a=x+ax*i-ay*j,b=y+ax*j+ay*i
    if(!safe(a,b))return
    floor=max(floor,bed(a,b))
   }
  if(!deep&&floor>-1.96*meter)return
  const level=deep?-19.45*meter:max(floor+1.02*meter,rand(-3.44,-1.3)*meter)
  // At the tips of each deep-water circuit the fish turns broadside in
  // a narrow V-shaped trough. Sample the swept snout, fins and tail, and
  // ease the change of depth before it reaches either ascending bank.
  let heights
  if(deep){
   const L=u*meter
   const table=Array.from({length:96},(_,j)=>{
    const a=j*TAU/96,i=rx*cos(a),k=ry*sin(a)
    const b=angle+Math.atan2(ry*cos(a),-rx*sin(a))
    const cx=x+ax*i-ay*k,cy=y+ay*i+ax*k
    let bottom=-Infinity
    for(const t of [-.52,-.35,0,.29,.51])for(const side of [-1,0,1]){
     const left=side*(t<0?.18:.15)
     bottom=max(bottom,bed(cx+L*(t*cos(b)-left*sin(b)),cy+L*(t*sin(b)+left*cos(b))))
    }
    return max(level,bottom+(.34+.16*u)*meter)
   })
   heights=table.map((h,j)=>{
    for(let i=-12;i<=12;i++)h=max(h,table[(96+j+i)%96]-.06*i*i*meter)
    return h
   })
  }
  const count=type==='tench'?4:type==='bleak'?12:8
  const list=[]
  const add=(kind,length,leader=false)=>{
   grow(kind)
   const spread=leader?0:rand(-.174,.174)
   list.push({kind,length:length*meter,leader,spread,shift:leader?0:rand(-.17,.17),lift:leader?-.17:rand(.17,.55),phase:rand(0,TAU)})
  }
  if(!deep||predator==='pike'){
   for(let i=0;i<count;i++)add(type,type==='tench'?rand(.23,.39):type==='bleak'?rand(.105,.16):rand(.146,.26))
  }
  if(predator)add(predator,u,true)
  shoals.push({x,y,water,ax,ay,rx,ry,level,list,heights,phase:rand(0,TAU),speed:(deep?.24:rand(.35,.55))*meter/rx})
 }
 // Centre three viewing angles on busy sections, plus two separate,
 // deep-water territories in the Long Lake's near-horizontal trough.
 population(288,624,17,'roach','perch')
 population(1417,876,9,'rudd','perch')
 population(785,823,11,'bleak','perch',false,.87)
 population(772,1091,3,'','catfish',true,.055)
 population(563,1133,3,'roach','pike',true,.01)
 function scatter(x,y,water,angle=0){
  if(shoals.some(g=>hypot(g.x-x,g.y-y)<21))return
  const kind=pick(water===11?['bleak','roach']:['roach','rudd','tench','bleak','roach'])
  population(x,y,water,kind,kind!=='tench'&&random()<.24?'perch':'',false,angle)
 }
 for(let x=c.X0+27;x<c.W;x+=34)for(let y=501;y<1160;y+=35){
  const a=x+rand(-11,11),b=y+rand(-12,12)
  if((a<593||a>1220)&&b<1070+(a>1250?100:0)&&bed(a,b)<-2.1*meter)scatter(a,b,a<600?17:9)
 }
 const stream=c.layers.water.find(w=>+w.properties.link===11).properties.centerline
 for(let i=2;i<stream.length-1;i+=3){
  const [a,b]=stream[i], [u,v]=stream[i+1]
  scatter(a,b,11,Math.atan2(v-b,u-a))
 }
 for(let a=411;a<865;a+=24){
  let y=1090,d=0
  for(let b=1074;b<1153;b+=1){
   const depth=bed(a,b)
   if(depth<d){d=depth;y=b}
  }
  scatter(a,y,3)
 }
 function garden(x,y,kind,size,h=0){
  const z=bed(x,y)
  if(!(z<-.25*meter)||z+size*meter*(kind==='rock'?.82:1.13)>-.16)return
  patches.push({x,y,z:z+h*meter,kind,size:size*meter,angle:rand(-PI,PI),phase:rand(.72,1.3)})
  grow(kind)
 }
 function pool(x,y,focus=false){
  const z=bed(x,y)
  if(z>-.88*meter||!safe(x,y))return
  const steep=abs(z-bed(x+.8,y))>.7||abs(z-bed(x,y+.8))>.7
  // No free-floating molluscs or crustaceans on vertical banks.
  if(!steep){
   const kind=pick(['crayfish','snail','mussel','mussel'])
   for(let j=0;j<(focus?8:kind==='mussel'?5:1);j++)
    garden(x+rand(-1.3,1.3),y+rand(-1.3,1.3),focus?['snail','crayfish','mussel'][j%3]:kind,rand(.73,1.26),.003)
  }
  for(let j=0;j<(focus?6:3);j++)
   garden(x+rand(-3,3),y+rand(-3,3),'rock',rand(.05,.29))
  if(z<-8*meter&&!focus)return
  const tag=random()<.72?'weeds':'pondweed'
  for(let j=0;j<(focus?8:5);j++){
   const u=x+rand(-2.8,2.8),v=y+rand(-2.8,2.8)
   garden(u,v,tag,min(-z/meter*.86,rand(.27,1.57)),-.048)
  }
 }
 for(let x=c.X0+8;x<c.W;x+=14.7)for(let y=491;y<1160;y+=14.7)
  pool(x+rand(-6,6),y+rand(-6,6))
 for(const [x,y] of [[285,615],[293,615],[296,624],[777,817],[784,818],[1413,868],[1422,867],[436,1109],[541,1129],[810,1099]])pool(x,y,true)
 for(let i=0;i<35;i++){
  const a=i*2.4,r=rand(.78,1.68)*meter
  const x=chest[0]+r*cos(a),y=chest[1]+r*sin(a)
  if(sin(a)>.01||abs(cos(a))>.56)garden(x,y,'rock',rand(.25,.88))
  garden(x,y,'weeds',rand(.36,.96),-.056)
 }
 for(const [kind,n] of Object.entries(counts)){
  const g=fishes[kind]?fish(kind):benthos(kind,random)
  const beat=new T.InstancedBufferAttribute(new Float32Array(n),1)
  g.setAttribute('beat',beat)
  const obj=new T.InstancedMesh(g,material(kind,time),n)
  obj.name=kind;obj.frustumCulled=false;obj.count=0
  obj.instanceMatrix.setUsage(T.DynamicDrawUsage)
  obj.userData.passable=true
  meshes[kind]=obj;c.group.add(obj)
 }
 const batches=Object.values(meshes)
 function place(kind,x,y,z,size,yaw,pitch,seed){
  const o=meshes[kind]
  rotation.set(0,yaw,pitch)
  m.compose(v.set(x,z,-y),q.setFromEuler(rotation),s.setScalar(size))
  o.setMatrixAt(o.count,m)
  o.geometry.attributes.beat.setX(o.count++,seed)
 }
 const frustum=new T.Frustum(),vp=new T.Matrix4(),bound=new T.Sphere()
 function update(camera,t){
  const cx=camera.position.x,cy=-camera.position.z,cz=camera.position.y
  time.value=t
  c.group.visible=cz<38&&cy>410&&cy<1230
  if(!c.group.visible)return
  for(const o of batches)o.count=0
  camera.updateMatrixWorld?.()
  if(camera.isCamera)frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  for(const p of patches){
   const {kind,x,y,z,size,angle,phase}=p
   if((cx-x)**2+(cy-y)**2+(cz-z)**2>(kind==='weeds'||kind==='pondweed'?2600:1030))continue
   bound.center.set(x,z,-y)
   bound.radius=size*1.18
   if(camera.isCamera&&!frustum.intersectsSphere(bound))continue
   const moving=kind==='crayfish'||kind==='snail'
   const step=moving?.048*meter*sin(t*(kind==='crayfish'?.74:.13)+angle):0
   place(kind,x+step*cos(angle),y+step*sin(angle),z,size,angle,0,phase)
  }
  for(const school of shoals){
   const {x,y,level,ax,ay,rx,ry,list,speed,phase,heights}=school
   if((cx-x)**2+(cy-y)**2+(cz-level)**2>5184)continue
   const lap=t*speed+phase
   // An infrequent sprint follows the shoal. The small fish fan out
   // before the pursuer can close the gap. No individual is consumed.
   const hunt=list.at(-1).leader&&list.length>1?(.5+.5*cos(.285*t+phase))**5:0
   const u=lap+sin(lap*1.9)*.057+.29*hunt
   for(const f of list){
    const a=u+f.shift+(f.leader&&list.length>1?-1.32+.79*hunt:0)
    const radius=heights&&f.leader?1:1+f.spread*(1+.54*hunt)+.041*sin(t+f.phase)
    const i=rx*cos(a)*radius,j=ry*sin(a)*radius
    const yaw=Math.atan2(ay,ax)+Math.atan2(ry*cos(a),-rx*sin(a))
    let h=level
    if(heights){
     const v=(a/TAU+2)%1*96,k=Math.floor(v)
     h=heights[k]+(heights[(k+1)%96]-heights[k])*(v-k)
    }
    h+=meter*(f.lift+.097*sin(t*.56+f.phase))
    bound.center.set(x+ax*i-ay*j,h,-y-ay*i-ax*j)
    bound.radius=.7*f.length
    if(camera.isCamera&&!frustum.intersectsSphere(bound))continue
    place(f.kind,bound.center.x,-bound.center.z,h,f.length,yaw,.032*cos(f.phase+t*.57),.89+.17*sin(f.phase)+.19*hunt)
   }
  }
  for(const o of batches){
   o.visible=o.count>0
   if(o.visible)o.instanceMatrix.needsUpdate=o.geometry.attributes.beat.needsUpdate=true
  }
 }
 return {update,views,counts,shoals,patches,chest}
}
