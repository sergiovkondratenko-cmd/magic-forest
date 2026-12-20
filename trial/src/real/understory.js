// Ground layer for the den study. The coordinates of all attachment points,
// blade lengths and camera distances below are in metres.
import * as T from 'three'

const V = (x=0,y=0,z=0) => new T.Vector3(x,y,z)
const up = V(0,1), circle = 2*Math.PI
const polar = (a,r,y=0) => V(Math.sin(a)*r,y,Math.cos(a)*r)
const shade = (color,s) => new T.Color(color).multiplyScalar(s)

// Build folded, lobed leaves and tapered stems directly into indexed meshes.
// Leaves share a UV layout (-1 to 1 across the blade, 0 to 1 along the vein).
function parts(){
  const positions=[], colors=[], uvs=[], indices=[]
  function point(p,c,s=1,u=3,v=0){
    positions.push(p.x,p.y,p.z)
    colors.push(c.r*s,c.g*s,c.b*s)
    uvs.push(u,v)
    return positions.length/3-1
  }
  function join(a,b){
    for(let i=1;i<a.length;i++) indices.push(a[i-1],b[i-1],a[i],a[i],b[i-1],b[i])
  }
  function stem(a,b,r1,r2,c,n=4){
    const dir=b.clone().sub(a).normalize()
    const u=V().crossVectors(dir,Math.abs(dir.y)>.95?V(1):up).normalize(), v=V().crossVectors(dir,u)
    const start=[],end=[]
    for(let j=0;j<n;j++){
      const ang=circle*j/n
      const offset=u.clone().multiplyScalar(Math.cos(ang)).addScaledVector(v,Math.sin(ang))
      start.push(point(a.clone().addScaledVector(offset,r1),c,.77))
      end.push(point(b.clone().addScaledVector(offset,r2),c))
    }
    start.push(start[0]); end.push(end[0])
    join(end,start)
  }
  function blade(a,b,width,steps,c,arch,profile,roll=0){
    const side=b.clone().sub(a).cross(up).normalize().negate()
    let prev
    for(let i=0;i<=steps;i++){
      const t=i/steps
      const mid=a.clone().lerp(b,t), bend=Math.sin(Math.PI*t)
      mid.y+=arch*bend
      const radius=width*(profile?profile(t):bend**.73)
      const row=[-1,0,1].map(k=>{
        const p=mid.clone().addScaledVector(side,k*radius)
        p.y+=radius*(k*roll+.25*Math.abs(k))
        return point(p,c,(.63+.50*t)*(k===0?1.08:k===1?.90:1),k,t)
      })
      if(prev)join(prev,row)
      prev=row
    }
  }
  function geometry(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2))
    g.setIndex(indices)
    g.computeVertexNormals()
    g.computeBoundingSphere()
    return g
  }
  return {geometry,stem,blade,point,join}
}

function leafMaterial(clock){
  const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.78})
  mat.onBeforeCompile=s=>{
    s.uniforms.breeze=clock
    s.vertexShader='uniform float breeze; varying vec2 bladeUV;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      bladeUV=uv;
      float height=max(0.,position.y);
      float gust=sin(dot(instanceMatrix[3].xz,vec2(1.8,.61))+breeze*1.76);
      transformed.x+=height*height*.064*gust;
      transformed.z+=.018*height*sin(breeze*2.12+gust);
    `)
    s.fragmentShader='varying vec2 bladeUV;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float veins=0.;
      float u=abs(bladeUV.x);
      float footprint=fwidth(u);
      if(u<=1. && footprint<.27){
        float d=fract((bladeUV.y-.098*u-.075*u*u)*10.);
        float ridge=1.-smoothstep(.005,.095,min(d,1.-d));
        veins=(ridge*.17 + .28*(1.-smoothstep(.006,.052,u)))*(1.-smoothstep(.025,.27,footprint));
        float spot=sin(159.*bladeUV.x+sin(66.*bladeUV.y))*sin(352.*bladeUV.y-6.*bladeUV.x);
        diffuseColor.rgb*=1.+.075*spot*(1.-smoothstep(.005,.025,footprint));
      }
      diffuseColor.rgb+=veins*diffuseColor.rgb*vec3(1.65,1.,.56);
    `).replace('#include <opaque_fragment>',`
      outgoingLight+=diffuseColor.rgb*.22;
      #include <opaque_fragment>
    `)
  }
  return mat
}

// Independent cuticle, pore surface and stipe. Local coordinates vary
// continuously across the seam of the cap and under its rolled rim.
function boleteMaterial(){
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.67})
  mat.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 localP; varying float tissue;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      localP=position;
      tissue=uv.y;
    `)
    s.fragmentShader=`
      varying vec3 localP;
      varying float tissue;
      float spores(vec3 p){
        p=fract(p*vec3(.1031,.1030,.0973));
        p+=dot(p,p.yxz+33.33);
        return fract((p.x+p.y)*p.z);
      }
      float pulp(vec3 p){
        vec3 a=floor(p),b=fract(p);
        b=b*b*(3.-2.*b);
        vec3 i=vec3(1.,0.,0.);
        return mix(mix(mix(spores(a),spores(a+i.xyz),b.x),mix(spores(a+i.yxz),spores(a+i.xxy),b.x),b.y),
          mix(mix(spores(a+i.yzx),spores(a+i.xyx),b.x),mix(spores(a+i.yxx),spores(a+1.),b.x),b.y),b.z);
      }
    `+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 q=localP*100.;
      float m=pulp(q*.53);
      float detail=pulp(q*4.+m);
      float pores=pulp(q*14.);
      float grain=.29*detail+.18*pores;
      if(tissue>.5){
        float patina=m*.67+detail*.22+.11*pores;
        diffuseColor.rgb*=mix(vec3(.38,.33,.22),vec3(1.68,1.9,2.18),patina);
        diffuseColor.rgb+=vec3(.25,.19,.076)*smoothstep(.68,.91,patina);
        diffuseColor.rgb+=vec3(.12,.09,.06)*smoothstep(.79,.89,.42*detail+.58*pores);
        grain+=m*.45;
      }else if(tissue<-.5){
        float stripe=pulp((q+.15*m)*vec3(8.,.84,8.));
        diffuseColor.rgb*=vec3(1.)-vec3(.28,.37,.49)*smoothstep(.41,.85,stripe);
        float net=sin(21.*q.x+19.*q.z+13.*stripe)+cos(11.*q.y+8.*m+4.*detail);
        diffuseColor.rgb+=.072*(1.-smoothstep(.04,.24,abs(net)))*smoothstep(2.,7.,q.y);
        diffuseColor.rgb*=.45+.55*smoothstep(.1,2.1,q.y+detail);
        grain+=.53*stripe;
      }else{
        diffuseColor.rgb*=.74+.46*pores;
        grain+=pores;
      }
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=tissue>.5?.34+.23*detail:.83;
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
      vec3 a=cross(dy,normal),b=cross(normal,dx);
      float det=dot(dx,a);
      vec3 grad=sign(det)*.00014*(dFdx(grain)*a+dFdy(grain)*b);
      normal=normalize(max(abs(det),1e-12)*normal-grad);
    `)
  }
  return mat
}

function boletus(rand,index){
  const p=parts()
  const stout=rand(.89,1.15), tilt=rand(-.012,.012),phi=rand(0,circle)
  const breadth=[1.02,1,.81,.93][index]
  const height=[1,.91,.72,.93][index]
  const shell=[0xa35b2c,0x834320,0xab6837,0x965332][index%4]
  // Radius and height in millimetres, pigment and tissue tag.
  const rings=[
    [1,-15,0x443729,-1],[25,-8,0x6b4626,-1],[32,8,0xceb689,-1],
    [34,19,0xe9d6b7,-1],[32,35,0xe4ceab,-1],[24,60,0xf7e8c9,-1],
    [21,78,0xe3c7a4,-1],[22,85,0xb99b76,-1],[26,89,0x8d743d,0],
    [43,84,0xc0b471,0],[62,80,0xd9ca8b,0],[73,81,0xf5e4b0,0],
    [78,83,0xffedcf,0],[80,84,0xebc399,1],[81,86,shell,1],
    [82,91,shell,1],[81,98,shell,1],[77,107,shell,1],[70,116,shell,1],
    [59,124,shell,1],[45,130,shell,1],[27,134,shell,1],[14,135,shell,1],[0,136,shell,1]
  ]
  let prev
  for(const [r,y,color,tag] of rings){
    const row=[]
    for(let i=0;i<72;i++){
      const a=i*circle/72
      const cap=tag!==-1
      const f=(.032*Math.sin(3*a+phi)+.018*Math.sin(5*a+.2*y/10)+.007*Math.sin(13*a-phi))
      const v=polar(a,r*.001*(1+f)*(cap?breadth:stout),y*.001)
      if(cap)v.y+=r*.001*(.057*Math.sin(2*a)+.028*Math.sin(7*a+phi)+.008*Math.sin(16*a)+.03*Math.sin(a+phi))
      v.y-=Math.min(y,82)*.001*(1-height)+.006
      if(cap&&y>84)v.y+=(y-84)*.001*(1-breadth)
      v.x+=tilt*(y/100)**2
      row.push(p.point(v,new T.Color(color),1,0,tag))
    }
    row.push(row[0])
    if(prev)p.join(row,prev)
    prev=row
  }
  return p.geometry()
}

function sedge(rand,level){
  const g=parts()
  const n=[19,10,6][level]
  for(let j=0;j<n;j++){
    const a=rand(0,circle), length=rand(.055,.24), lean=rand(.09,1.20)
    const foot=polar(a,rand(0,.053),-.012),tip=foot.clone().add(polar(a,length*Math.sin(lean),length*Math.cos(lean)))
    const side=polar(a+1.57,rand(.002,.006))
    const c=shade(j%6?0x82983b:0xb4a256,rand(.57,1.22))
    let prev
    const nSeg=[4,2,1][level]
    for(let i=0;i<=nSeg;i++){
      const t=i/nSeg
      const q=foot.clone().lerp(tip,t)
      q.y+=Math.sin(Math.PI*t)*length*lean*.23
      const row=[-1,1].map(k=>g.point(q.clone().addScaledVector(side,(1.1-t**2)*k),c,.22+t*(k>0?.95:.77)))
      if(prev)g.join(prev,row)
      prev=row
    }
  }
  return g.geometry()
}

function fern(rand,level){
  const g=parts()
  const n=level?5:8
  for(let j=0;j<n;j++){
    const a=circle*(j+rand(0,.7))/n
    const length=rand(.28,.52), reach=rand(.48,.96), turn=rand(-.28,.28)
    const c=shade(j<3?0x80a337:0x668d30,rand(.77,1.2))
    function arc(t){
      return polar(a+turn*t,t*reach*length,
        length*(1.42*t-reach*t**2*1.11)-.012)
    }
    const count=level?6:13
    let last=arc(0)
    for(let k=1;k<=count;k++){
      const t=k/count, axis=arc(t)
      g.stem(last,axis,.003*(1.09-t),.0027*(1.1-t),c,3)
      last=axis
      if(t<.17)continue
      for(const side of [-1,1]){
        const start=arc(t+(side===1?.28:0)/count)
        const len=length*.167*(1.07-t*t)*rand(.85,1.1)
        const end=start.clone().add(polar(a+turn*t+side*(1.47-.7*t),len,len*(.39-.52*t)))
        const width=(level?.040:.017)*length*(1.35-.69*t)
        g.blade(start,end,width,level?2:3,c,len*.16,
          u=>u===1?0:Math.max(.15,1-u**1.5)*(u===.4?.8:1),side*turn)
      }
    }
  }
  return g.geometry()
}

function bramble(rand,level){
  const g=parts()
  for(let j=0;j<(level?3:5);j++){
    const a=j*2.40+rand(-.53,.53)
    const h=rand(.18,.54), lean=rand(.15,1.1)
    let last=V(0,-.025)
    const n=level?4:7
    for(let k=1;k<=n;k++){
      const t=k/n
      const end=polar(a,t*t*lean*h,t*h*(1-.31*t))
      g.stem(last,end,.005*(1.2-t),.004*(1.15-t),new T.Color(0x75613d))
      last=end
      if(t<.20)continue
      const direction=a+(k%2?1:-1)*rand(.69,2.1)
      const length=rand(.072,.128)
      const base=end.clone().add(polar(direction,.03,.024))
      const c=shade(t<.84?0x527528:0x8c9d36,rand(.75,1.13))
      g.stem(end,base,.0018,.001,c,3)
      for(const lobe of (level?[0]:[-1,0,1])){
        const tip=base.clone().add(polar(direction+lobe*1.18,length*(lobe?.65:1),rand(-.06,.022)))
        g.blade(base,tip,length*(lobe?.25:.32),level?3:9,c,.021,
          u=>Math.sin(Math.PI*u)**.78*(Math.round(9*u)%2?1:.87),rand(-.47,.47))
      }
    }
  }
  return g.geometry()
}

function sorrel(rand,level,flowering=false){
  const p=parts()
  const green=new T.Color(0x63853b)
  for(let n=0;n<(level?3:5);n++){
    const joint=polar(n*2.43,rand(.02,.058),rand(.035,.107))
    p.stem(V(0,-.01),joint,.00115,.00084,green,3)
    const start=rand(0,circle)
    for(let k=0;k<3;k++){
      const a=k*circle/3+start
      const mid=joint.clone().add(polar(a,.025,.008))
      const c=shade(0x78a838,rand(.72,1.11))
      if(level){
        p.blade(joint,mid,.015,2,c,.005)
        continue
      }
      // Cleft at the outer edge of each heart-shaped leaflet.
      for(const sign of [-1,1]){
        let last
        for(let n=0;n<=6;n++){
          const t=n/6, w=.016*(Math.sin(t*Math.PI)**.53)*t**.36
          const q=joint.clone().lerp(mid,t)
          const row=[0,.5,1].map(s=>{
            const v=q.clone().add(polar(a+sign*1.57,w*s+.005*t**5*s,w*.24*s+.003*t))
            v.add(polar(a,.005*Math.sin(Math.PI*t)*t+.004*t*s))
            return p.point(v,c,1-.22*s,s*sign,t)
          })
          if(sign<0)row.reverse()
          if(last)p.join(last,row)
          last=row
        }
      }
    }
  }
  if(flowering){
    const base=V(.024,.139,.023)
    p.stem(V(0,-.004),base,.0015,.00083,green)
    for(let j=0;j<5;j++){
      const a=j*circle/5
      p.blade(base,base.clone().add(polar(a,.015,.008)),.007,5,new T.Color(0xfff5f4),-.002)
      p.stem(base,base.clone().add(polar(a,.003,.005)),.0005,.0013,new T.Color(0xffbc17))
    }
  }
  return p.geometry()
}

function litter(rand,level){
  const g=parts()
  // Individual fallen lobed leaves, curled at one edge.
  const hue=[0x9c5725,0x865727,0x975739,0xb98039,0x89602b]
  for(let j=0;j<(level?1:3);j++){
    const a=2.39*j
    const start=j===0?V(0,.004):polar(a,rand(.015,.088),.004+j*.003)
    const size=j===0?1:rand(.48,.86)
    const c=shade(hue[Math.floor(rand(0,hue.length))],.78)
    const k=level?4:22
    let prev
    for(let i=0;i<=k;i++){
      const t=i/k
      const center=start.clone().add(polar(a,(t-.4)*.103*size,.01*(t-.41)**2))
      const row=[-1,0,1].map(sign=>{
        const width=.028*size*Math.sin(t*Math.PI)**.66*(.77+.23*Math.cos(35*t+.53*sign))
        const pos=center.clone().add(polar(a+sign*1.57,width*Math.abs(sign),width*sign**2*(.32+sign*.2)))
        return g.point(pos,c,rand(.73,1.14),sign,t)
      })
      if(prev)g.join(prev,row)
      prev=row
    }
    if(!level)g.stem(start.clone().add(polar(a,-.062*size)),start.clone().add(polar(a,-.018*size)),.001,.00063,c)
  }
  return g.geometry()
}

function twig(rand){
  const p=parts(), wood=new T.Color(0x69492f)
  let last=V(0,.009,-.093)
  for(let i=1;i<=5;i++){
    const tip=V(rand(-.022,.022),rand(.005,.019),-.093+i*.047)
    p.stem(last,tip,.008-i*.001,.007-i*.001,wood,5)
    if(i===2||i===4)p.stem(tip,tip.clone().add(V(i===2?.066:-.039,.017,.055)),.003,.0014,wood)
    last=tip
  }
  return p.geometry()
}

function stone(){
  // Distort the solid before computing normals, to avoid regular facets.
  const p=new T.IcosahedronGeometry(1,2)
  const position=p.attributes.position
  const colors=[]
  for(let i=0;i<position.count;i++){
    const v=V().fromBufferAttribute(position,i)
    const f=1+.141*Math.sin(5*v.x-2*v.y)*Math.cos(6*v.z+3*v.y)
    position.setXYZ(i,.05*v.x*f,.033*v.y*f,.071*v.z*f)
    const s=(.47+v.y*.24)*f
    colors.push(s,s*.89,s*.73)
  }
  p.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  p.computeVertexNormals()
  return p
}

// A low Polytrichum cushion with a dark base and clusters of shoots.
// The moss around the fruiting bodies is only visible at ground level.
function moss(rand){
  const g=parts()
  const size=.033
  const surface=(x,z)=>.007-.012*((x/size)**2+(z/size)**2)+.0014*Math.sin(304*x)*Math.cos(260*z)
  const clump=new T.Color(0x556128)
  let prev
  for(let i=0;i<=6;i++){
    const row=[]
    for(let j=0;j<=6;j++){
      const x=(i/3-1)*size,z=(j/3-1)*size,h=surface(x,z)
      row.push(g.point(V(x,h,z),clump,rand(.49,.9)+h*24))
    }
    if(prev)g.join(row,prev)
    prev=row
  }
  for(let i=0;i<72;i++){
    const a=i*2.39
    const x=Math.sin(a)*size*Math.sqrt(i/72),z=Math.cos(a)*size*Math.sqrt(i/72)
    const root=V(x,surface(x,z)-.002,z)
    const length=rand(.003,.007),c=shade(i%4?0x85912e:0x8f7425,rand(.32,1.15))
    for(let j=0;j<4;j++){
      const angle=a+j*1.57
      const tip=root.clone().add(polar(angle,.004,length))
      const side=polar(angle+1.57,.00088)
      const foot=[-1,1].map(k=>g.point(root.clone().addScaledVector(side,k),c,.27))
      const end=g.point(tip,c,1.25)
      g.join(foot,[end,end])
    }
  }
  for(let i=0;i<2;i++){
    const foot=polar(i*3.1,.012,.009)
    const capsule=foot.clone().add(polar(i*3.1,.005,rand(.013,.022)))
    g.stem(foot,capsule,.00038,.00018,new T.Color(0x975126),3)
    g.stem(capsule,capsule.clone().add(V(.002,.002)),.00085,.00055,new T.Color(0xab7939),4)
  }
  return g.geometry()
}

function aoMaterial(){
  const mat=new T.MeshBasicMaterial({color:0x180f01,transparent:true,depthWrite:false,opacity:.61})
  mat.onBeforeCompile=s=>{
    s.vertexShader='varying vec2 disc;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      disc=uv*2.-1.;
    `)
    s.fragmentShader='varying vec2 disc;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      diffuseColor.a*=pow(max(0.,1.-dot(disc,disc)),3.);
      #include <opaque_fragment>
    `)
  }
  return mat
}

export function understory(parent,{ground,clear,path,materials={}}){
  let seed=0x765842ac
  const rand=(lo=0,hi=1)=>{
    seed=(Math.imul(1664525,seed)+1013904223)>>>0
    return lo+(hi-lo)*seed/4294967296
  }
  const group=new T.Group()
  group.name='Травы и подлесок у землянки'
  group.userData.foliage=true
  parent.add(group)
  const clock={value:0}, leaves=leafMaterial(clock), bolete=boleteMaterial()
  const aggregate=new T.MeshStandardMaterial({map:materials.stone||null,vertexColors:true,roughness:.95})
  const base=new T.Object3D()
  const casts=[], normal=V(), inclination=new T.Quaternion()
  function place(x,z,k,slope,offset){
    base.position.set(x,ground(x,z)+offset,z)
    base.scale.setScalar(k)
    base.rotation.set(0,rand(0,circle),0)
    if(slope){
      const eps=.035
      normal.set(ground(x-eps,z)-ground(x+eps,z),eps*2,ground(x,z-eps)-ground(x,z+eps)).normalize()
      base.quaternion.premultiply(inclination.setFromUnitVectors(up,normal))
    }
    base.updateMatrix()
    return base.matrix
  }
  // A transform is shared between levels so a plant doesn't move at the
  // transition. Use the same world coordinates during the static shadow pass.
  const cellWidth=2, stride=20
  function species(name,build,material,distances,cast,ao=0,slope=false,offset=0){
    const geometries=distances.map((_,level)=>build(rand,level))
    const cells=new Map()
    casts.push({name,geometries,cells,distances,material,cast})
    return function add(x,z,k=1,tint=1){
      // Leave the eye line and whiskers clear in the ground-level portrait.
      if(material===leaves){
        const d=Math.min(Math.hypot(x-.34,z-.64), Math.hypot(x-.69,z-.88))
        if(d<.93)k*=.09+.91*T.MathUtils.smoothstep(d,.38,.9)
      }
      const matrix=place(x,z,k,slope,offset)
      const i=Math.floor(x/cellWidth),j=Math.floor(z/cellWidth),key=i*1024+j
      let cell=cells.get(key)
      if(!cell){
        cell={bounds:new T.Box3(),samples:[],scale:0}
        cells.set(key,cell)
      }
      cell.bounds.expandByPoint(base.position)
      cell.scale=Math.max(cell.scale,k)
      matrix.toArray(cell.samples,cell.samples.length)
      cell.samples.push(tint,tint*rand(.95,1.03),tint*rand(.83,1.1),k)
      if(ao)shadow(x,z,k*ao)
    }
  }
  const shadow=species('Контактные тени',()=>new T.PlaneGeometry(2,2).rotateX(-Math.PI/2),
    aoMaterial(),[5],false,0,true,.0026)
  const grass=species('Осоки',sedge,leaves,[2.1,5.7,12],false)
  const fronds=species('Щитовник',fern,leaves,[2.86,10.4],true,.18)
  const shrubs=species('Ежевика',bramble,leaves,[3.1,12],true,.21)
  const oxalis=species('Кислица',sorrel,leaves,[1.46,4.65],false,.081)
  const flowers=species('Кислица в цвету',(r,l)=>sorrel(r,l,true),leaves,[2,4.3],false,.073)
  const oak=species('Дубовый опад',litter,leaves,[1.72,5.6],false,0,true)
  const twigs=species('Хворост',twig,leaves,[4.3],false,0,true)
  const rocks=species('Галька',stone,aggregate,[5],false,.107,true)
  const caps=Array.from({length:4},(_,i)=>species('Белый гриб',r=>boletus(r,i),bolete,[6],true,.091))

  const mx=1.44,mz=1.54
  const my=ground(mx,mz)
  const mushroomView=[mx+.056,my+.167,mz+.558,mx-.006,my+.071,mz]
  caps[0](mx,mz,1.16)
  caps[1](mx-.131,mz+.087,.72)
  caps[2](mx+.124,mz+.058,.57)
  caps[3](mx+.152,mz-.116,.88)
  caps[0](mx-.194,mz+.043,.39)
  fronds(mx-.287,mz-.234,.75)
  fronds(mx+.26,mz-.21,.67)
  flowers(mx-.188,mz-.053,1.02)
  oxalis(mx+.207,mz+.079,.84)
  oxalis(mx-.076,mz+.135,.54)
  flowers(mx+.246,mz+.044,1.01)
  for(let j=0;j<300;j++){
    const x=rand(-.53,.53),z=rand(-.48,.55)
    if(x*x+z*z>.29)continue
    if(z<-.18||Math.abs(x)>.21||z>.466){
      const k=rand(.6,1.28)*(z>.38&&Math.abs(x)<.165?.24:1)
      ;(j%3?grass:j%5?oxalis:oak)(mx+x,mz+z,k)
    }else if(j%3===0&&x*x+z*z>.011){
      ;[twigs,oak,rocks,grass][j%4](mx+x,mz+z,rand(.16,.42))
    }
  }

  // Use open texture at the centre of the path. Plant communities follow
  // the edge of the trail, with irregular colonies and occasional gaps.
  const patch=(x,z)=>.5+.2*Math.sin(.91*x+2.38*z)+.17*Math.sin(4.13*x-2.16*z)+.13*Math.cos(4.9*z+1.55*x)
  for(let j=0;j<39000;j++){
    const x=rand(-19,19),z=rand(-16,25)
    if(!clear(x,z,.014))continue
    const s=patch(x,z)
    if(rand()>.39+s)continue
    const d=path(x,z)
    const k=rand(.47,1.44)*(.68+s*.58)*Math.min(1,.5+2*d)
    grass(x,z,k)
    if(j%18===0&&d>.13)fronds(x,z,rand(.54,1.17)*(.71+.56*s),rand(.72,1.16))
    if(j%34===0&&d>.20)shrubs(x,z,rand(.71,1.48)*(.58+.78*s),rand(.75,1.14))
    if(j%7===0&&Math.abs(x)<15&&z<22){
      for(let n=0;n<3;n++){
        const dx=x+rand(-.12,.12),dz=z+rand(-.12,.12)
        ;(j%9===0&&n===0?flowers:oxalis)(dx,dz,rand(.54,1.18),rand(.74,1.15))
      }
    }
  }
  for(let j=0;j<9500;j++){
    const x=rand(-15,16),z=rand(-12,22)
    if(Math.hypot(x-mx,z-mz)<.53||(Math.abs(x)<.6&&z<.38&&z>-.33))continue
    const s=patch(x,z)
    if(j%8===0)twigs(x,z,rand(.28,1.2))
    else if(j%4===0)rocks(x,z,rand(.24,1.2))
    else if(rand()<.39+s)oak(x,z,rand(.45,1.32),rand(.62,1.25))
  }
  // Add a local, fine-grained population beside the threshold where ground
  // level close-ups reveal the transitions to both the bank and path.
  for(let j=0;j<820;j++){
    const x=rand(-1.98,2.07),z=rand(.02,2.55)
    if(Math.hypot(x-mx,z-mz)<.5||Math.hypot(x+.53,z-1.15)<.21||Math.abs(x)<.58&&z<.36)continue
    if(clear(x,z,.006)){
      ;(j%13===0?flowers:j%4?grass:oxalis)(x,z,rand(.32,.87))
    }else if(j%4===0){
      ;[rocks,oak,twigs][j%3](x,z,rand(.19,.72))
    }
  }
  for(const [x,z] of [[-.89,.58],[.89,.46],[1.13,2.26],[-1.18,1.85],[-1.13,.43]]){
    fronds(x,z,rand(.75,1))
    flowers(x+.08,z+.13)
  }
  const cushions=species('Кукушкин лён',moss,leaves,[1.83],false,.039,true)
  for(let i=0;i<43;i++){
    const x=rand(-.224,.23),z=rand(-.116,.23)
    if(Math.hypot(x,z)<.045||Math.hypot(x-.124,z-.058)<.03||Math.hypot(x+.131,z-.087)<.032)continue
    cushions(mx+x,mz+z,rand(.53,1.23),rand(.6,1.1))
  }
  for(let i=0;i<18;i++){
    const x=rand(-.15,.17),z=rand(.098,.24)
    if(i%3===0)grass(mx+x,mz+z,rand(.13,.23))
    else if(i%2)oak(mx+x,mz+z,rand(.36,.76),rand(.47,1))
    else twigs(mx+x,mz+z,rand(.28,.62))
  }
  for(let i=0;i<10;i++){
    const a=circle*i/10
    cushions(mx+Math.sin(a)*.053,mz+Math.cos(a)*.047,rand(.48,.86),rand(.58,.84))
  }
  oxalis(mx+.089,mz+.119,.51,.85)
  flowers(mx-.115,mz+.142,.58,.95)
  // The contact beneath the caps is wide enough to cross multiple terrain
  // facets. Conform this shadow to the local slope instead of flattening it.
  for(const [x,z,r] of [[mx,mz,.129],[mx-.131,mz+.087,.086],[mx+.124,mz+.058,.066],
    [mx+.152,mz-.116,.095],[mx-.194,mz+.043,.046]]){
    shadow(x,z,r*.76)
    shadow(x,z,r)
  }
  // Lift radial contact shadows just off the terrain. A tiny polygon offset
  // keeps them stable even when the near plane changes for macro views.
  casts[0].material.polygonOffset=true
  casts[0].material.polygonOffsetFactor=-1
  casts[0].material.polygonOffsetUnits=-2

  for(const entry of casts){
    const {name,geometries,material,cast}=entry
    const cells=[...entry.cells.values()]
    entry.cells=cells
    entry.radii=geometries.map(g=>{
      g.computeBoundingSphere()
      return g.boundingSphere.radius+g.boundingSphere.center.length()
    })
    const reach=Math.max(...entry.radii)
    for(const c of cells){
      c.samples=new Float32Array(c.samples)
      c.bounds=c.bounds.getBoundingSphere(new T.Sphere())
      c.bounds.radius+=reach*c.scale+.68
    }
    const sizes=cells.map(c=>c.samples.length/stride).sort((a,b)=>b-a)
    entry.batches=geometries.map((g,i)=>{
      // Even at a cell corner, all visited cells fit in the distance disc
      // expanded by one cell diagonal. Budget for the densest such tiles.
      const capacity=Math.ceil(Math.PI*(entry.distances[i]/cellWidth+Math.SQRT2)**2)
      const count=sizes.slice(0,capacity).reduce((a,b)=>a+b,0)
      const mesh=new T.InstancedMesh(g,material,count)
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(3*count),3).setUsage(T.DynamicDrawUsage)
      mesh.name=name
      mesh.castShadow=cast
      mesh.receiveShadow=true
      mesh.frustumCulled=false
      mesh.userData.foliage=true
      mesh.count=0
      mesh.visible=false
      group.add(mesh)
      return mesh
    })
    entry.limits=entry.distances.map(d=>d*d)
  }

  const frustum=new T.Frustum(), pv=new T.Matrix4(), bounds=new T.Sphere()
  const at=V(0,1000),rotation=new T.Quaternion()
  let aspect=0, fov=0
  function update(t,camera){
    clock.value=t
    const bake=!camera||camera.isOrthographicCamera
    if(!bake){
      if(at.distanceToSquared(camera.position)<.0025&&rotation.angleTo(camera.quaternion)<.02&&aspect===camera.aspect&&fov===camera.fov)return
      aspect=camera.aspect
      fov=camera.fov
      at.copy(camera.position)
      rotation.copy(camera.quaternion)
      camera.updateMatrixWorld()
      frustum.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    }else at.set(0,.8,1.6)
    for(const {cells,batches,limits,distances,cast,radii} of casts){
      for(const m of batches)m.count=0
      if(cast||!bake)for(const cell of cells){
        const r=cell.bounds.radius+distances[distances.length-1]
        if(at.distanceToSquared(cell.bounds.center)>r*r)continue
        if(!bake&&!frustum.intersectsSphere(cell.bounds))continue
        const row=cell.samples
        for(let i=0;i<row.length;i+=stride){
          bounds.center.fromArray(row,i+12)
          const d2=at.distanceToSquared(bounds.center)
          if(bake&&d2>51)continue
          let level=0
          while(level<limits.length&&d2>limits[level])level++
          if(level===limits.length)continue
          if(!bake){
            bounds.radius=radii[level]*row[i+19]+.16+.026*Math.sqrt(d2)
            if(!frustum.intersectsSphere(bounds))continue
          }
          const batch=batches[level],n=batch.count++
          for(let j=0;j<16;j++)batch.instanceMatrix.array[16*n+j]=row[i+j]
          for(let j=0;j<3;j++)batch.instanceColor.array[3*n+j]=row[i+16+j]
        }
      }
      for(const m of batches){
        m.visible=m.count>0
        if(!m.visible)continue
        for(const a of [m.instanceMatrix,m.instanceColor]){
          a.clearUpdateRanges()
          a.addUpdateRange(0,m.count*a.itemSize)
          a.needsUpdate=true
        }
      }
    }
    if(bake)aspect=0
  }
  update(0)
  return {update,mushroomView}
}

// Also used by the streaming forest floor in the full atlas.
export {leafMaterial,sedge,fern,bramble,sorrel,litter,twig,stone,boletus,boleteMaterial}
