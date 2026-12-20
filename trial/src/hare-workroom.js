// An upper room beyond the pantry. Loft perpendicular to the main den
// from its exact wall vertices, leaving an uninterrupted floor underfoot.
export const arch={start:26,end:33,top:16,centre:1.35}
const {sin,cos,PI,abs,pow,max,min,sqrt}=Math
const tau=2*PI
export function roomWidth(x){
  if(x<=15)return 3
  if(x<18)return 3+3.7*sin((x-15)*PI/6)**1.65
  return 7.63*sqrt(max(.0001,1-((x-23)/9.5)**2))
}

export function workroom({rim,vertex,faces,box,ball,disk,connect,block,cast,size,rnd}){
  const {start,end,top,centre:z}=arch
  const seam=rim.map(row=>row[start]).concat(rim[top].slice(start+1,end),
    rim.slice().reverse().map(row=>row[end]))
  const n=seam.length-1,point=(x,i)=>{
    const f=i/n,a=f*PI,b=sin(a),c=cos(a)
    const r=roomWidth(x),h=min(1,r/3)*(x<=15?7.56:min(size-.35,7.56+.57*(r-3)))
    return [x,h*pow(b,.91),z+r*Math.sign(c)*pow(abs(c),.84)]
  }
  let last=seam
  const link=row=>{
    for(let i=1;i<row.length;i++)faces.push(last[i-1],row[i-1],row[i],last[i-1],row[i],last[i])
    last=row
  }
  for(let j=0;j<=45;j++){
    const x=13.48+(32.5-13.48)*sin(PI*j/90)
    const row=[]
    for(let i=0;i<=n;i++){
      const [,h,v]=point(x,i),q=PI*i/n
      const k=(.037*sin(8*q+1.6*x)+.018*cos(2.7*x-3*q)+.019*rnd())*min(1,(x-13.48)*.6)
      row.push(vertex(x,h*(1+k),v+(v-z)*k,-max(0,x-27)/5.5,-sin(q),-cos(q),
        '#a86c43',(.83+.2*rnd())*min(1,.35+.29*h)))
    }
    link(row)
  }
  // Round end cap, two bent oak jambs, iron clamps and brass bolt heads.
  link(Array(n+1).fill(vertex(32.51,0,z,-1,0,0,'#593723')))
  for(const x of [13.64,15]){
    for(let i=0;i<n;i++){
      const p=point(x,i),q=point(x,i+1)
      connect('#694025',p,q,.225)
      if(i%8===3){
        connect('#493931',p,q,.25)
        ball('#ce9254',x-.244,p[1],p[2],.064,.068,.069)
      }
    }
    for(const v of [z-3,z+3])disk('#6d5a49',x,.26,v,.41,.53)
  }

  // Wool rug with a broken diamond border. The ruffled hem and bright
  // centre leave darker contact patches beneath the paws and basket.
  let previous
  for(let i=0;i<=38;i++){
    const row=[],r=(i+.01)/38
    for(let j=0;j<=96;j++){
      const a=j*tau/96
      const d=abs((j%8)-4)+abs(i-30)
      const dye=d<=4?(d>2?'#d9ad6d':'#773726'):i<25?'#38605a':i<35?'#9e4431':'#ceb072'
      const u=24.6+4.5*r*cos(a),v=z+3.78*r*sin(a)
      const shadow=max(.21,1-.9*Math.exp(-.44*((u-25.45)**2+(v-1.4)**2))-
        .9*Math.exp(-1.2*((u-23.63)**2+(v-3.92)**2)))
      row.push(vertex(u,.042+.009*sin(a*16+i*3),v,0,1,0,dye,shadow*(.78+.3*rnd())))
      if(i&&j)faces.push(previous[j-1],row[j],row[j-1],previous[j-1],previous[j],row[j])
    }
    previous=row
  }

  // Spinning wheel on a trestle. Two rims, paired spokes, hub,
  // treadle, flyer, bobbin and a belt running to the spindle.
  const oak='#77452a',honey='#b47a43',linen='#e8cc9f'
  const hub=[26.8,2.94,-2.81],wheel=(x,r,a)=>[x,hub[1]+r*cos(a),hub[2]+r*sin(a)]
  for(const s of [-1,1]){
    const x=hub[0]+.34*s
    connect(oak,[x,.48,hub[2]],[x,3.13,hub[2]],.14)
    for(let i=0;i<36;i++){
      const a=i*tau/36,b=(i+1)*tau/36
      connect(honey,wheel(hub[0]+s*.077,1.76,a),wheel(hub[0]+s*.077,1.76,b),.086)
      if(i%3===0&&s===1){
        connect(oak,hub,wheel(hub[0],1.75,a),.065)
        connect(honey,wheel(hub[0],.45,a),wheel(hub[0],1.01,a),.091)
      }
    }
    for(const v of [-4.32,-1.52])connect(oak,[x,.62,v],[x+.28*s,0,v+.13*s],.112)
  }
  connect(honey,[26.05,2.94,-2.81],[27.51,2.94,-2.81],.169)
  box(honey,26.8,.66,-2.94,1.16,.24,4.27)
  box(oak,26.16,.21,-3.32,.51,.11,1.9,[-.116,0,0])
  connect(oak,[26.09,.31,-2.41],[26.09,2.94,-2.81],.078)
  disk(oak,26.8,1.27,-4.92,.093,1.12)
  connect(linen,[26.8,1.84,-5.31],[26.8,1.84,-4.53],.207)
  for(const s of [-1,1]){
    connect(honey,[26.8,1.84,-4.92+.38*s],[26.8,1.84,-4.92+.43*s],.306)
    connect(linen,[26.8,1.84+.21*s,-4.92],[26.8,2.94+1.74*s,-2.81],.02)
  }
  block(26.8,-2.81,1.85)

  // Willow hamper of hand-dyed yarn. A few loose strands cross each ball.
  const bx=23.63,bz=3.92
  for(let i=0;i<8;i++){
    const r=.62+.045*i
    ball(i%2?'#ad6f34':'#784222',bx,.13+i*.147,bz,r,.122,r)
  }
  for(let i=0;i<18;i++){
    const a=tau*i/18
    connect('#e0a967',[bx+.58*cos(a),.05,bz+.58*sin(a)],[bx+.94*cos(a),1.21,bz+.94*sin(a)],.04)
  }
  for(const [i,tone] of ['#b65b38','#507778','#ce963c','#f6e3c7'].entries()){
    const a=i*tau/3,x=bx+.48*cos(a),v=bz+.48*sin(a),h=i===3?1.68:1.21
    const u=i===3?bx:x,w=i===3?bz:v
    ball(tone,u,h,w,.42,.44,.42)
    for(let j=-2;j<3;j++)ball(tone,u,h,w,.44-.014*abs(j),.456-.013*abs(j),.065,[a,.5+.27*j,.51])
  }
  for(const s of [-1,1]){
    const tip=[bx+.45*s,2.5+.14*s,bz+.51]
    connect(honey,[bx,1.22,bz],tip,.031)
    ball(oak,...tip,.081,.081,.081)
  }
  block(bx,bz,.96)

  // A low oak settle with a patchwork throw, a stack of linen and bowls.
  box(oak,30.58,1.87,z,.32,3.17,5.32)
  box(honey,29.4,.91,z,2.67,.28,5.8)
  for(const side of [-1,1]){
    for(const x of [28.36,30.46])disk('#734229',x,1.23,z+side*2.66,.148,2.46)
    connect(honey,[28.31,2.42,z+side*2.66],[30.6,2.42,z+side*2.66],.165)
    block(29.53,z+side*1.42,1.45)
  }
  ball('#aaa570',29.36,1.29,z,1.42,.41,2.72)
  for(let i=0;i<5;i++){
    const v=z-1.94+.42*i
    const tone=['#854234',linen,'#557769','#c3883a','#783e2d'][i]
    ball(tone,29.2,1.55,v,1.25,.224,.29)
    ball(tone,28.07,1.05,v,.22,.69,.29,[0,0,-.17])
  }
  for(let i=0;i<3;i++)ball(i===1?'#7d4830':linen,29.45,1.76+.32*i,z+1.73,.85,.229,.58)
  cast(29.3,z,3.17)

  // Bundles of drying leaves hanging over the earthen alcove.
  connect('#573820',[28.64,5.63,z-3.9],[28.64,5.63,z+3.9],.112)
  for(let i=0;i<6;i++){
    const v=z-3.2+1.27*i,base=5.46-.36*rnd()
    connect(linen,[28.64,5.69,v],[28.64,base,v],.034)
    for(let j=0;j<7;j++){
      const a=j*2.4,k=.46+.53*rnd(),u=28.64+.28*sin(a),w=v+.28*cos(a)
      connect('#856033',[28.64,base,v],[u,base-k,w],.025)
      ball(j%3?'#788547':'#a5a95a',u,base-k,w,.118,.38,.081,[.46,a,.29])
    }
  }
}
