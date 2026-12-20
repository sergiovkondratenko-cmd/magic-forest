import {slatePhoto} from './photos.js'
import * as T from 'three'

// Coordinates on this side of the renderer use the atlas axes (X, Y, up).
// The local y axis of a workshop or home points towards its chamber wall.
const {PI,cos,sin,hypot,abs,floor,max,min}=Math
const tau=2*PI
const plus=([x,y,z],u=0,v=0,w=0)=>[x+u,y+v,z+w]
const up=(p,h)=>plus(p,0,0,h)
function frame([x,y,z],a=0){
  const c=cos(a),s=sin(a)
  return (u,v,w=0)=>[x+s*u+c*v,y-c*u+s*v,z+w]
}
const stone=0,timber=1,paint=2,iron=3,fire=4,jewel=5,water=6
const wood=['#8c502b','#874625','#a26432','#66351f','#724124','#a15e29']
const slate=['#68555a','#554958','#664c49','#917760','#736270','#9b7862']
const brass='#cc944a',metal='#494359',coal='#251c2c',flame='#ffca64'
const ice=['#51baba','#b8fff6','#689ad5','#5cb4df','#a095e0']

export function cavernArt(group,random){
  const R=(a,b)=>a+(b-a)*random()
  const pick=list=>list[floor(random()*list.length)]
  const cells=new Map(),colors=new Map(),lights=[],glows=[]
  const key=(x,y)=>floor(x/100)+48*floor(y/100)
  let actor=null
  function tri(a,b,c,tint,kind=stone){
    const k=key(a[0],a[1])
    if(!cells.has(k))cells.set(k,{points:[],albedo:[],kinds:[],motion:[]})
    const {points,albedo,kinds,motion}=cells.get(k)
    if(!colors.has(tint))colors.set(tint,new T.Color(tint))
    const {r,g,b:blue}=colors.get(tint)
    for(const p of [a,b,c]){
      points.push(p[0],p[2],-p[1])
      albedo.push(r,g,blue);kinds.push(kind)
      if(actor)motion.push(p[0]-actor[0],p[2]-actor[2],actor[1]-p[1],actor[0]+actor[1])
      else motion.push(0,0,0,0)
    }
  }
  function quad(a,b,c,d,tint,kind=stone){tri(a,b,c,tint,kind);tri(c,d,a,tint,kind)}
  function light(p,strength,blue=false,size=0){
    lights.push([p[0],p[2],-p[1],strength,blue])
    if(size)glows.push([p,size,blue])
  }
  function box(f,x,y,z,w,d,h,tint,kind=timber){
    const ring=t=>[f(x-w/2,y-d/2,t),f(x+w/2,y-d/2,t),f(x+w/2,y+d/2,t),f(x-w/2,y+d/2,t)]
    const a=ring(z-h/2),b=ring(z+h/2)
    for(let i=0;i<4;i++){const j=(i+1)%4;quad(a[i],a[j],b[j],b[i],tint,kind)}
    quad(...a,tint,kind);quad(...b,tint,kind)
  }
  function pole(a,b,r,s,tint,kind=timber,n=6){
    const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2]
    const l=hypot(x,y),m=hypot(l,z)
    if(m<1e-5)return
    const u=l?y/l:1,v=l?-x/l:0
    const at=(p,w,i)=>{
      const c=cos(tau*i/n)*w,d=sin(tau*i/n)*w
      return plus(p,u*c-v*z/m*d,v*c+u*z/m*d,-l/m*d)
    }
    let a0=at(a,r,0),b0=at(b,s,0)
    for(let i=1;i<=n;i++){
      const a1=at(a,r,i),b1=at(b,s,i)
      if(r)tri(a,a0,a1,tint,kind)
      if(s)tri(b,b1,b0,tint,kind)
      if(s&&r)quad(a0,a1,b1,b0,tint,kind)
      else if(s)tri(a,b0,b1,tint,kind)
      else tri(a0,b,a1,tint,kind)
      a0=a1;b0=b1
    }
  }
  const log=(a,b,r,tint=pick(wood))=>pole(a,b,r,r*.91,tint)
  const rod=(a,b,r,tint=metal)=>pole(a,b,r,r,tint,iron,5)
  function bulb(p,rx,ry,rz,tint,kind=paint,n=7){
    const ring=(j,t,h)=>plus(p,rx*t*cos(j*tau/n),ry*t*sin(j*tau/n),h*rz)
    for(let j=0;j<n;j++){
      const a=ring(j,.82,-.58),b=ring(j+1,.82,-.58),c=ring(j+1,1,.15),d=ring(j,1,.15)
      tri(up(p,-rz),b,a,tint,kind)
      quad(a,b,c,d,tint,kind)
      tri(d,c,up(p,rz),tint,kind)
    }
  }
  function lantern(p,a){
    pole(up(p,-.78),up(p,.78),.53,.44,flame,fire)
    pole(up(p,-1),up(p,-.75),.38,.66,metal,iron)
    pole(up(p,.70),up(p,1.18),.74,.2,brass,iron)
    for(let j=0;j<3;j++){
      const q=plus(p,.48*cos(a+j*tau/3),.48*sin(a+j*tau/3))
      rod(up(q,-.83),up(q,.84),.046)
    }
    light(p,1.34,false,4.9)
  }
  function chandelier(p,drop,big){
    const q=up(p,-drop),r=big?4.7:2.77,n=big?7:4
    rod(up(p,1.8),up(q,3),.12)
    for(let j=0;j<n;j++){
      const at=t=>plus(q,r*cos(t*tau/n),r*sin(t*tau/n))
      const a=at(j),b=at(j+1)
      rod(a,b,.21,brass);rod(a,up(q,3),.074)
      pole(up(a,.06),up(a,1.11),.22,.18,'#ffedb0',paint)
      bulb(up(a,1.42),.29,.29,.55,flame,fire,5)
    }
    light(q,big?4.2:2.75,false,11)
    light(up(q,-drop*.31),1.05)
  }
  function gem(p,h){
    const shade=pick(ice)
    for(let j=0;j<4;j++){
      const a=tau*j/4+R(-.27,.27),r=R(.066,.128)*h,H=j===0?h:h*R(.39,.84)
      const base=plus(p,.14*h*cos(a),.14*h*sin(a),-.26)
      const tip=plus(base,.17*h*cos(a),.17*h*sin(a),H*.83)
      pole(base,tip,r,r*.78,j===0?shade:pick(ice),j===0?jewel:iron,5)
      pole(tip,up(tip,H*.23),r*.78,0,'#91edea',jewel,5)
    }
    light(up(p,h*.58),.19*h,true,.62*h)
  }
  function stalactite(p,h){
    pole(up(p,1),plus(p,R(-.4,.4),R(-.5,.5),-h),h*.19,0,pick(slate),stone)
  }
  function dwarf(p,a,index){
    actor=p
    // Soft conical hats, leather belts and bright, bulbous noses echo p. 18.
    const f=frame(p,a+PI),cloth=pick(['#326e68','#596992','#517553','#a85135','#894847'])
    const hat=pick(['#ab2523','#b74223','#ab4537','#bd272b']),beard=index?'#cac2b0':'#f6ecdc'
    const skin='#e9a474',boots='#47272a'
    for(const s of [-1,1]){
      bulb(f(.54*s,-.24,.31),.51,.72,.49,boots)
      pole(f(.52*s,0,.42),f(.46*s,0,1.65),.38,.49,'#514052',paint)
      pole(f(1*s,0,2.86),f(s*1.40,-.42,1.86),.45,.32,cloth,paint)
      bulb(f(1.42*s,-.42,1.81),.35,.35,.4,skin)
    }
    pole(f(0,0,1.1),f(0,0,3.3),1.29,.95,cloth,paint,10)
    pole(f(0,0,1.64),f(0,0,1.98),1.25,1.2,boots,paint,10)
    box(f,0,-1.21,1.77,.55,.19,.42,brass,iron)
    bulb(f(0,0,3.77),1.04,1.02,1.21,skin,paint,10)
    for(const s of [-1,1]){
      bulb(f(s*.97,0,3.72),.33,.31,.39,skin)
      bulb(f(s*.4,-.881,4.01),.124,.106,.19,'#281c29')
      bulb(f(s*.4,-.985,4.08),.039,.035,.059,'#fff4d2',fire,4)
      pole(f(s*.86,-.36,3.94),f(s*.84,-.72,2.78),.23,.42,beard,paint)
    }
    for(let i=-3;i<=3;i++){
      const x=.249*i
      pole(f(x,-.96+x*x*.38,3.35),f(.8*x,-1.23,1.99+x*x*1.28+R(0,.19)),.414,0,beard,paint)
    }
    bulb(f(0,-1,3.66),.393,.44,.348,'#ed8556')
    pole(f(0,0,4.23),f(0,0,4.59),1.32,1.16,hat,paint,10)
    pole(f(0,0,4.55),f(.27,.12,5.94),1.15,.51,hat,paint,10)
    pole(f(.27,.12,5.94),f(.91,.28,6.92),.52,.03,hat,paint,8)
    if(index===0){
      rod(f(1.42,-.4,1.7),f(1.42,-.4,1.42),.072,brass)
      pole(f(1.42,-.4,.49),f(1.42,-.4,1.39),.31,.34,flame,fire)
      for(const z of [.48,1.36])pole(f(1.42,-.4,z),f(1.42,-.4,z+.12),.41,.41,metal,iron)
      light(f(1.42,-.4,1.23),.57,false,2.8)
    }
    actor=null
  }
  function home(p,a,inset,i){
    const f=frame(p,a),front=inset?-1.05:-4.35
    const trim=pick(['#4c7772','#af5541','#8c6139','#536e87'])
    if(!inset){
      box(f,0,0,4.2,12.8,8.7,8.8,'#d5ab75',paint)
      for(const s of [-1,1]){
        tri(f(-6.4,s*4.35,8.45),f(6.4,s*4.35,8.45),f(0,s*4.35,13.1),'#dab982',paint)
        const eave=f(7.3*s,-5.2,8.03),top=f(0,-5.2,13.58)
        quad(eave,top,plus(top,cos(a)*10.4,sin(a)*10.4),f(7.3*s,5.2,8.03),trim,timber)
        log(eave,top,.369)
        log(f(s*6.25,-4.36,-.4),f(s*6.25,-4.36,8.6),.39)
        for(let j=1;j<6;j++){
          const x=s*j*1.22,z=13.59-j*.924
          log(f(x,-5.23,z),f(x,5.16,z),.104,trim)
        }
      }
      log(f(-6.3,-4.38,8.51),f(6.3,-4.38,8.51),.34)
      box(f,3.5,2,12,1.6,1.9,5.7,'#775052',stone)
      box(f,3.5,2,15,2,2.3,.88,'#b68764',stone)
      bulb(f(0,-4.42,10.53),.96,.16,.96,flame,fire)
      for(const s of [-1,1]){
        const x=s*4.25
        box(f,x,-4.47,4.7,2.15,.32,3,'#ffd072',fire)
        for(const [u,w] of [[-1.1,.31],[0,.14],[1.1,.31]])box(f,x+u,-4.7,4.7,w,.29,3.3,pick(wood))
        for(const [v,h] of [[3.16,.33],[4.7,.14],[6.25,.3]])box(f,x,-4.68,v,2.6,.41,h,pick(wood))
      }
    }else{
      // A carved arch of individual wedge stones receding into the face.
      for(let j=0;j<13;j++){
        const at=(n,r,y)=>f(r*cos(n*PI/13),y,3.8+r*sin(n*PI/13))
        const inner=3.7,outer=R(5.3,5.9),lip=R(-2,-1.3)
        const c=pick(slate)
        quad(at(j,inner,lip),at(j+1,inner,lip),at(j+1,outer,lip),at(j,outer,lip),c,stone)
        quad(at(j,inner,lip),at(j+1,inner,lip),at(j+1,inner,3),at(j,inner,3),c,stone)
        quad(at(j,outer,lip),at(j+1,outer,lip),at(j+1,outer,3),at(j,outer,3),c,stone)
      }
      for(const side of [-1,1])for(let j=0;j<3;j++)
        box(f,4.48*side,.77,1.34*j+.6,1.67,5,1.42,pick(slate),stone)
      box(f,0,1,3.68,7.6,3.95,7.45,coal,stone)
    }
    const d=front-.18
    for(let j=-4;j<=4;j++){
      const x=j*.496,h=4.26+Math.sqrt(max(0,2.27**2-x*x))
      box(f,x,d,h/2,.494,.37,h,j%2?trim:pick(wood))
    }
    for(let side of [-1,1])box(f,side*2.42,d-.12,2.11,.48,.44,4.38,'#512f29')
    for(let j=0;j<11;j++){
      const at=n=>f(2.38*cos(n*PI/11),d-.13,4.18+2.38*sin(n*PI/11))
      log(at(j),at(j+1),.34,'#643c32')
    }
    bulb(f(0,d-.28,4.82),.75,.75,.75,'#ffcd71',fire)
    for(const z of [1.25,3.57])box(f,0,d-.21,z,4.31,.19,.33,metal,iron)
    bulb(f(1.32,d-.31,2.53),.23,.23,.23,brass,iron)
    box(f,0,d-.8,.22,5.65,1.62,.44,'#908077',stone)
    light(f(0,d-1.64,4.85),.92,false,2.62)
    if(i%2===0)lantern(f(inset?4.65:4.29,d-1.12,7.37),a)
  }
  function store(p,a,i){
    const f=frame(p,a)
    for(const x of [-4.75,4.75])for(const y of [-1.32,1.47])
      log(f(x,y,-.3),f(x,y,8.8),.29)
    for(let j=0;j<4;j++){
      const z=j*2.37+.53
      box(f,0,0,z,10.32,3.56,.36,pick(wood))
      for(let k=-2;k<=2;k++){
        const x=k*1.74
        if((j+i)%3===0){
          bulb(f(x,-.52,z+.77),.98,.68,.71,'#dc9438',paint)
          for(let m=-1;m<=1;m++)rod(f(x+m*.4-.09,-1.18,z+1.09),f(x+m*.4+.13,-1.01,z+1.33),.074,'#fce59e')
        }else if((j+i)%3===1){
          pole(f(x,-.39,z+.12),f(x,-.39,z+1.7),.77,.73,pick(['#994645','#7a963f','#bb6539','#bb8930']),paint)
          pole(f(x,-.39,z+1.61),f(x,-.39,z+1.85),.75,.72,'#d0ba91',paint)
          box(f,x,-1.04,z+1.02,.83,.16,.43,'#eee0b4',paint)
        }else{
          pole(f(x,-.52,z+.13),f(x,-.52,z+.98),.52,.86,'#bb7b43')
          for(let m=-1;m<=1;m++)bulb(f(x+m*.46,-.6,z+1.15),.35,.44,.36,pick(['#bd2932','#9fb32e','#e68d23']),paint,5)
        }
      }
    }
    for(const x of [-3.62,3.52]){
      pole(f(x,-3.3,-.18),f(x,-3.3,3.2),1.43,1.4,pick(wood),timber,10)
      for(const z of [.35,2.75])pole(f(x,-3.3,z),f(x,-3.3,z+.28),1.48,1.48,metal,iron,10)
    }
    lantern(f(0,-2.5,9.44),a)
  }
  function smith(p,a,furnace){
    const f=frame(p,a)
    box(f,0,0,3.05,9.56,3.91,.66,pick(wood))
    for(const side of [-1,1]){
      for(const v of [-1.24,1.27])log(f(side*4.26,v,-.38),f(side*4.26,v,3.12),.45)
      log(f(side*4.45,1.8,3),f(side*4.45,1.8,9.8),.32)
    }
    box(f,0,1.71,8.76,9.5,.72,.67,pick(wood))
    for(let j=-2;j<=2;j++){
      const x=j*1.79
      log(f(x-.29,.71,4.01),f(x+.16,.71,8.97),.118,'#b17d3e')
      if(j%2===0){
        rod(f(x-1,.68,7.75),f(x,.68,8.51),.255,'#9b9696')
        rod(f(x,.68,8.51),f(x+1.08,.68,8.12),.19,'#a5a9b6')
      }else box(f,x,.68,8.25,1.77,.82,.92,'#948999',iron)
    }
    for(let k=0;k<4;k++){
      const x=(k%2)*1.63+1.34,z=3.8+floor(k/2)*.66
      box(f,x,-.77,z,1.45,1.74,.67,k===2?'#dba84a':'#94939c',iron)
    }
    box(f,-1.72,-.81,3.99,1.92,1.65,1.42,metal,iron)
    box(f,-1.72,-.81,4.79,3.36,2.03,.54,'#736479',iron)
    if(furnace){
      const x=-3.6,y=-3.26
      pole(f(x,y,0),f(x,y,3),1.08,1.55,metal,iron,8)
      for(let j=0;j<8;j++){
        const t=f(x+R(-.96,.96),y+R(-.9,.9),3)
        pole(t,up(t,R(.64,2.42)),.65,0,pick(['#ff9c27','#ff5014','#ffbc44']),fire,5)
      }
      light(f(x,y,4.33),1.51,false,6.7)
    }
    lantern(f(3.92,-.56,9.44),a)
  }
  function shaft(p,a){
    const f=frame(p,a),n=18
    const rim=(i,r,h)=>f(cos(i*tau/n)*r,sin(i*tau/n)*r,h)
    for(let j=0;j<n;j++){
      const tint=pick(slate)
      quad(rim(j,5.2,.86),rim(j+1,5.2,.86),rim(j+1,4.64,-31),rim(j,4.64,-31),tint,stone)
      quad(rim(j,5.2,.86),rim(j+1,5.2,.86),rim(j+1,6.55,.86),rim(j,6.55,.86),tint,stone)
      quad(rim(j,6.55,.86),rim(j+1,6.55,.86),rim(j+1,6.55,-.34),rim(j,6.55,-.34),tint,stone)
      tri(rim(j,4.64,-31),rim(j+1,4.64,-31),up(p,-31),coal,stone)
    }
    for(const s of [-1,1]){
      log(f(s*6,0,0),f(s*6,0,12.5),.7)
      log(f(s*6,-4,0),f(s*6,0,7.1),.41)
      log(f(s*6,4,0),f(s*6,0,7.1),.41)
      rod(f(s*1,4,1),f(s*1,4,-29),.125,brass)
      for(let q=-1;q<=1;q++)log(f(s*5.32,-3*q,1),f(s*5.32,-3*q,3.18),.17)
      log(f(s*5.32,-3,3.18),f(s*5.32,3,3.18),.26)
    }
    for(let j=0;j<18;j++)rod(f(-1,4,.45-j*1.66),f(1,4,.45-j*1.66),.105)
    log(f(-7,0,12),f(7,0,12),.72)
    pole(f(-5.7,0,8.92),f(5.7,0,8.92),.67,.67,'#af7540',timber,10)
    for(let j=-4;j<=4;j++)rod(f(.37*j,0,8.92),f(.37*j+.24,0,8.92),.97,brass)
    for(let j=0;j<5;j++){
      const u=cos(j*PI/5)*2.68,v=sin(j*PI/5)*2.68
      rod(f(6.96,u,8.92+v),f(6.96,-u,8.92-v),.14,brass)
    }
    rod(f(5.7,0,8.92),f(7.3,0,8.92),.43)
    log(f(0,-.87,9),f(0,-.87,5),.119,'#ac894f')
    pole(f(0,-.87,1.83),f(0,-.87,4.07),1.09,1.62,metal,iron,9)
    for(const s of [-1,1])rod(f(0,-.87,5),f(1.56*s,-.87,4),.08,brass)
    lantern(f(-4,-1,10.11),a)
    gem(f(-3,1,-15),3.38)
  }
  function spring(p,a){
    const f=frame(p,a),n=19
    const edge=(i,r,z)=>f(r*cos(i*tau/n),r*sin(i*tau/n),z)
    for(let i=0;i<n;i++){
      tri(up(p,.62),edge(i,7.48,.62),edge(i+1,7.48,.62),'#3ee3da',water)
      const r=R(1.25,2)
      bulb(edge(i,7.41,.41),r,r,R(.78,1.42),pick(slate),stone,5)
    }
    for(let j=0;j<11;j++){
      const a=-.83+j*.166
      const h=4.24+R(0,2)+4.72*cos(a*2)
      const p=f(6.64*sin(a),6.64*cos(a))
      pole(p,up(p,h),1.7,1.41,pick(slate),stone)
      if(j<3||j>7)gem(up(p,h-1.32),R(1.7,4.33))
    }
    for(let j=-2;j<=2;j++){
      const x=.52*j,h=7.67+.5*cos(j)
      for(let i=0;i<8;i++){
        const t=i/8,s=(i+1)/8
        const at=t=>f(x,5.71-5.18*t,h-(h-.67)*t*t)
        pole(at(t),at(s),.32,.36,'#5ccce2',water,4)
      }
      bulb(f(x,.56,.73),.73,.95,R(.33,.71),'#def6e4',water,6)
    }
    light(f(0,3,4),3.12,true,5.6)
  }

  // Bake two diffuse falloff fields (lamps and crystals) into the stone.
  // This preserves local colour at every scale with no per-lamp draw calls.
  function finish(){
    const clock={value:0}
    const solid=new T.ShaderMaterial({
      side:T.DoubleSide,uniforms:{clock,wall:{value:slatePhoto}},
      vertexShader:`
        uniform float clock; attribute vec4 motion; attribute vec3 ore;
        attribute float kind;
        attribute vec2 radiance;
        varying vec3 pos,base;
        varying vec2 spill;
        varying float surface;
        void main(){
          pos=position;base=ore;surface=kind;spill=radiance;
          if(motion.w>0.){
            float t=clock*1.83+motion.w;
            float head=smoothstep(2.75,3.6,motion.y);
            float turn=.4*sin(t*.51)*head;
            pos.xz+=(mat2(cos(turn),sin(turn),-sin(turn),cos(turn))-mat2(1.))*motion.xz;
            float arm=smoothstep(1.12,1.4,length(motion.xz))*(1.-smoothstep(2.2,3.1,motion.y));
            pos.y+=sin(t)*.068*smoothstep(1.,3.,motion.y)+arm*(.24+.24*sin(1.8*t));
            pos.x+=.025*motion.y*cos(t*.65);
            pos.z+=.04*motion.y*sin(t*.54);
          }
          gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
        }`,
      fragmentShader:`
        uniform float clock; uniform sampler2D wall;
        varying vec3 pos,base;
        varying vec2 spill;
        varying float surface;
        float hash(vec2 a){
          vec3 p=fract(vec3(a.xyx)*vec3(.1031,.1030,.0973));
          p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);
        }
        float noise(vec2 p){
          vec2 q=floor(p),t=fract(p);t=t*t*(3.-2.*t);
          return mix(mix(hash(q),hash(q+vec2(1.,0.)),t.x),
            mix(hash(q+vec2(0.,1.)),hash(q+1.),t.x),t.y);
        }
        void main(){
          vec3 delta=cameraPosition-pos;
          float dist=length(delta);
          vec3 n=normalize(cross(dFdx(pos),dFdy(pos)));
          vec3 v=normalize(delta);
          vec2 p=pos.xz+vec2(.68,.83)*pos.y;
          float firelight=1.+.045*sin(clock*4.2+pos.x*.15)+.024*sin(clock*8.8-pos.z*.22);
          float bounce=abs(dot(n,normalize(vec3(.28,.87,.47))));
          float lamp=.84/(1.+.0045*dist*dist);
          vec3 light=vec3(.19,.20,.29)+vec3(1.,.84,.67)*lamp*(.48+.65*abs(dot(n,v)));
          light+=(vec3(1.48,.78,.31)*spill.x*firelight + vec3(.21,.67,1.04)*spill.y)*(.55+.56*bounce);
          vec3 col=base*light;
          if(surface<.5){
            vec2 veinUV=abs(n.y)>.69?pos.xz:vec2(abs(n.x)>abs(n.z)?pos.z:pos.x,pos.y);
            col*=.46+texture2D(wall,veinUV/14.).rgb*2.15;
            float coarse=noise(p*.41);
            float band=sin(pos.y*2.7+pos.x*.41+pos.z*.27+coarse*4.);
            float grit=noise(p*4.4);
            float speckle=hash(floor(p*15.));
            float veins=smoothstep(.85,1.,band)*(.82-grit)*.29;
            col*=.64+.48*coarse+.26*grit+.11*speckle+veins;
            col+=vec3(.034,.031,.055)*smoothstep(.943,.999,speckle);
          }else if(surface<1.5){
            float grain=noise(vec2(pos.y*1.42,(pos.x+pos.z)*6.38));
            col*=.82+.44*grain+.09*sin((pos.x-pos.z)*22.+grain*5.);
          }else if(surface<2.5){
            col*=1.12;
          }else if(surface<3.5){
            col+=vec3(.45,.32,.20)*pow(abs(dot(n,normalize(v+vec3(.1,.58,.2)))),28.);
          }else if(surface<4.5){
            col=base*vec3(1.8,1.38,1.21)*firelight;
          }else if(surface<5.5){
            col=base*(.7+.52*bounce+.12*sin(clock+pos.y));
          }else{
            float f=sin(p.x*2.6+sin(p.y*3.+clock*2.)+clock*1.24)*cos(p.y*1.74-clock);
            col=base*(.36+.41*bounce+.21*f)+.45*pow(max(0.,f),4.);
          }
          gl_FragColor=vec4(mix(col,vec3(.014,.009,.018),smoothstep(55.,190.,dist)),1.);
          #include <colorspace_fragment>
        }`
    })
    const visible=[]
    for(const [id,{points,albedo,kinds,motion}] of cells){
      const geometry=new T.BufferGeometry()
      const xyz=new T.Float32BufferAttribute(points,3)
      geometry.setAttribute('position',xyz)
      geometry.setAttribute('motion',new T.Float32BufferAttribute(motion,4))
      geometry.setAttribute('ore',new T.Float32BufferAttribute(albedo,3))
      geometry.setAttribute('kind',new T.BufferAttribute(Uint8Array.from(kinds),1))
      geometry.computeBoundingBox()
      geometry.computeBoundingSphere()
      const field=new Float32Array(xyz.count*2)
      for(const [x,y,z,power,cool] of lights){
        const b=geometry.boundingBox,r=30
        if(x<b.min.x-r||x>b.max.x+r||y<b.min.y-r||y>b.max.y+r||z<b.min.z-r||z>b.max.z+r)continue
        const offset=Number(cool)
        for(let j=0,i=offset;j<points.length;j+=3,i+=2){
          const d=(points[j]-x)**2+(points[j+1]-y)**2+(points[j+2]-z)**2
          if(d<900)field[i]+=power*(1/(1+d*.023)-.046)
        }
      }
      for(let i=0;i<field.length;i++)field[i]=2.6*field[i]/(2.6+field[i])
      geometry.setAttribute('radiance',new T.BufferAttribute(field,2))
      const mesh=new T.Mesh(geometry,solid)
      mesh.name='Подземелье / '+id
      mesh.userData.underground=true
      visible.push(mesh);group.add(mesh)
    }
    const halo=new T.ShaderMaterial({
      uniforms:{clock},transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
      vertexShader:`
        attribute vec2 corner;
        attribute vec2 sizeTint;
        varying vec2 disc;
        varying float brightness,isBlue;
        void main(){
          vec4 eye=modelViewMatrix*vec4(position,1.);
          disc=corner; isBlue=sizeTint.y;
          float d=length(eye.xyz);
          brightness=smoothstep(.5,5.,d)*(1.-smoothstep(65.,145.,d));
          eye.xy+=corner*sizeTint.x;
          eye.z+=min(sizeTint.x*.20,.86);
          gl_Position=projectionMatrix*eye;
        }`,
      fragmentShader:`
        uniform float clock;
        varying vec2 disc;
        varying float brightness,isBlue;
        void main(){
          float r=length(disc);
          float intensity=pow(max(0.,1.-r),2.8)*brightness*(.31+.035*sin(clock*6.4));
          gl_FragColor=vec4(mix(vec3(1.,.36,.055),vec3(.16,.61,.87),isBlue),intensity);
          #include <colorspace_fragment>
        }`
    })
    const dots=[],corners=[],sizes=[]
    for(const [[x,y,z],r,blue] of glows){
      for(const [u,v] of [[-1,-1],[-1,1],[1,-1],[1,-1],[-1,1],[1,1]]){
        dots.push(x,z,-y);sizes.push(r,Number(blue));corners.push(u,v)
      }
    }
    const glow=new T.BufferGeometry()
    glow.setAttribute('position',new T.Float32BufferAttribute(dots,3))
    glow.setAttribute('corner',new T.Float32BufferAttribute(corners,2))
    glow.setAttribute('sizeTint',new T.Float32BufferAttribute(sizes,2))
    const stars=new T.Mesh(glow,halo)
    stars.name='Отсветы фонарей'
    stars.userData.passable=true;group.add(stars)
    return (camera,t)=>{
      clock.value=t
      for(const mesh of visible)mesh.visible=mesh.geometry.boundingBox.distanceToPoint(camera.position)<194
    }
  }
  return {tri,quad,lantern,log,gem,stalactite,home,dwarf,shaft,spring,smith,store,chandelier,finish}
}
