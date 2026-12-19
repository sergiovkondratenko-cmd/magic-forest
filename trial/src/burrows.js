// The author’s drawings on pages 3–6 share a simple vocabulary: a recessed
// timber door under a living arch of roots, a bare step and a grass fringe.
// Coordinates local to each dwelling use +Z towards the viewer (map south).
import * as T from 'three'
import {buildRabbitHome} from "./rabbit-home.js"

const {PI,cos,sin,pow,hypot,min,max,sqrt,abs}=Math, tau=2*PI
const mix=(a,b,t)=>a+(b-a)*t
const clamp=t=>max(0,min(1,t))
const fade=t=>clamp(t)**2*(3-2*clamp(t))
const color=hex=>new T.Color(hex)
const along=(a,b,t)=>a.map((v,k)=>mix(v,b[k],t))

// One indexed surface per burrow and a separate pass for flexible foliage.
function patch(c,name,x,y,h,foliage=false){
  const pts=[],tint=[],indices=[]
  function point(v,col,luma=1){
    pts.push(...v)
    tint.push(col.r*luma,col.g*luma,col.b*luma)
    return pts.length/3-1
  }
  function quad(a,b,d,e){indices.push(a,b,d,d,e,a)}
  function band(low,high){
    for(let i=0;i<low.length;i++){
      const j=(i+1)%low.length
      quad(low[i],low[j],high[j],high[i])
    }
  }
  function finish(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pts,3))
    g.setAttribute('color',new T.Float32BufferAttribute(tint,3))
    g.setIndex(indices)
    g.computeVertexNormals()
    const mesh=new T.Mesh(g,new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true}))
    mesh.position.set(x,h,-y)
    mesh.name=name
    mesh.userData.foliage=foliage
    c.group.add(mesh)
  }
  return {point,quad,band,finish,indices}
}

// The leaf is folded along its midrib. Different elevations, directions and
// lengths make overlapping pendulous sprays rather than a clipped hedge.
function leaf(p,a,b,width,angle,tone,bend,shade){
  const [u,v]=[cos(angle)*width,-sin(angle)*width]
  const [x,y,z]=along(a,b,.49)
  const base=p.point(a,tone,.56*shade)
  const left=p.point([x-u,y+bend,z-v],tone,shade*.76)
  const right=p.point([x+u,y+bend,z+v],tone,shade*.89)
  const rib=p.point([x+sin(angle)*width*.21,y+bend+.34*width,z+cos(angle)*width*.21],tone,shade*1.15)
  const tip=p.point(b,tone,shade*1.17)
  p.indices.push(base,rib,left,base,right,rib,rib,tip,left,rib,right,tip)
}

export function buildBurrows(c,views,draw){
  const {add,box,locate,stick,taper,post,aim}=draw
  const rand=c.rng(44290),R=(a,b)=>mix(a,b,rand())
  const pick=a=>a[Math.floor(rand()*a.length)]
  const pebble=new T.SphereGeometry(1,14,10)
  const round=(...args)=>add(pebble,...args)
  const branch=(tone,a,b,r)=>stick(tone,a,b,r,taper)
  const timber=['#71421f','#84502b','#693b20','#916132','#8c582b','#6f4426']
  const leafTones=['#718b28','#6b8623','#5e7a21','#5d8524','#477125','#84a931','#4a6a18'].map(color)

  // Arch sides are continuous branches. The front is made of uneven,
  // individually grained planks. The mole’s handle is on the left.
  function wicket(z,w,h,handle=1){
    const r=w*.5, shoulder=h-r
    round('#301b0d',0,shoulder,z-.16,r*1.14,r*1.15,.25)
    box('#362316',0,shoulder*.5-.05,z-.15,w*1.15,shoulder+.12,.32)
    const planks=['#91592b','#a26833','#93552a','#a56e36','#995d29','#8f5128','#996030']
    const dx=w/planks.length
    for(const [i,tone] of planks.entries()){
      const x=dx*(i+.5)-r
      const top=shoulder+sqrt(r*r-x*x)
      box(tone,x,top/2,z+.08,dx*.946,top,.15)
      for(let k=0;k<4;k++){
        const u=x+dx*R(-.4,.4),v=R(.04,.58)
        const curve=t=>[u+.02*sin(t*7+u),t*top,z+.16]
        const middle=curve(v+.14)
        branch('#754426',curve(v),middle,dx*.021)
        branch('#794526',middle,curve(v+.32),dx*.019)
      }
    }
    const arch=t=>[r*1.02*cos(t),shoulder+r*1.02*sin(t),z+.18]
    for(const sign of [-1,1]){
      const a=sign*r*1.02
      stick('#694024',[a,-.14,z+.18],[a,shoulder,z+.18],w*.076)
    }
    for(let i=0;i<19;i++){
      stick('#70441f',arch(i*PI/19),arch((i+1)*PI/19),w*.072)
    }
    const u=r*handle*.58,v=h*.42
    round('#422415',u,v,z+.16,.11*w,.11*w,.035*w)
    round('#cb8c39',u,v,z+.24,.079*w,.079*w,.078*w)
    round('#edc069',u-.019*w,v+.024*w,z+.24+.07*w,.023*w,.023*w,.012*w)
    box('#7d5832',0,.016,z+.31,w*1.08,.17,.74)
  }

  // Tiny broad-leaf shoots at the edge of a trodden patch. Ground samples
  // are taken at their bases so they still sit on a sloping forest floor.
  function shoots(p,x,y,h,d,n){
    for(let i=0;i<n;i++){
      const a=tau*rand()
      if(abs(sin(a))<.34&&cos(a)>0)continue
      const r=d*R(.8,1.26),u=r*sin(a),v=.89*r*cos(a)
      const b=c.base(x+u,y-v)-h-.06
      const l=R(.39,1.41)
      for(let j=0;j<5;j++){
        const f=j*2.4+a
        leaf(p,[u,b,v],[u+.47*l*sin(f),b+l*R(.39,.79),v+.47*l*cos(f)],l*.096,f,pick(leafTones),l*.14,1)
      }
    }
  }

  // Page 5. Keep both coordinates: the crown originates at #1, the
  // door is tucked into its forward edge at #2, even on independent resize.
  {
    const [x,y]=c.sites[1],[a,b]=c.sites[2]
    const s=c.scale(1),ds=c.scale(2),h=c.base(x,y),base=c.base(a,b)
    const span=y-b,radius=15.4*s,height=18.7*s,doorH=4.63*ds
    const foliage=patch(c,'Большой Куст / листва',x,y,h,true)
    function shell(t,q){
      const v=t*PI/2
      const warp=1+.052*sin(q*7+v)+.042*cos(5*q-2*v)+.027*sin(q*12+t*8)
      const u=radius*sin(v)*sin(q)*warp
      const z=span*sin(v)*cos(q)*(warp*.57+.43)
      const arch=1-fade((abs(x+u-a)-2.35*ds)/(5*s))
      const clearance=(doorH+3.9*ds)*arch*fade((z-span*.55)/(span*.29))
      return [u,3.9*s+max((height-3.9*s)*cos(v),clearance-3.9*s)+.3*s*sin(q*4+10*t),z]
    }
    let last
    const olive=color('#4d7020')
    for(let i=0;i<=16;i++){
      const ring=Array.from({length:80},(_,j)=>{
        const t=i/16
        return foliage.point(shell(t,j*tau/80),olive,(1.17-t*.87)*R(.8,1.05))
      })
      if(last)foliage.band(ring,last)
      last=ring
    }
    // Build up the crown from hanging leaflets in rows of increasing length.
    for(let i=1;i<=16;i++){
      const t=(i-.5)/16, n=Math.ceil(54*sin(t*PI/2))
      for(let j=0;j<n;j++){
        const q=tau*(j+R(0,.92))/n,origin=shell(t+R(-.02,.02),q)
        const shade=R(.80,1.25)*(1.38-.58*t)
        for(let k=-3;k<=3;k++){
          const angle=q+.27*k+R(-.16,.16),l=s*R(1.4,2.24)
          const u=sin(q),v=cos(q), d=.41*s*k,depth=s*R(.32,1.35)
          const A=[origin[0]+d*v+depth*u,origin[1]+s*R(-.06,1.35),origin[2]-d*u+depth*v]
          const k1=t*PI/2
          const B=[A[0]+l*sin(angle)*(.41+cos(k1)),A[1]-l*(.32+sin(k1)),A[2]+l*cos(angle)*(.41+cos(k1))]
          leaf(foliage,A,B,l*.328,angle,pick(leafTones),l*.17,shade)
        }
      }
    }
    // Supporting stems fork and trail over the bank, with a clear opening.
    locate(x,y,h,1)
    for(let i=0;i<20;i++){
      const q=(i+.5)*tau/20
      const p=shell(.85,q)
      const crotch=[.68*p[0],p[1]+s,.61*p[2]]
      const root=[.88*p[0],-2,.81*p[2]]
      branch('#624425',root,crotch,.56*s)
      branch('#755129',crotch,p,.29*s)
      const t=shell(.54,q+.23)
      branch('#825224',crotch,t,.32*s)
    }
    for(const side of [-1,1])for(let j=0;j<5;j++){
      const u=a-x+side*(3.5*ds+j*1.63*s)
      const z=span-1.5*s-j*.53
      const fork=[u,3.9*ds+R(-.35,.68),z+.8*s]
      branch(pick(timber),fork,[u+side*2*s,8.8*ds,z-2],.23*s)
      for(let k=0;k<2;k++){
        const knee=[u+side*R(.2,1.6)*s,1.46*ds,z+(1+k)*s]
        const foot=[knee[0]+R(-.64,1.1)*s,-1,knee[2]+R(.41,2.2)*s]
        branch(pick(timber),knee,fork,.18*s)
        branch(pick(timber),knee,foot,.13*s)
      }
    }
    const earth=patch(c,'Землянка Ежа / откос',a,b,base)
    let ring
    for(let j=0;j<=15;j++){
      const t=j/15
      const band=Array.from({length:64},(_,i)=>{
        const q=tau*i/64,w=1+.037*sin(7*q+t*2)+.014*cos(q*13)
        const u=8.9*(1-.42*t)*w*sin(q)
        const z=min(.33+.25*max(0,abs(u)-1.89),-3.4+7.1*(1-.39*t)*w*cos(q))
        return earth.point([u*ds,(-1+8*t)*ds,z*ds],pick([color('#5b4120'),color('#6a4c24'),color('#7b5c2c')]),.7+.68*t)
      })
      if(ring)earth.band(ring,band)
      ring=band
    }
    earth.finish()
    locate(a,b,base,ds)
    wicket(.5,3.82,4.63)
    for(let i=0;i<34;i++){
      const q=R(-1.34,1.34), u=5.51*sin(q),v=4.1+3*cos(q)
      const start=[a-x+u*ds,base-h+v*ds,span+1.13*ds]
      leaf(foliage,start,[start[0]+.38*ds*sin(q),start[1]-1.39*ds,start[2]+.66*ds],.39*ds,q,pick(leafTones),.28*ds,.89)
    }
    shoots(foliage,x,y,h,radius*1.1,72)
    foliage.finish()
    c.block(x,y,11*s)
    c.block(a,b,4.1*ds)
    c.shadow(x,y,19*s,span*1.19)
    c.shadow(a,b,8.6*ds)
    const hx=a+5.18*ds,hy=b-6.54*ds
    locate(hx,hy,c.base(hx,hy),ds,-1.01)
    hedgehog()
    c.block(hx,hy,.99*ds)
    c.shadow(hx,hy,1.85*ds)
    aim(1,a-4.5*s,b-33*s,a,b+10,base+8.6*s)
    aim(2,a+2.9*ds,b-15.2*ds,a+1.5*ds,b,base+2.8*ds)
  }

  // Fur changes from a dark mantle to a lighter belly. Slender tapered
  // quills stand out along the hedgehog's silhouette and point backwards.
  function eye(x,y,z,r){
    round('#251910',x,y,z,r,r*1.14,r)
    round('#ffefd2',x-r*.14,y+r*.38,z+r*.86,r*.31,r*.32,r*.27)
  }
  function hedgehog(){
    round('#624124',0,1.62,-.16,.95,1.43,.93,[-.06,0,0])
    round('#a17040',0,1.37,.32,.79,1.22,.81)
    round('#b6834b',0,2.58,.41,.74,.69,.82)
    const quill=new T.ConeGeometry(1,1,4)
    for(let j=0;j<264;j++){
      const a=2.39996*j,t=(j+.5)/264,v=2*t-1,r=sqrt(1-v*v)
      const u=sin(a)*r,w=cos(a)*r
      if(w>.15&&v<.81)continue
      const start=[.88*u,1.67+1.42*v,-.14+.91*w]
      const end=[u*1.16,1.48+1.68*v,-.41+w*1.21]
      const delta=new T.Vector3(...end).sub(new T.Vector3(...start))
      const mid=along(start,end,.48)
      const rotation=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),delta.clone().normalize())
      add(quill,pick(['#5c361c','#684022','#734721','#7e5935','#5a3924']),...mid,.104,delta.length(),.11,rotation)
    }
    for(const side of [-1,1]){
      round('#775032',.67*side,2.68,.44,.25,.27,.17,[0,.41*side,0])
      round('#b27956',.70*side,2.7,.51,.16,.18,.14,[0,.41*side,0])
      eye(.477*side,2.66,1,.092)
      round('#946036',.70*side,1.48,.76,.197,.51,.23,[-.45,0,.31*side])
      round('#684831',.50*side,.11,.48,.193,.136,.416)
    }
    branch('#bf8e55',[0,2.41,.85],[0,2.36,1.45],.388)
    round('#c18e56',0,2.37,1.39,.243,.203,.32)
    round('#30241d',0,2.42,1.662,.147,.128,.131)
    round('#c6b29f',-.052,2.463,1.765,.04,.03,.033)
  }
  function rabbit(fur,leaping,tilt){
    const body=[leaping?1.07:1.31,leaping?.42:.1]
    round(fur,0,...body,.87,1.23,.95,[leaping?.96:.19,0,0])
    round('#f0d49e',0,1.38,.55,.669,1.12,.65,[leaping?.85:.31,0,0])
    round('#fff0ca',0,.82,leaping?-.96:-.88,.412,.388,.39)
    const h=leaping?1.89:2.59,z=leaping?1.14:.68
    round(fur,0,h,z,.854,.852,.848)
    for(const side of [-1,1]){
      const q=side*.53
      round(fur,q,.868,-.24,.56,.74,.72,[0,0,side*.255])
      round(fur,q,leaping?.55:.15,leaping?-.77:.38,.31,.194,.73,[leaping?.34:0,side*.17,0])
      round(fur,q,1.48,leaping?1.17:1.06,.256,.268,.536,[leaping?.19:.2+tilt*.8,-side*.26,0])
      const slope=tilt+side*.12+(leaping?.74:0), roll=side*.29
      const y=h+.53+.73*cos(slope),v=z-.13-.72*sin(slope)
      round(fur,q,y,v,.331,1.21,.236,[-slope,0,-roll])
      round('#dd9e7d',q,y,v+.142,.193,.947,.115,[-slope,0,-roll])
      eye(q,h+.046,z+.647,.126)
      round('#f9dda5',.19*side,h-.176,z+.73,.296,.226,.27)
      for(let j=-1;j<=1;j++)
        branch('#ab825a',[.338*side,h-.15+j*.04,z+.87],[.804*side,h-.2+j*.185,z+1.05],.011)
    }
    round('#78513a',0,h-.087,z+.983,.128,.077,.091)
  }

  // Pages 3 and 4. Flaring roots, recessed doorway and grain on the cut.
  // Blend the southern face towards marker 26 so adjusting the stump and
  // the little door separately cannot leave an opening floating in space.
  {
    const [x,y]=c.sites[25],[u,v]=c.sites[26]
    const s=c.scale(25),ds=c.scale(26),h=c.base(x,y),base=c.base(u,v)
    const width=7.84*s,height=max(6.25*s,4.91*ds), r=1.67*ds
    const doorZ=y-v,doorH=4.13*ds
    locate(x,y,h,s)
    // A central cylinder of heartwood closes the stump below its cut face.
    add(post,'#77442a',0,2.02,0,6.14,7.72,6.14)
    const bark=patch(c,'Старый пень / кора и годовые кольца',x,y,h)
    const n=168
    const grain=Array.from({length:n},(_,j)=>{
      const t=j*tau/n
      const split=abs(sin(10*t+.47*sin(t*5)))**.29
      const rib=pow(.5+.5*cos(11*t+sin(t*6)),5)
      const scale=1+.016*sin(5*t)+.023*cos(3*t)+R(-.016,.016)
      return {t,split,rib,scale,tone:color(pick(['#875326','#93602d','#9a652e','#855326','#8a5429']))}
    })
    const cut=grain.map(({scale,t,split})=>{
      const radius=width*scale*(.98+.037*split)
      return [radius*sin(t),height+.05*s*sin(6*t),radius*cos(t)]
    })
    let last
    for(let j=0;j<=19;j++){
      const f=j/19,z=mix(-1.9*s,height,f)
      const ring=grain.map(({t,rib,split,tone},i)=>{
        const root=pow(1-f,2)
        const flare=width*root*(.38+rib*.57)
        const a=t+.035*sin(4*f+t*16)*(1-f)
        const X=cut[i][0]+flare*sin(a),Y=z+(cut[i][1]-height)
        let Z=cut[i][2]+flare*cos(a)
        const alongFront=fade((cos(t)-.56)*3.5)
        const arch=hypot(X-u+x,max(0,Y-(base-h)-doorH+r))
        const recess=1-fade((arch-r)/(.39*ds))
        const control=(1-fade((arch-r)/max(1.75*s,1.03*ds)))*alongFront
        const lip=doorZ+.86*ds+root*2.4*s
        Z=mix(Z,mix(lip,doorZ-.86*ds,recess),control)
        const tint=mix(.42,1.19,f)*(.46+.63*split)*R(.91,1.1)*(1-.55*control*recess)
        return bark.point([X,Y,Z],tone,tint)
      })
      if(last)bark.band(last,ring)
      last=ring
    }
    // Concentric, slightly eccentric rings and a few small radial checks.
    const early=color('#d3994d'), late=color('#ac7133')
    const centre=[-.38*s,height+.055*s,.37*s]
    for(let j=0;j<31;j++){
      const ring=cut.map((p,i)=>{
        const t=grain[i].t,k=clamp((j+.65+sin(2*t+j*.3)*.26)/31)
        const v=along(p,centre,k)
        v[1]+=s*(j%2?.016:-.007)
        const crack=(i===32||i===123)&&j<9
        return bark.point(v,j%2?late:early,crack?.44:R(.91,1.08))
      })
      bark.band(last,ring);last=ring
    }
    const heart=bark.point(centre,late)
    for(let i=0;i<n;i++)bark.indices.push(last[i],last[(i+1)%n],heart)
    bark.finish()
    locate(u,v,base,ds)
    wicket(0,3.34,4.13)
    c.shadow(x,y,12.6*s,11.9*s)
    c.block(x,y,8.54*s)
    c.block(u,v,1.93*ds)
    const foliage=patch(c,'Старый пень / зелень у корней',x,y,h,true)
    shoots(foliage,x,y,h,11.3*s,68)
    foliage.finish()

    // The two pairs and the youngster playing in the background on p. 3.
    // Vary ear pitch, stance and fur colour while keeping the route open.
    const family=[
      [-8.2,12,.79,1.04,'#c59d65',false,.10],
      [-4.4,13.18,.61,-.93,'#ebc789',false,.39],
      [5.7,13.42,.73,-1.12,'#dbac67',false,.17],
      [11.13,7.35,.62,-1.18,'#b88c5c',true,.36],
      [-12.55,3,.52,1.22,'#d9ae6f',true,.28]
    ]
    for(const [dx,dz,size,angle,tone,jump,q] of family){
      const a=x+dx*s,b=y-dz*s
      locate(a,b,c.base(a,b),size*s,angle)
      rabbit(tone,jump,q)
      c.shadow(a,b,1.78*size*s)
      c.block(a,b,1.04*size*s)
    }
    aim(25,x-3*s,y-28*s,x,y-3*s,h+3.95*s)
    aim(26,u+.84*ds,v-11.4*ds,u,v,base+2.2*ds)
  }

  // Page 6. On an uneven earthen bank a velvet-coated mole is looking
  // up from his moss-covered roof. His little timber door opens south.
  {
    const [x,y]=c.sites[27],s=c.scale(27),h=c.base(x,y)
    const moss=patch(c,'Кротовья нора / мох',x,y,h,true)
    const dirt=patch(c,'Кротовья нора / грунт',x,y,h)
    const umber=color('#845324'),green=color('#72922b')
    const pos=(a,t)=>{
      const warp=1+.075*cos(7*a+.38*t)+.043*sin(4*a-2*t)
      const r=(7.5-4.1*t**.55)*warp
      const u=r*sin(a)
      const z=min(3.86+.3*max(0,abs(u)-1.45),r*.90*cos(a))
      return [s*u,s*(-.83+t*5.67+.12*sin(5*a+1.3*t)),s*z]
    }
    let last
    for(let j=0;j<=17;j++){
      const rim=Array.from({length:86},(_,i)=>{
        const a=i*tau/86
        return dirt.point(pos(a,j/17),umber,R(.51,.81)*(.68+j*.029))
      })
      if(last)dirt.band(last,rim)
      last=rim
    }
    const ctr=dirt.point([0,4.7*s,0],umber)
    for(let i=0;i<last.length;i++)dirt.indices.push(ctr,last[i],last[(i+1)%last.length])
    dirt.finish()
    const hillock=(a,t)=>{
      const thickness=.17*s
      if(t>1){
        const p=pos(a,1),q=along(p,[0,4.99*s,0],t-1)
        return [q[0],q[1]+thickness,q[2]]
      }
      const [u,b,z]=pos(a,t)
      return [u+sin(a)*thickness,b+thickness,z+cos(a)*thickness]
    }
    last=null
    for(let j=0;j<=21;j++){
      const rim=Array.from({length:96},(_,i)=>{
        const a=tau*i/96
        const at=max(.46+.23*sin(a*7)+.075*cos(a*13),.75*fade((cos(a)-.8)*6))
        const t=mix(at,2,j/21)
        const [u,b,z]=hillock(a,t)
        return moss.point([u,b+R(.01,.21)*s,z],green,R(.68,1.11)*(.39+.7*min(1,t)))
      })
      if(last)moss.band(last,rim)
      last=rim
    }
    for(let j=0;j<600;j++){
      const a=j*2.4,t=R(cos(a)>.79?.85:.66,1.75)
      const p=hillock(a,t)
      const q=[p[0]+.28*s*sin(a),p[1]+R(.18,.53)*s,p[2]+.28*s*cos(a)]
      leaf(moss,p,q,s*R(.031,.11),a,green,.105*s,R(.58,1.28))
    }
    shoots(moss,x,y,h,7.3*s,58)
    moss.finish()
    locate(x,y,h,s)
    wicket(4.08,2.64,3.09,-1)
    for(let i=0;i<47;i++){
      const a=i*tau/47
      if(cos(a)>.81)continue
      const get=t=>pos(a,t).map((v,k)=>v/s+(k===1?0:.17*(k===0?sin(a):cos(a))))
      const knee=get(.28)
      branch('#65431c',get(.09),knee,R(.15,.27))
      branch('#704820',knee,get(.67),R(.13,.22))
    }
    locate(x-.7*s,y+.28*s,h+5.05*s,s,.93)
    const fur='#42372d',shine='#594936'
    round(fur,0,1.23,0,1.39,1.56,1.24,[-.15,0,0])
    round(shine,0,2.44,.16,1.12,1.35,1.12,[.4,0,0])
    round('#4f4134',0,3.25,.75,1.03,.91,1.11,[-.33,0,0])
    round('#a96842',0,3.49,1.56,.57,.47,.92,[-.51,0,0])
    round('#d08759',0,3.81,2.13,.32,.28,.37,[-.62,0,0])
    round('#643520',0,3.99,2.39,.155,.14,.136)
    for(const sign of [-1,1]){
      eye(.75*sign,3.54,1.39,.129)
      round(fur,1.08*sign,1.98,.64,.39,.46,.89,[.33,.31*-sign,-.25*sign])
      round('#b87c50',.87*sign,1.67,1.27,.36,.244,.38,[.38,.51*-sign,0])
      round('#76513b',.84*sign,.16,.74,.35,.16,.54)
      for(let j=-2;j<=2;j++){
        const f=sign*(.83+j*.123)
        branch('#d7a775',[f,1.61,1.45],[f-.072*sign,1.39,1.76-.04*abs(j)],.061)
        branch('#c39566',[f,.15,1.03],[f,.08,1.42-.04*abs(j)],.066)
      }
    }
    c.shadow(x,y,8*s,7*s);c.block(x,y,5.64*s)
    aim(27,x+6*s,y-17*s,x,y,h+4.32*s)
  }
  if(c.rabbitGroup)Object.defineProperty(views,'rabbit',{value:buildRabbitHome(c)})
}
