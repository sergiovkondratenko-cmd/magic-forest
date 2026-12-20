// Tapered anatomical sections, with a shared directional undercoat and
// short guard hairs following the surface away from the crown.
import * as T from 'three'
const {PI,sin,cos,min,max,abs,exp,sqrt}=Math
const tau=2*PI
const clamp=x=>max(0,min(1,x))
export function undercoat(rnd){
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
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <normal_fragment_begin>',T.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;',''))
      .replace('#include <map_fragment>',`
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
  const p=[],tones=[],indices=[],uv=[],normals=[]
  const vertex=(point,tone,u,v,n)=>{
    p.push(...point)
    normals.push(n.x,n.y,n.z)
    tones.push(...tone)
    uv.push(u,v)
    return p.length/3-1
  }
  // Smooth the profile before placing the hairs. Compute normals from
  // actual derivatives, including both the depth offset and ear folds.
  const rings=(sections.length-1)*(isLimb?2:3)
  function sample(t,a){
    const pos=t*(sections.length-1),i=min(sections.length-2,Math.floor(pos)),f=pos-i
    function curve(j){
      const A=sections[max(0,i-1)][j],B=sections[i][j]
      const C=sections[i+1][j],D=sections[min(i+2,sections.length-1)][j]
      const b=C-A,c=2*A-5*B+4*C-D,d=3*(B-C)+D-A
      return [B+.5*f*(b+f*(c+f*d)),.5*(b+f*(2*c+3*f*d))]
    }
    const [h,dh]=curve(0),[w,dw]=curve(1),[z,dz]=curve(2),[d,dd]=curve(3)
    const u=sin(a),v=cos(a),x=w*u,front=max(0,v)
    const cup=isEar?front**5*sin(t*PI)*.164:0
    const bend=isEar?front**4*5*u*sin(t*PI)*.164:0
    const dip=isEar?front**5*cos(t*PI)*.164*PI/(sections.length-1):0
    const point=[x,h,z+d*v-cup]
    const norm=new T.Vector3(w*v,0,-d*u+bend)
      .cross(new T.Vector3(dw*u,dh,dz+dd*v-dip)).normalize()
    const variation=.067*sin(13*a+5*t)*cos(31*t+a)+.057*sin(21*a-7*t)+.07*(rnd()-.5)
    let cream=0,pink=0,k=1+variation
    if(isLimb){
      k*=1-.18*max(0,-v)
    }else if(isEar){
      const inner=clamp((v-.54)*4)*clamp(h*4-.95)*clamp((1.98-h)*7)
      const veins=sin(49*a+3*h+sin(5*h+8*a))
      pink=inner
      cream=clamp(1-abs(v-.6)*5)*.94
      k*=1-.95*clamp((h-1.54+variation*.31)*2.92)*(1-.49*inner)
      k*=1-inner*(.39*clamp((.96-h)*1.5)+.157*max(0,veins)**8)
    }else if(isFace){
      const eye=exp(-((v-.605)**2*86+(h-.103)**2*84))
      const brow=exp(-((v-.611)**2*29+(h-.255)**2*116))
      const ring=exp(-((Math.hypot((v-.602)/.205,(h-.102)/.154)-1)**2)*9)
      const jaw=clamp((-h-.108)*7)*clamp(v*1.67)
      const blaze=clamp((v-.95)*17)*clamp((.38-h)*4)
      cream=clamp(.62*brow+.67*ring+.93*jaw+.48*blaze)
      k*=1-.85*eye-.22*max(0,-v)-.21*clamp(1-abs(h+.13)*6)*max(0,.75-v)
      k*=1-.36*clamp((h-.31)*3.8)*(1-.38*front)
    }else{
      cream=clamp((v-.64+variation*.28)*3.74)
      k*=1-.52*max(0,-v)-.46*clamp(1-h)-.26*clamp((h-1.91)*2)
    }
    if(indoors)k*=.61+.39*norm.y+.27*norm.z-.27*norm.x
    const tone=[1+.88*cream+.47*pink,1+1.82*cream-.12*pink,1+3.96*cream+.35*pink]
      .map((q,j)=>q*max(.12,k)*(indoors?[1.15,1,.83][j]:1))
    const U=(a/tau)*(isEar?2:isFace?5:6)+.04*sin(3*t+4*a)
    return {point,norm,tone,U,V:h*(isEar?.72:1),cream,pink}
  }
  for(let i=0;i<=rings;i++)for(let j=0;j<=columns;j++){
    const {point,tone,U,V,norm}=sample(i/rings,tau*j/columns)
    const u=vertex(point,tone,U,V,norm)
    if(i&&j)indices.push(u-columns-2,u-columns-1,u,u-columns-2,u,u-1)
  }
  for(const [k,s] of [[0,0],[rings,sections.length-1]]){
    const [h,,z]=sections[s],id=vertex([0,h,z],[.53,.51,.49],.5,h,new T.Vector3(0,k?1:-1,0))
    for(let j=0;j<columns;j++){
      const a=k*(columns+1)+j
      indices.push(id,a+(k?0:1),a+(k?1:0))
    }
  }
  const shell=indices.length
  const flow=new T.Vector3(),side=new T.Vector3(),base=new T.Vector3()
  for(let i=0;i<fibres;i++){
    const t=.025+.95*rnd(),a=tau*rnd()
    const {point:[x,h,z],norm,tone,U,V,cream,pink}=sample(t,a)
    const w=(.002+.0047*rnd())*(isEar?.48:isFace?.81:1)
    const eye=isFace?exp(-((cos(a)-.605)**2*37+(h-.103)**2*46)):0
    const d=(.056+.08*rnd())*(isEar?.4:isFace?.68*(1-.85*eye):1)*(1-.79*pink)
    // The cheek fibres sweep round the orbit towards the nape. Ear
    // fringes grow upwards, the chest fur parts at the breastbone.
    flow.set(.5*x,isFace?h*.85-.19:isEar?1:-1,isFace?-1:isEar?-.23:-.58)
    flow.addScaledVector(norm,-flow.dot(norm)).normalize()
    side.crossVectors(flow,norm).normalize()
    flow.addScaledVector(side,.43*(rnd()-.5)).addScaledVector(norm,.23+.34*rnd()).normalize()
    side.addScaledVector(norm,rnd()-.5).multiplyScalar(w)
    const gain=.44+.86*rnd(),color=tone.map(k=>k*gain)
    const agouti=rnd()<.43*(1-cream)*(1-pink)&&!isLimb
    const tip=agouti?.21:1.42
    const id=vertex(base.set(x,h,z).sub(side).toArray(),color,U,V,norm)
    vertex(base.addScaledVector(side,2).toArray(),color,U+.009,V,norm)
    vertex(base.set(x,h,z).addScaledVector(flow,d).toArray(),color.map(k=>k*tip),U+.005,V-.036,norm)
    indices.push(id,id+1,id+2)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('color',new T.Float32BufferAttribute(tones,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(indices)
  g.userData.shell=shell
  return g
}

export const shortFur=rnd=>skin(limb,19,730,rnd,false)

export function hareCoat(rnd,indoors){
  return {
    limb:skin(limb,14,360,rnd,indoors),
    body:skin(body,38,6050,rnd,indoors),
    face:skin(face,48,7060,rnd,indoors),
    ear:skin(ear,28,1560,rnd,indoors)
  }
}
