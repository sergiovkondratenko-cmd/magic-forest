// The flower head and its pollen-bearing tip share the two local heights
// used by meadowPaths. All geometry is reused by species and distance.
import * as T from 'three'

const {sin,cos,PI,sqrt,abs,max}=Math,tau=PI*2
const palettes={
 poppy:['#4d212a','#c82d22','#f25c43','#351f2b','#788244'],
 cream:['#dac27a','#f6eac9','#fffef0','#c58217','#ffd156'],
 blue: ['#40367e','#4548c1','#8293fe','#2d2850','#7f61bf'],
 sun:  ['#a64c13','#ec9717','#ffd842','#663019','#ac6020']
}

export function wildflower(species,tier,random,compact=false){
 const p=[],colors=[],indices=[],coord=[]
 const near=tier===0,poppy=species==='poppy',daisy=species==='cream',blue=species==='blue'
 const [base,petal,lip,disc,pollen]=palettes[species].map(c=>new T.Color(c))
 const greens=['#405c27','#618037','#839b48','#a4b75c'].map(c=>new T.Color(c))
 function vertex(x,y,z,c,k=1,u=0,v=0,part=0){
  p.push(x,y,z)
  colors.push(c.r*k,c.g*k,c.b*k)
  if(near)coord.push(u,v,part)
  return p.length/3-1
 }
 const quad=(a,b,c,d)=>indices.push(a,b,c,a,c,d)
 function finish(){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  if(near)g.setAttribute('venation',new T.Float32BufferAttribute(coord,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
 }
 // The head leans away from the bend in the stem. The asymmetric tilt
 // follows each instance's yaw, including in the middle and far tiers.
 const tilt=poppy?.234:daisy?-.21:blue?.22:-.29
 const head=(x,y,z,c,...detail)=>vertex(.26+x,1.84+y+tilt*x+.064*z,z,c,...detail)
 function ray(a,r,w,y,c,...detail){
  return head(r*cos(a)-w*sin(a),y,r*sin(a)+w*cos(a),c,...detail)
 }
 if(tier===2){
  const top=head(0,.134,0,petal,.79)
  const ring=[]
  for(let j=0;j<8;j++)ring.push(ray(tau*j/8,j%2?.574:.446,0,.055*sin(2*j),petal))
  for(let j=0;j<8;j++)indices.push(top,ring[(j+1)%8],ring[j])
  return finish()
 }
 const stalk=t=>[.26*t-.142*sin(PI*t),-.19+2.03*t,.098*sin(PI*2*t)]
 if(!near){
  // At several metres keep the individual rays and a shaded seed head.
  for(const a of [0,PI/2]){
   const side=(t,s)=>{const [x,y,z]=stalk(t);return vertex(x+s*.04*cos(a),y,z+s*.04*sin(a),greens[1])}
   quad(side(0,-1),side(0,1),side(1,1),side(1,-1))
  }
  const center=head(0,0,0,base),n=poppy?5:blue?7:daisy?12:9
  for(let j=0;j<n;j++){
   const a=j*tau/n,w=poppy?.31:blue?.16:daisy?.088:.139
   const y=(poppy?.136:blue?.113:.017)+.059*cos(j*4)
   const point=(r,d,h)=>ray(a,r,w*d,h,d?petal:lip,.93+.14*d)
   quad(center,point(.39,1,y),point(.59,0,y-.02),point(.39,-1,y))
  }
  const crown=head(0,.17,0,pollen)
  const ring=Array.from({length:7},(_,i)=>ray(i*tau/7,.164,0,.057,disc))
  for(let j=0;j<7;j++)indices.push(crown,ring[(j+1)%7],ring[j])
  for(let j=0;j<3;j++){
   const [x,y,z]=stalk(.27+j*.17),a=2.4*j
   const leaf=(r,d,h)=>vertex(x+r*cos(a)-d*sin(a),y+h,z+r*sin(a)+d*cos(a),greens[2])
   quad(leaf(0,0,0),leaf(.38,.139,.20),leaf(.79,0,.32),leaf(.36,-.13,.18))
  }
  return finish()
 }

 // A continuous taper with alternating narrow leaves. Their ridges and
 // folds are modelled, secondary veins run over the same curved surface.
 let previous
 for(let j=0;j<=7;j++){
  const t=j/7,[x,y,z]=stalk(t),radius=.039-.019*t
  const ring=Array.from({length:6},(_,i)=>{
   const a=i*tau/6
   return vertex(x+radius*cos(a),y,z+radius*sin(a),greens[1],(.53+t*.62)*(1+.26*cos(a)))
  })
  if(previous)for(let i=0;i<6;i++)quad(previous[i],ring[i],ring[(i+1)%6],previous[(i+1)%6])
  previous=ring
 }
 const segments=compact?4:6
 for(let i=0;i<5;i++){
  const t=.16+.117*i,[x,y,z]=stalk(t),a=i*2.4+.19
  const length=(.79+random()*.35)*(1-.49*t),rise=.23+random()*.24
  let prev
  for(let j=0;j<=segments;j++){
   const f=j/segments,span=Math.pow(max(0,sin(PI*f)),.78)
   const r=f*length,width=span*length*(blue?.103:poppy?.227:.171)*(poppy&&j%2?.59:1)
   const row=[]
   const end=j===0||j===segments
   for(const s of end?[0]:[-1,0,1]){
    const side=s*width+.065*sin(5*f)
    row.push(vertex(x+r*cos(a)-side*sin(a),y+rise*f+.166*span-width*(.31*abs(s)+.25*s*sin(6*f+i)),
     z+r*sin(a)+side*cos(a),greens[i%3?1:2],(.53+.68*f)*(s?.97:1.19),s,f,1))
   }
   if(end)row.push(row[0],row[0])
   if(prev)for(let l=0;l<2;l++){
    if(j>1)indices.push(prev[l],prev[l+1],row[l])
    if(j<segments)indices.push(row[l],prev[l+1],row[l+1])
   }
   prev=row
  }
 }
 // A green calyx under the petals closes the joint to the peduncle.
 const underside=head(0,-.115,0,greens[0])
 for(let i=0;i<9;i++){
  const a=tau*i/9
  quad(underside,ray(a,.11,-.049,-.048,greens[1]),ray(a,.234,0,-.036,greens[2]),
   ray(a,.11,.049,-.048,greens[1]))
 }
 const n=poppy?4:daisy?16:blue?11:12
 const strips=compact?3:poppy?6:4,across=poppy?8:blue?6:compact?2:4
 for(let i=0;i<n;i++){
  const a=tau*i/n+.052*(random()-.5),reach=.514+.086*random()
  const roll=(random()-.5)*.34,lift=(random()-.5)*.131
  let prev
  for(let j=0;j<=strips;j++){
   const t=j/strips
   const span=(poppy?.38:blue?.133:daisy?.071:.121)*(.056+Math.pow(sin(t*(poppy?2.09:blue?1.48:2.59)),.89))
   const tone=base.clone().lerp(petal,T.MathUtils.smoothstep(t,.047,.48)).lerp(lip,t*t)
   const row=[]
   for(let k=0;k<=across;k++){
    const u=2*k/across-1
    const serration=blue&&k%2?.082:0
    const shorten=poppy?.114:blue?.049:.044
    const tip=(shorten*u*u+serration)*(t**4)
    const r=.052+(reach-.052)*t-tip
    const side=u*span+.021*sin(a*4+t*3)*t
    const ripples=sin(u*11+t*3+i)
    const cup=poppy?.11*t*t+.044*u*u*t+.023*ripples*t:blue?.158*t*t+.02*ripples*t:
     .096*sin(PI*t)-.043*t+.021*u*u*t
    const height=cup+lift*t+roll*side+.016*(i%2)
    row.push(ray(a,r,side,height,tone,.82+.21*t+.087*ripples,u,t,2))
   }
   if(prev)for(let k=0;k<across;k++)quad(prev[k],prev[k+1],row[k+1],row[k])
   prev=row
  }
 }
 // Domed central disc and a spiral of florets with pollen on their tips.
 const radius=blue?.123:poppy?.126:.158
 const cap=head(0,.17,0,pollen)
 let rim
 for(let j=1;j<=3;j++){
  const q=j*PI/6
  const row=Array.from({length:14},(_,k)=>ray(k*tau/14,radius*sin(q),0,.035+.135*cos(q),j===1?pollen:disc))
  for(let k=0;k<14;k++){
   const b=(k+1)%14
   if(rim)quad(rim[k],rim[b],row[b],row[k])
   else indices.push(cap,row[b],row[k])
  }
  rim=row
 }
 const florets=compact?13:27
 for(let i=0;i<florets;i++){
  const a=i*2.399963,t=sqrt(i/florets),r=radius*t
  const h=.035+.135*sqrt(1-t*t)
  const tip=ray(a,r+.009,0,h+.013+random()*.017,poppy&&i>7?disc:pollen,.86+random()*.46)
  const b=ray(a,r-.026,0,h-.006,disc),l=ray(a,r+.012,.016,h-.022,disc),d=ray(a,r+.012,-.016,h-.022,disc)
  indices.push(tip,l,d,tip,d,b,tip,b,l)
 }
 return finish()
}

// Use the surface coordinates of each leaf and ray so the finer veins
// follow its curvature. Fade frequencies above the local pixel density.
export function flowerMaterial(){
 const material=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
 material.onBeforeCompile=s=>{
  const header='varying vec3 vBlade; varying float vHoney;\n'
  s.vertexShader=header+'attribute vec3 venation;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   vBlade=venation;
   vHoney=fract(dot(instanceMatrix[3].xz,vec2(.61,.48)));
  `)
  s.fragmentShader=header+s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 blade=vBlade.xy;
   float width=abs(blade.x);
   float fade=1.-smoothstep(.04,.23,length(fwidth(blade)));
   float leafVeins=1.-smoothstep(.006,.031,abs(fract(7.*(blade.y-.19*width))-.5));
   float centerVein=1.-smoothstep(.019,.078,width);
   float fibre=sin(36.*blade.x+1.3*sin(9.*blade.y+8.*blade.x));
   if(vBlade.z>1.5){
    diffuseColor.rgb*=vec3(1.03,.86+.29*vHoney,.85+.27*vHoney);
    diffuseColor.rgb*=1.+fade*(.058*fibre-.105*centerVein+.06*cos(15.*blade.x));
   }else if(vBlade.z>.5){
    diffuseColor.rgb*=1.+fade*(.53*centerVein+.26*leafVeins+.044*fibre);
   }
  `).replace('#include <opaque_fragment>',`
   outgoingLight+=reflectedLight.indirectDiffuse*(vBlade.z>1.5?.28:.09);
   #include <opaque_fragment>`)
 }
 return material
}
