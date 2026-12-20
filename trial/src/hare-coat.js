// Tapered anatomical sections, with a shared directional undercoat and
// short guard hairs following the surface away from the crown.
import * as T from 'three'
const {PI,sin,cos,min,max,abs,exp,sqrt}=Math
const tau=2*PI
const clamp=x=>max(0,min(1,x))
function undercoat(rnd){
  const side=256,grain=new Float32Array(side*side),rgba=new Uint8Array(side*side*4)
  for(let i=0;i<side*side*.8;i++){
    const x=rnd()*side,y=rnd()*side,length=4+13*rnd(),gain=rnd()-.5,drift=.39*(rnd()-.5)
    for(let j=0;j<length;j++){
      const u=x+drift*j+.6*sin(.11*y+.09*x+j*.26)
      const a=Math.floor(u),b=(Math.floor(y+j)&255)*side,k=sin(PI*j/length)*gain
      grain[b+(a&255)]+=k*(1-u+a)
      grain[b+((a+1)&255)]+=k*(u-a)
    }
  }
  for(let i=0;i<grain.length;i++){
    const k=255*clamp(.63+.26*grain[i]+.09*(rnd()-.5))
    rgba.set([k,k,k,255],i*4)
  }
  const texture=new T.DataTexture(rgba,side,side)
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.generateMipmaps=true
  texture.magFilter=T.LinearFilter
  texture.minFilter=T.LinearMipmapLinearFilter
  texture.needsUpdate=true
  return texture
}

export function furMaterial(indoors,rnd){
  const map=undercoat(rnd)
  const args={map,vertexColors:true,side:T.DoubleSide}
  const mat=indoors?new T.MeshBasicMaterial(args):new T.MeshStandardMaterial({...args,roughness:.97})
  mat.customProgramCacheKey=()=>indoors?'den-coat':'field-coat'
  mat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      float streak=texture2D(map,vMapUv).r;
      float down=texture2D(map,vec2(vMapUv.x*2.13,vMapUv.y*1.45)).r;
      diffuseColor.rgb*=.15+.89*streak+.49*down;
    `)
  }
  return mat
}

// Each section records [height, half-width, depth-centre, half-depth].
// The forehead tapers into a long muzzle and both ears cup inwards.
const body=[
  [.106,.08,-.45,.18],[.21,.51,-.42,.63],[.47,.746,-.39,.964],
  [.82,.841,-.34,1.12],[1.13,.841,-.24,1.073],[1.45,.745,-.066,.92],
  [1.74,.65,.091,.818],[1.97,.586,.245,.718],[2.22,.52,.383,.59],
  [2.43,.425,.463,.454],[2.59,.08,.5,.08]
]
const face=[
  [-.532,.096,.579,.17],[-.47,.271,.445,.594],[-.39,.405,.391,.772],
  [-.299,.517,.348,.872],[-.176,.57,.30,.945],[-.046,.586,.213,.884],
  [.072,.585,.145,.805],[.212,.55,.072,.745],[.378,.505,.021,.633],
  [.52,.412,-.043,.485],[.637,.281,-.096,.32],[.696,.071,-.11,.084]
]
const limb=Array.from({length:11},(_,i)=>{
  const a=(i+.02)/10.04*PI
  return [-cos(a),sin(a),0,sin(a)]
})
const ear=[
  [0,.096,0,.117],[.19,.113,-.03,.095],[.45,.164,-.047,.105],
  [.83,.222,-.047,.121],[1.23,.261,-.023,.139],[1.49,.248,.023,.145],
  [1.72,.209,.064,.125],[1.91,.134,.079,.095],[2.03,.076,.086,.062],[2.09,.002,.095,.004]
]

function skin(sections,columns,fibres,rnd,indoors){
  const isEar=sections===ear,isFace=sections===face,isLimb=sections===limb
  const p=[],tones=[],indices=[],uv=[]
  const vertex=(point,tone,u,v)=>{
    p.push(...point)
    tones.push(...tone)
    uv.push(u,v)
    return p.length/3-1
  }
  const rings=(sections.length-1)*2
  function sample(t,a){
    const pos=t*(sections.length-1),i=min(sections.length-2,Math.floor(pos)),f=pos-i
    const [h,w,z,d]=sections[i].map((k,j)=>k+f*(sections[i+1][j]-k))
    const u=sin(a),v=cos(a),x=w*u
    const cup=isEar?max(0,v)**5*sin(t*PI)*.14:0
    const point=[x,h,z+d*v-cup]
    const norm=new T.Vector3(d*u,-(sections[i+1][1]-sections[i][1])*d/(sections[i+1][0]-sections[i][0]),w*v).normalize()
    const variation=.096*sin(13*a+5*t)*cos(31*t+a)+.064*sin(21*a-7*t)+.11*(rnd()-.5)
    let cream=0,pink=0,k=1+variation
    if(isLimb){
      k*=1-.18*max(0,-v)
    }else if(isEar){
      const inner=clamp((v-.56)*4)*clamp(h*4-.95)*clamp((1.97-h)*7)
      pink=inner
      cream=clamp(1-abs(v-.61)*5)*.85
      k*=1-.84*clamp((h-1.61)*2.77)*(1-.59*inner)
    }else if(isFace){
      const eye=exp(-((v-.605)**2*91+(h-.103)**2*109))
      const brow=exp(-((v-.611)**2*29+(h-.255)**2*116))
      cream=clamp(.65*brow+.97*clamp((-h-.125)*7)*clamp(v*1.67)+
        .71*clamp((v-.93)*12)*clamp((.45-h)*4))
      k*=1-.74*eye-.28*max(0,-v)-.22*clamp(1-abs(h+.13)*6)*max(0,.75-v)
    }else{
      cream=clamp((v-.65+variation*.25)*3.3)
      k*=1-.35*max(0,-v)-.46*clamp(1-h)-.26*clamp((h-1.91)*2)
    }
    // Warm lamplight in the burrow. Outdoors the moving daylight handles this.
    if(indoors)k*=.56+.41*norm.y+.27*norm.z-.27*norm.x
    const tone=[1+1.13*cream+.27*pink,1+2.13*cream-.11*pink,1+4.15*cream+.13*pink]
      .map((q,j)=>q*max(.16,k)*(indoors?[1.15,1,.83][j]:1))
    const U=(a/tau)*(isEar?1.5:isFace?4:5)+.04*sin(3*t+4*a)
    return {point,norm,tone,U,V:h*(isEar?.72:1)}
  }
  for(let i=0;i<=rings;i++)for(let j=0;j<=columns;j++){
    const {point,tone,U,V}=sample(i/rings,tau*j/columns)
    const u=vertex(point,tone,U,V)
    if(i&&j)indices.push(u-columns-2,u-columns-1,u,u-columns-2,u,u-1)
  }
  // Close the small tips to prevent a visible hole when viewed from overhead.
  for(const [k,s] of [[0,0],[rings,sections.length-1]]){
    const [h,,z]=sections[s],id=vertex([0,h,z],[.53,.51,.49],.5,h)
    for(let j=0;j<columns;j++){
      const a=k*(columns+1)+j
      indices.push(id,a+(k?0:1),a+(k?1:0))
    }
  }
  for(let i=0;i<fibres;i++){
    const t=.035+.93*rnd(),a=tau*rnd()
    const {point:[x,h,z],norm,tone,U,V}=sample(t,a)
    const w=(.005+.011*rnd())*(isEar?.56:1)
    const d=(.054+.084*rnd())*(isEar?.55:isFace?.64:1)
    const gain=.71+.48*rnd(),color=tone.map(k=>k*gain)
    const q=w*cos(a),b=w*sin(a)
    const id=vertex([x-q,h,z+b],color,U,V)
    vertex([x+q,h,z-b],color,U+.009,V)
    vertex([x+.56*d*norm.x,h+(.61*norm.y-(isEar?-.68:.79))*d,z+.56*d*norm.z-.25*d],
      color.map(k=>k*1.18),U+.005,V-.036)
    indices.push(id,id+1,id+2)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('color',new T.Float32BufferAttribute(tones,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

export const shortFur=rnd=>skin(limb,19,730,rnd,false)

export function hareCoat(rnd,indoors){
  return {
    limb:skin(limb,13,155,rnd,indoors),
    body:skin(body,32,1800,rnd,indoors),
    face:skin(face,36,1620,rnd,indoors),
    ear:skin(ear,24,430,rnd,indoors)
  }
}
