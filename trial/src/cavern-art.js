import {springWater} from './mine-spring.js'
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
const stone=0,timber=1,paint=2,iron=3,fire=4,jewel=5,ember=7
const wood=['#8c502b','#874625','#a26432','#66351f','#724124','#a15e29']
const slate=['#68555a','#554958','#664c49','#917760','#736270','#9b7862']
const brass='#cc944a',metal='#494359',coal='#251c2c',flame='#ffca64'
const ice=['#51baba','#b8fff6','#689ad5','#5cb4df','#a095e0']

export function cavernArt(group,random){
  const R=(a,b)=>a+(b-a)*random()
  const pick=list=>list[floor(random()*list.length)]
  const cells=new Map(),colors=new Map(),lights=[],glows=[]
  const key=(x,y)=>floor(x/100)+48*floor(y/100)
  const clock={value:0},falls=[]
  // Index shared corners within each face. Lighting is evaluated per
  // vertex, so a quad needs four samples, even with flat-shaded stone.
  function face(a,b,c,d,tint,kind){
    const k=key(a[0],a[1])
    if(!cells.has(k))cells.set(k,{points:[],albedo:[],kinds:[],indices:[]})
    const {points,albedo,kinds,indices}=cells.get(k)
    if(!colors.has(tint))colors.set(tint,new T.Color(tint))
    const {r,g,b:blue}=colors.get(tint)
    const j=kinds.length
    indices.push(j,j+1,j+2)
    if(d)indices.push(j+2,j+3,j)
    for(const p of d?[a,b,c,d]:[a,b,c]){
      points.push(p[0],p[2],-p[1])
      albedo.push(r,g,blue);kinds.push(kind)
    }
  }
  function tri(a,b,c,tint,kind=stone){face(a,b,c,null,tint,kind)}
  function quad(a,b,c,d,tint,kind=stone){face(a,b,c,d,tint,kind)}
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
    const bands=n<7?3:5
    const ring=(j,k)=>{
      const a=tau*j/n,h=PI*(k/bands-.5)
      const t=cos(h)*(kind===stone?1+.141*sin(a*3+h*4+p[0])+.057*cos(a*7+h+p[1]):1)
      return plus(p,rx*t*cos(a),ry*t*sin(a),sin(h)*rz)
    }
    for(let j=0;j<n;j++){
      tri(up(p,-rz),ring(j+1,1),ring(j,1),tint,kind)
      for(let k=1;k<bands-1;k++)quad(ring(j,k),ring(j+1,k),ring(j+1,k+1),ring(j,k+1),tint,kind)
      tri(ring(j,bands-1),ring(j+1,bands-1),up(p,rz),tint,kind)
    }
  }
  function lantern(p,a){
    pole(up(p,-.78),up(p,.78),.53,.44,flame,fire)
    pole(up(p,-1),up(p,-.75),.38,.66,metal,iron)
    pole(up(p,.70),up(p,1.18),.74,.2,brass,iron)
    pole(up(p,-.781),up(p,-.694),.594,.594,brass,iron,8)
    pole(up(p,.594),up(p,.711),.543,.568,metal,iron,8)
    rod(up(p,1.14),up(p,1.55),.086)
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
    for(const z of [1.25,3.57]){
      box(f,0,d-.21,z,4.31,.19,.33,metal,iron)
      for(const x of [-1.88,-.97,.97,1.88])pole(f(x,d-.29,z),f(x,d-.386,z),.105,.076,brass,iron)
    }
    // Thin brass leading crosses the lit porthole. The latch has a
    // separate escutcheon and cast handle, recessed behind the pull.
    for(const side of [-1,1])rod(f(.45*side,d-.914,4.37),f(-.45*side,d-.914,5.27),.046,metal)
    box(f,1.32,d-.232,2.41,.486,.144,.876,metal,iron)
    pole(f(1.32,d-.305,2.53),f(1.32,d-.547,2.53),.16,.114,brass,iron)
    bulb(f(1.32,d-.58,2.53),.23,.16,.23,brass,iron)
    box(f,1.32,d-.317,2.187,.082,.036,.159,coal,iron)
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
          bulb(f(x,-.52,z+.77),.891,.667,.621,'#c3843d',paint,11)
          for(let m=-1;m<=1;m++)rod(f(x+m*.4-.09,-1.18,z+1.09),f(x+m*.4+.13,-1.01,z+1.33),.074,'#fce59e')
        }else if((j+i)%3===1){
          const tint=pick(['#74403b','#707e41','#a95532','#936421'])
          if(!i&&j===1&&!k)continue // the carrier's landing for apple crates
          pole(f(x,-.39,z+.18),f(x,-.39,z+1.231),.62,.716,tint,paint,12)
          pole(f(x,-.39,z+1.23),f(x,-.39,z+1.51),.716,.51,tint,paint,12)
          pole(f(x,-.39,z+1.51),f(x,-.39,z+1.69),.556,.491,'#ab8a61',timber,12)
          box(f,x,-1.053,z+.98,.612,.068,.392,'#d8c18d',paint)
          for(let g=0;g<2;g++)box(f,x,-1.099,z+1.045-g*.139,.426,.019,.038,'#684438',paint)
        }else{
          pole(f(x,-.52,z+.18),f(x,-.52,z+.934),.529,.819,'#92542c',timber,10)
          for(let m=0;m<3;m++){
            const h=z+.25+m*.314,r=.614+.111*m
            pole(f(x,-.52,h),f(x,-.52,h+.058),r,r,'#c28a4a',timber,10)
          }
          for(let m=-1;m<=1;m++){
            const dx=x+m*.46,y=-.594+.13*m
            bulb(f(dx,y,z+1.15),.347,.359,.343,pick(['#a53b32','#849640','#cd7f2c']),paint,8)
            log(f(dx,y,z+1.452),f(dx+.044,y,z+1.601),.032,'#684927')
          }
        }
      }
    }
    for(const x of [-3.61,3.52]){
      const tint=pick(wood),height=i?3.16:1.89
      const stave=t=>f(x,-3.14,height*t)
      pole(stave(0),stave(.5),1.128,1.324,tint,timber,14)
      pole(stave(.5),stave(1),1.324,1.113,tint,timber,14)
      for(const t of [.05,.464,.899]){
        const r=t>.25&&t<.74?1.344:1.204
        pole(stave(t),stave(t+.064),r,r,metal,iron,14)
      }
      for(let j=0;j<14;j++){
        const a=tau*j/14
        const at=(r,h)=>f(x+r*cos(a),-3.14+r*sin(a),h*height)
        log(at(1.128,0),at(1.324,.5),.031,'#482a1a')
        log(at(1.324,.5),at(1.113,1),.031,'#482a1a')
      }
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
      pole(f(x,y,0),f(x,y,.6),1.18,1.01,metal,iron,16)
      pole(f(x,y,.6),f(x,y,2.7),1.01,1.44,'#46414a',iron,16)
      pole(f(x,y,2.668),f(x,y,2.919),1.514,1.53,metal,iron,16)
      pole(f(x,y,2.92),f(x,y,2.96),1.384,1.38,'#ff6628',fire,16)
      for(let j=0;j<16;j++){
        const a=tau*j/16,u=cos(a),v=sin(a)
        rod(f(x+u,y+v,.6),f(x+u*1.43,y+v*1.43,2.736),.059)
        bulb(f(x+u*1.29,y+v*1.29,2.917),.308,.312,.178,'#433735',stone,6)
      }
      for(let j=0;j<8;j++){
        const t=f(x+R(-.912,.912),y+R(-.884,.884),2.836)
        const h=R(.542,1.694),color=pick(['#ff9021','#fb5014','#ffa32d'])
        const mid=plus(t,.096*cos(j),.089*sin(j),h*.612)
        pole(t,mid,.451,.195,color,ember,7)
        pole(mid,plus(t,.223*sin(j*2),.225*cos(j*3),h),.195,.012,'#ed5519',ember,7)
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
    for(let i=0;i<24;i++){
      const rim=j=>f(6.96,2.69*cos(j*tau/24),8.92+2.69*sin(j*tau/24))
      rod(rim(i),rim(i+1),.168,metal)
    }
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
      tri(up(p,.03),edge(i,7.48,.03),edge(i+1,7.48,.03),'#346168',stone)
      const r=R(1.25,2)
      bulb(edge(i,7.41,.41),r,r,R(.78,1.42),pick(slate),stone,5)
    }
    for(let j=0;j<11;j++){
      const a=-.83+j*.166
      const h=4.24+R(0,2)+4.72*cos(a*2)
      const p=f(6.64*sin(a),6.64*cos(a))
      const tint=pick(slate)
      bulb(up(p,h*.43),2.13,1.79,h*.71,tint,stone,9)
      bulb(up(p,h*.82),1.52,1.58,h*.25,tint,stone,8)
      if(j<3||j>7)gem(up(p,h-1.32),R(1.7,4.33))
    }
    // Keep the seed consumed by the old splash fans isolated from the
    // rest of the cave's dressings. This private stream drives the spray.
    let state=0
    for(let j=0;j<5;j++)state^=floor(random()*0xffffffff)
    const stream=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296)
    for(let j=0;j<72;j++){
      const a=stream()*tau,r=5.3+stream()*1.31
      const q=f(r*cos(a),r*sin(a),.34)
      bulb(q,.12+stream()*.73,.2+stream()*.67,.18+stream()*.65,
        j%3?'#4c5a3f':'#536461',stone,7)
    }
    falls.push(springWater(group,f,stream,clock))
    light(f(0,3,4),3.12,true,5.6)
  }

  // Bake two diffuse falloff fields (lamps and crystals) into the stone.
  // This preserves local colour at every scale with no per-lamp draw calls.
  function finish(){
    const solid=new T.ShaderMaterial({
      side:T.DoubleSide,uniforms:{clock,wall:{value:slatePhoto}},
      vertexShader:`
        uniform float clock; attribute vec3 ore;
        attribute float kind;
        attribute vec2 radiance;
        varying vec3 pos,base;
        varying vec2 spill;
        varying float surface;
        void main(){
          pos=position;base=ore;surface=kind;spill=radiance;
          if(kind>6.5){
            float w=clock*8.1+position.y*3.23+position.z*2.47;
            pos.xz+=vec2(cos(w),sin(w*.8))*.104;
            pos.y+=.233*sin(w)*sin(clock*5.1+position.x);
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
          vec3 light=vec3(.11,.125,.194)+vec3(.88,.76,.63)*lamp*(.37+.68*abs(dot(n,v)));
          light+=(vec3(1.15,.57,.225)*spill.x*firelight + vec3(.216,.534,.817)*spill.y)*(.55+.56*bounce);
          vec3 col=base*light;
          float close=1.-smoothstep(.045,.41,length(fwidth(p)));
          float fresnel=pow(max(0.,1.-abs(dot(n,v))),3.);
          if(surface<.5){
            vec3 wt=n*n;wt*=wt;wt/=dot(wt,vec3(1.));
            vec3 slate=texture2D(wall,pos.xz/19.).rgb*wt.y
              +texture2D(wall,pos.xy/21.).rgb*wt.z+texture2D(wall,pos.zy/21.).rgb*wt.x;
            vec3 tone=mix(vec3(.145,.103,.103),base,.53+.47*abs(n.y));
            col=tone*light*(.24+slate*2.92);
            float coarse=noise(p*.41);
            float band=sin(pos.y*2.7+pos.x*.41+pos.z*.27+coarse*4.);
            float grit=noise(p*4.4);
            float speckle=hash(floor(p*15.));
            float veins=smoothstep(.85,1.,band)*(.82-grit)*.29;
            float seams=smoothstep(.427,.491,abs(fract(pos.y*.78+.12*coarse+.08*grit+band*.06)-.5));
            float damp=smoothstep(.53,.81,coarse+.21*grit-.128*abs(n.y));
            col*=.53+.51*coarse+.32*grit+close*(.09*speckle+veins-.25*seams)-.171*damp;
            col+=vec3(.034,.031,.055)*smoothstep(.943,.999,speckle)*close;
            col+=light*damp*fresnel*(.044+.059*grit);
          }else if(surface<1.5){
            vec2 grainUV=abs(n.y)>.71?pos.xz:vec2(pos.x+pos.z,pos.y);
            float knot=noise(grainUV*vec2(1.3,.436));
            float grain=noise(vec2(grainUV.x*7.26+knot*2.42,grainUV.y*.71));
            float split=noise(grainUV*vec2(42.,1.54)+grain*3.34);
            col*=.86+.241*knot+close*(.41*(grain-.5)+.38*(split-.5));
            col+=vec3(.052,.031,.017)*fresnel;
          }else if(surface<2.5){
            col*=1.12+.23*close*(noise(p*17.)-.5);
          }else if(surface<3.5){
            float patina=noise(p*3.16);
            float scratch=close*(noise(p*vec2(3.6,63.))-.5);
            col*=.77+.42*patina+.292*scratch;
            col+=vec3(.45,.32,.20)*pow(abs(dot(n,normalize(v+vec3(.1,.58,.2)))),22.+19.*patina);
            col+=vec3(.064,.071,.089)*fresnel;
          }else if(surface<4.5){
            col=base*vec3(1.8,1.38,1.21)*firelight;
          }else if(surface<5.5){
            float inclusion=noise(p*vec2(4.,1.63));
            float facet=sin(17.28*pos.y+pos.x*3.81-pos.z*5.25+inclusion*4.18);
            float flash=pow(abs(dot(n,normalize(v+vec3(.3,.53,.16)))),22.);
            col=base*(.24+.57*bounce+.19*inclusion+.07*sin(clock+pos.y));
            col+=vec3(.31,.566,.664)*(flash+.5*fresnel+.14*smoothstep(.849,.994,facet)*close);
          }else if(surface>6.5){
            float flicker=noise(vec2(pos.x+pos.z,pos.y-clock*1.83)*3.);
            col=base*(.97+1.37*flicker);
          }else{
            float f=sin(p.x*2.6+sin(p.y*3.+clock*2.)+clock*1.24)*cos(p.y*1.74-clock);
            col=base*(.36+.41*bounce+.21*f)+.45*pow(max(0.,f),4.);
          }
          col=col*(1.+.13*col)/(1.+.71*col);
          gl_FragColor=vec4(mix(col,vec3(.014,.009,.018),smoothstep(55.,190.,dist)),1.);
          #include <colorspace_fragment>
        }`
    })
    const visible=[]
    for(const [id,{points,albedo,kinds,indices}] of cells){
      const geometry=new T.BufferGeometry()
      const xyz=new T.Float32BufferAttribute(points,3)
      geometry.setAttribute('position',xyz)
      geometry.setIndex(indices)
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
      cells.delete(id)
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
      for(const fall of falls)fall.visible=camera.position.distanceToSquared(fall.geometry.boundingSphere.center)<113**2
      for(const mesh of visible)mesh.visible=mesh.geometry.boundingBox.distanceToPoint(camera.position)<194
    }
  }
  return {tri,quad,lantern,log,gem,stalactite,home,box,bulb,pole,light,shaft,spring,smith,store,chandelier,finish}
}
