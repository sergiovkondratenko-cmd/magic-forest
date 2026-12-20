// The author’s drawings on pages 3–6 share a simple vocabulary: a recessed
// timber door under a living arch of roots, a bare step and a grass fringe.
// Coordinates local to each dwelling use +Z towards the viewer (map south).
import * as T from 'three'
import {denGrain} from './den-grain.js'
import {buildHedgehog,buildKits,buildMoleAnimal} from './den-animals.js'
import {buildRabbitHome} from "./rabbit-home.js"

const {PI,cos,sin,pow,hypot,min,max,sqrt,abs}=Math, tau=2*PI
const mix=(a,b,t)=>a+(b-a)*t
const clamp=t=>max(0,min(1,t))
const fade=t=>clamp(t)**2*(3-2*clamp(t))
const color=hex=>new T.Color(hex)
const along=(a,b,t)=>a.map((v,k)=>mix(v,b[k],t))

// One indexed surface per burrow and a separate pass for flexible foliage.
function patch(c,name,x,y,h,foliage=false,finishSurface=denGrain()){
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
    const mesh=new T.Mesh(g,finishSurface(new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})))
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
  const actors=[]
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
    // An unbroken bank encloses the dwelling, with the shrub rooted in a
    // crown of humus above it. Flatten just the small face carrying the door.
    const earth=patch(c,'Землянка Ежа / земляной холм',a,b,base)
    const loam=['#6e4929','#775235','#62422a','#875531'].map(color)
    const sod=['#608033','#718237','#566c29','#5d782d'].map(color)
    const mound=(q,t)=>{
      const profile=sin(t*PI*.5)
      const w=(1+.045*sin(7*q+t*2)+.024*cos(q*13)+.018*sin(21*q))*cos(t*PI*.5)
      const u=(12.2*ds+2.3*s)*w*sin(q)
      const z=min(.23*ds+.24*max(0,abs(u)-1.7*ds),
        -span*.65+(span*.65+5.35*ds)*w*cos(q))
      const top=9.85*ds+.55*s*cos(3*q)*w
      const floor=c.base(a+u,b-z)-base
      return [u,mix(floor-1.35,top,profile),z]
    }
    let ring
    for(let j=0;j<=36;j++){
      const t=j/36
      const band=Array.from({length:92},(_,i)=>{
        const q=tau*i/92
        const cover=(cos(q)>.94?.52:.32)+.054*sin(5*q)+.027*sin(14*q)
        return earth.point(mound(q,t),pick(t>cover?sod:loam),(.49+.76*t)*R(.76,1.17))
      })
      if(ring)earth.band(ring,band)
      ring=band
    }
    earth.finish()
    for(let i=0;i<470;i++){
      const q=i*2.39996,t=R(cos(q)>.94?.52:.29,.82)
      const [u,e,v]=mound(q,t)
      const A=[a+u-x,base-h+e,span+v]
      const k=R(.38,.91)*ds
      leaf(foliage,A,[A[0]+k*sin(q),A[1]-.44*k,A[2]+k*cos(q)],k*.23,q,pick(sod),.36*k,R(.62,1.11))
    }
    c.block(a,b+span*.45,9.24*ds)
    // Thin roots run through the visible cut at the front of the bank.
    // A fringe of low shoots breaks the exposed line of soil at the step.
    for(const side of [-1,1])for(let j=0;j<9;j++){
      const u=side*(2.49*ds+j*1.18*s),v=.25*ds+.26*max(0,abs(u)-1.8*ds)
      const z=span+v,k=j/8
      const stem=[a-x+u,base-h+(6.4-2.72*k)*ds,z-.22*ds]
      const bend=[stem[0]+side*.46*ds,base-h+(4.1-2.11*k)*ds,z+.21*ds]
      const knee=[bend[0]+side*.74*s,base-h+(.96-.59*k)*ds,z+.28*ds]
      const foot=[knee[0]+.51*side*s,c.base(knee[0]+x,y-z)-h-1.02,z+1.45*s]
      branch(pick(timber),stem,bend,.19*s)
      branch(pick(timber),bend,knee,.136*s)
      branch(pick(timber),knee,foot,.093*s)
      for(let i=0;i<38;i++){
        const l=R(.54,1.26)*ds,d=R(-1,1)
        const A=[stem[0]+d*s,stem[1]+R(-.83,.45)*s,stem[2]+R(.05,.34)*s]
        leaf(foliage,A,[A[0]+d*l,A[1]-R(.91,1.86)*l,A[2]+l],.36*l,d,pick(leafTones),.17*l,R(.66,1.12))
        const C=[knee[0]+d*s,foot[1]+.86,foot[2]+d*.66]
        leaf(foliage,C,[C[0]+d*.34*l,C[1]+R(.37,1.27)*l,C[2]+.52*l],.133*l,d,pick(sod),.282*l,R(.76,1.19))
      }
    }
    // Pairs and triplets in split green involucres, along the lower sprays
    // of the hazel. Tiny fruits share the leaf batch and stay out of the BVH.
    function nuts(A,B,i){
      branch('#775532',A,B,.047*s)
      for(let j=0;j<(i%2?3:2);j++){
        const alpha=2.2*j+i,u=B[0]+.274*s*cos(alpha),v=B[2]+.274*s*sin(alpha)
        const r=R(.196,.265)*s
        const shell=color(pick(['#bc7434','#a26224','#bb8142'])),cup=color('#84832f'),tip=color('#cda363')
        let rim
        for(const [d,w,tone] of [[-.12,.01,cup],[.24,.94,cup],[.81,1.07,cup],[1.1,1.01,shell],[1.89,.78,shell],[2.15,.46,tip],[2.23,.008,tip]]){
          const row=Array.from({length:7},(_,k)=>{
            const a=tau*k/7
            return foliage.point([u+w*r*sin(a),B[1]-d*r,v+w*r*cos(a)],tone,1.16-d*.141)
          })
          if(rim)foliage.band(row,rim)
          rim=row
        }
        for(let k=0;k<3;k++){
          const a=alpha+tau*k/3
          leaf(foliage,B,[u+r*1.42*sin(a),B[1]-1.18*r,v+r*1.42*cos(a)],.62*r,a,pick(sod),.2*r,1.29)
        }
      }
    }
    for(let i=0;i<38;i++){
      const q=tau*i/38+.04*sin(i*7)
      const t=R(.52,.99),A=shell(t,q)
      nuts(A,[A[0]+1.75*s*sin(q),A[1]-1.73*s,A[2]+1.75*s*cos(q)],i)
    }
    for(const u of [-8.5,-5.55,-3.58,3.13,5.86,10.18]){
      const A=[a-x+u*s,base-h+(8.26-.29*abs(u))*ds,span+1.44*s]
      nuts(A,[A[0]+.35*s,A[1]-2.12*s,A[2]+1.25*s],u)
    }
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
    actors.push(buildHedgehog(c,hx,hy,c.base(hx,hy),ds))
    c.block(hx,hy,.99*ds)
    c.shadow(hx,hy,1.85*ds)
    aim(1,a-4.5*s,b-33*s,a,b+10,base+8.6*s)
    aim(2,a+3.2*ds,b-15.9*ds,a+1.5*ds,b,base+2.57*ds)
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
    const bark=patch(c,'Старый пень / кора и годовые кольца',x,y,h,false,denGrain('bark'))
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
      [-8.2,12,.79,1.04,'#c59d65',.10],
      [-4.4,13.18,.61,-.93,'#ebc789',.39],
      [5.7,13.42,.73,-1.12,'#dbac67',.17],
      [11.13,7.35,.62,-1.18,'#b88c5c',.36],
      [-12.55,3,.52,1.22,'#d9ae6f',.28]
    ]
    actors.push(buildKits(c,c.group,x,y,h,s,family))
    for(const [dx,dz,size] of family){
      const a=x+dx*s,b=y-dz*s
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
    actors.push(buildMoleAnimal(c,x,y,h+5.08*s,s))
    c.shadow(x,y,8*s,7*s);c.block(x,y,5.64*s)
    aim(27,x+6*s,y-17*s,x,y,h+4.32*s)
  }
  c.group.userData.updateDens=(camera,t)=>{for(const pose of actors)pose(camera,t)}
  if(c.rabbitGroup)Object.defineProperty(views,'rabbit',{value:buildRabbitHome(c)})
}
