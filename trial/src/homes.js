import {trunk,sill} from './squirrel-tree.js'
import {houseProfile} from './house-profile.js'
import {buildVillage,houseFinish} from './village05.js'
import {buildBurrows} from './burrows.js'
import * as THREE from 'three'
import {buildLodge} from './lodge.js'

// Buildings and forest homes. Local +Z is the front. Dimensions here are
// in atlas units, including the widths measured from individual roof rings.
export function buildHomes(c) {
  const V = THREE.Vector3
  const { PI, sin, cos, atan2, hypot } = Math
  const tau = PI * 2, rand = c.rng(712)
  const picks = list => list[Math.floor(rand()*list.length)]
  const areas = new Map(), views = {}
  let buckets
  // The nest and perch remain stationary. Keep the articulated pieces
  // in their own small buffers rather than uploading all the homes again.
  const litPanes=[]
  const movements=[],soft=new THREE.SphereGeometry(1,14,10)
  let moving=null
  function hinge(x,h,z,action) {
    const basis=frame.clone().multiply(new THREE.Matrix4().makeTranslation(x,h,z))
    const joint={action,basis,point:new V().setFromMatrixPosition(basis),inverse:basis.clone().invert(),parts:[]}
    movements.push(joint)
    moving=joint
    return joint
  }
  const step=new THREE.Object3D(),pose=new THREE.Matrix4()
  function update(camera,t=0){
    village.update(camera,t)
    const light=c.group.parent?.userData.outdoor?.light.value??1
    for(const {material,glow} of litPanes){
      material.color.setRGB(1,.89+.11*light,.65+.35*light)
      glow.visible=light<.95
      glow.material.uniforms.warmth.value=1-light
    }
    for(const {action,basis,point,parts} of movements){
      if(camera.position.distanceToSquared(point)>150*150)continue
      step.position.set(0,0,0);step.rotation.set(0,0,0);step.scale.setScalar(1)
      action(step,t);step.updateMatrix()
      for(const [batch,i,local] of parts){
        batch.setMatrixAt(i,pose.copy(basis).multiply(step.matrix).multiply(local))
        batch.instanceMatrix.needsUpdate=true
      }
    }
  }
  const boxShape = new THREE.BoxGeometry()
  const bud = new THREE.IcosahedronGeometry(1,0)
  const round = new THREE.IcosahedronGeometry(1,1)
  const crown = round.clone(), leavesCluster = bud.clone()
  const logShape = new THREE.CylinderGeometry(1,1,1,7)
  const taper = new THREE.CylinderGeometry(.57,1,1,8)
  const cone = new THREE.ConeGeometry(1,1,6)
  const post = new THREE.CylinderGeometry(1,1,1,16)
  const board = new THREE.BoxGeometry() // glowing window panes
  const frame = new THREE.Matrix4()
  const up = new V(0,1,0)
  const oak = ['#a66236','#bb743b','#91542b','#a95c2d','#b56e33']
  const bark = ['#683f29','#73432b','#86492e','#925730','#784529']
  const stone = ['#837974','#9b9689','#b3a593','#a79a86','#776f69']
  const leaves = ['#8eaf42','#91b539','#5d9034','#6b9d3b','#78a031','#46813b']
  const dark = '#492d24', edge = '#633922', brass = '#e4a641'
  const aim = (id,x,y,tx,ty,height) => {
    views[id] = [x,y,tx,ty,atan2(height - c.base(x,y) - 1.1/c.unit,hypot(x-tx,y-ty))]
  }

  // One batch per reusable shape, independent of the number of buildings.
  function locate(x,y,h,s=1,angle=0) {
    // Keep instances near each other so that the renderer discards distant
    // houses and animals outside the camera frustum as whole groups.
    const area = (x<400?'west':x<1100?'middle':'east') + (y>615?'N':'S')
    if(!areas.has(area)) areas.set(area,new Map())
    buckets=areas.get(area)
    frame.makeRotationY(angle).scale(new V(s,s,s)).setPosition(x,h,-y)
  }
  function add(shape,color,x,h,z,w,t,d,rotation) {
    const m = new THREE.Matrix4()
    if (rotation) {
      if (rotation.isQuaternion) m.makeRotationFromQuaternion(rotation)
      else m.makeRotationFromEuler(new THREE.Euler(...rotation))
    }
    m.scale(new V(w,t,d)).setPosition(x,h,z).premultiply(frame)
    if(moving&&shape===round)shape=soft
    if (!buckets.has(shape)) buckets.set(shape,[])
    buckets.get(shape).push([m,color,moving])
  }
  function box(color,...pose) { add(boxShape,color,...pose) }
  function ball(color,...pose) { add(round,color,...pose) }
  function bunch(color,...pose) { add(bud,color,...pose) }
  function canopy(color,...pose) { add(crown,color,...pose) }
  function fronds(color,...pose) { add(leavesCluster,color,...pose) }
  function stick(color,a,b,r,shape=logShape) {
    const dir = new V(...b).sub(new V(...a)), length = dir.length()
    const mid = new V(...a).addScaledVector(dir,.5)
    add(shape,color,mid.x,mid.y,mid.z,r,length,r,
      new THREE.Quaternion().setFromUnitVectors(up,dir.normalize()))
  }
  function door(x,y,z,w,h,timber='#9e5225') {
    const r=w*.5, spring=y+h-r
    box(dark,x,y+(h-r)/2,z,w*1.12,h-r,.35)
    ball(dark,x,spring,z,r*1.13,r*1.13,.19)
    const n=7
    for(let i=0;i<n;i++){
      const u=(2*i+1)/n-1
      const plank=h-r+r*Math.sqrt(1-u*u)
      box(i%2?timber:picks(oak),x+r*u,y+plank/2,z+.18,w/n*.94,plank,.18)
    }
    for (const side of [-1,1]) {
      stick(edge,[x+side*r,y,z+.26],[x+side*r,spring,z+.26],w*.062)
    }
    for(let j=0;j<10;j++){
      const p=t=>[x+r*cos(t),spring+r*sin(t),z+.26]
      stick(j%2?edge:'#774221',p(j*PI/10),p((j+1)*PI/10),w*.065)
    }
    for(const k of [.18,.62]) {
      box('#503326',x-r*.55,y+h*k,z+.32,w*.38,w*.07,.10)
      ball(brass,x-r*.3,y+h*k,z+.39,w*.026,w*.026,w*.026)
    }
    ball(brass,x+.28*w,y+h*.43,z+.36,w*.067,w*.067,w*.067)
    box('#95745a',x,y,z+.58,w*1.27,.34,1.55)
  }
  function window(x,h,z,w) {
    box(dark,x,h,z,w*1.3,w*1.4,.36)
    add(board,'#ffda89',x,h,z+.21,w,w*1.1,.1)
    box(edge,x,h,z+.34,.32,w*1.18,.2)
    box(edge,x,h,z+.34,w*1.12,.32,.2)
    box('#ad6131',x,h-w*.7,z+.28,w*1.52,.44,.78)
    for(const a of [-1,1]) box('#416155',x+a*w*.85,h,z+.1,w*.38,w*1.2,.24)
  }

  // The fronts face the village commons. The Fox and Wolf houses are
  // respectively log-built and stone, following illustration 17.
  const villageDoors=[],houseDoors={}
  const cottages=['Дом углежога','Дом пекаря','Дом кузнеца','Дом ткачихи','Дом пасечника',
    'Дом пильщика','Дом гончара','Дом травницы','Дом повара','Дом часовщика']
  // A continuous gable closes the roof down to the wall return. The two
  // overhangs belong to the roof, never to the upstairs floor plan.
  const gableProfile=new THREE.Shape()
  gableProfile.moveTo(-1,0)
  gableProfile.lineTo(1,0)
  gableProfile.lineTo(1,.16)
  gableProfile.lineTo(0,1)
  gableProfile.lineTo(-1,.16)
  gableProfile.closePath()
  const gable=new THREE.ExtrudeGeometry(gableProfile,{depth:1,bevelEnabled:false})
  c.layers.roof.forEach((f,i)=>{
    const id=+f.properties.link,wolf=id===33,fox=id===32
    const {x,y,w,depth,front,half,z,h,run,rise,scale,vertical,thickness}=houseProfile(c,i)
    const floor=c.base(x,y)
    locate(x,y,floor,scale,front===1?0:PI)
    frame.scale(new V(1,vertical/scale,1))
    c.box(x,y,half*scale,z*scale)
    c.shadow(x,y,w*.78*scale,depth*.78*scale)
    box('#655244',0,-.95,0,w*.89,4,depth*.87)
    box(wolf?'#786c62':fox?'#8c542d':picks(['#e2bb7b','#fff0bd','#ebcb99','#dca96d']),0,h/2,0,half*2,h,z*2)
    if(fox){
      for(let j=0;j<10;j++)for(const sign of [-1,1]){
        const height=.66+1.3*j
        stick(picks(oak),[-half-1.2,height,z*sign],[half+1.2,height,z*sign],.83)
        stick(picks(oak),[half*sign,height,-z-1.2],[half*sign,height,z+1.2],.83)
      }
    }else if(wolf){
      for(let j=0;j<8;j++)for(const sign of [-1,1]){
        for(let k=0;k<10;k++){
          const width=half/5, f=(k+.4+(j%2)*.2)/5-1
          box(picks(stone),half*f,1+j*1.84,z*sign,width-.15,1.71,1+rand()*.35)
          box(picks(stone),half*sign,1+j*1.84,z*f,1+rand()*.35,1.71,z/5-.15)
        }
      }
    }
    for(const sign of [-1,1]) {
      for(const side of [-1,1])box(edge,side*half,h/2,sign*z,1.38,h,1.38)
      box(edge,0,h-1,sign*z,2*half+1.8,1.5,1.4)
      box('#55331d',sign*half,h-2,0,1.32,1.25,2*z)
      box('#4e3526',sign*(half+.15),h*.5,0,.4,5.7,5)
      add(board,'#ffcf6c',sign*(half+.85),h*.5,0,.13,4.45,3.78)
      box(edge,sign*(half+.96),h*.5,0,.2,4.6,.35)
      box(edge,sign*(half+.96),h*.5,0,.2,.35,4)
    }
    const face=z+((wolf||fox) ? .9 : .34)
    const ty=y-front*(face+.36)*scale
    const exterior={id:id===4?villageDoors.length+1:id,name:id===4?cottages[villageDoors.length]:c.names[id],
      x,y:ty-front*7.5,tx:x,ty,z:floor,front}
    if(id===4)villageDoors.push(exterior)
    else houseDoors[id]=exterior
    door(0,.24,face,5.7,9.7,wolf?'#703825':'#984d28')
    for (const side of [-1,1]) {
      const u=half*side*.62
      window(u,h*.52,face,3.68)
      if(fox||i%2===0){
        box('#73402c',u,h*.52-2.8,face+.84,5.2,1.22,1.7)
        for(let k=-2;k<=2;k++){
          const t=h*.52-1.95+rand()*.44
          fronds(picks(leaves),u+k,t,face+1.22,.86,.73,.73)
          fronds(picks(['#ffe982','#f57839','#f1b33f']),u+k,t+.48,face+1.38,.48,.42,.46)
        }
      }
      box('#5a331e',u,h*.47,-z-.28,4.85,5.4,.68)
      add(board,'#ffdc84',u,h*.47,-z-.72,3.8,4.25,.18)
      box(edge,u,h*.47,-z-.86,.33,4.44,.21)
      box(edge,u,h*.47,-z-.86,3.92,.33,.21)
    }
    const angle=atan2(rise,run),length=hypot(run,rise)
    add(gable,wolf?'#87766a':fox?'#aa673b':'#bd7843',0,h,-z,half,rise,z*2)
    // A carved sunburst above the round attic light.
    for(const sign of [-1,1]){
      const face=sign*(z+.13)
      for(const side of [-1,1]){
        stick(edge,[side*(half-1),h,face],[side*2.09,h+rise-2.1,face],.37)
        stick(edge,[side*4.3,h,face],[side*4.3,h+rise*.67,face],.29)
      }
    }
    for(let k=0;k<=10;k++){
      const a=k*PI/10
      const ray=d=>[cos(a)*d,h+3+sin(a)*d,z+.43]
      stick(k%2?edge:'#f3b760',ray(2.33),ray(k%2?3.02:3.57),.12)
    }
    ball(dark,0,h+3,z+.28,2.15,2.15,.4)
    ball('#ffd384',0,h+3,z+.43,1.63,1.63,.45)
    box(edge,0,h+3,z+.88,.39,3.65,.15)
    box(edge,0,h+3,z+.88,3.65,.39,.15)
    const tiles=wolf?['#8d5932','#ac6b37','#a76631']:fox?['#96542b','#ad6937','#bb7940']:
      i%4===0?['#476458','#527766','#3e615e']:['#ad4128','#ba512b','#d6733b','#a34428']
    for(const side of [-1,1]) {
      const tilt=[0,0,-side*angle]
      box(edge,side*run*.5,h+rise*.5,0,length+1,thickness,depth,tilt)
      for(let j=0;j<6;j++){
        const u=(j+.5)/6
        box(picks(tiles),side*run*u,h+rise*(1-u)+1.14,0,length/6+1.1,1,depth,tilt)
      }
      for(const sign of [-1,1]){
        box('#713824',side*run*.5,h+rise*.5+.45,sign*depth/2,length+3,1.8,1.2,tilt)
        box('#e2b16f',side*run*.5,h+rise*.5+.49,sign*(depth/2+.63),length+2,.35,.13,tilt)
      }
    }
    stick(edge,[0,h+rise+1,-depth*.53],[0,h+rise+1,depth*.53],1)
    box('#855848',-run*.5,h+rise*.86,-z*.43,3.9,rise,4.1)
    box('#63392c',-run*.5,h+rise*1.36,-z*.43,4.7,1.25,5)
    box('#3f281e',-run*.5,h+rise*1.36+.66,-z*.43,3.5,.2,3.5)
    for(let j=0;j<4;j++){
      box(j%2?'#a46c57':'#a56040',-run*.5+.82*(1-2*(j%2)),h+rise*1.36-1.2-j*1.29,-z*.43+2.03,1.8,1.11,.19)
    }
    if(id!==4){
      const vx=wolf?x+29*scale:x-21*scale
      aim(id,vx,Math.max(3,y-47*scale),x,y,(wolf?14:11)*scale+floor)
    }
  })
  // A view along the open lane between the two ranks of houses.
  aim(4,735,970,735,984,c.base(735,984)+3.7)
  const fence=c.layers.fence[0].geometry.coordinates
  const village=buildVillage(c,villageDoors)
  Object.defineProperties(views,{villageDoors:{value:villageDoors},houseDoors:{value:houseDoors},
    village:{value:village},update:{value:update}})
  {
    const [x1,y1]=fence[0],[x0,y0]=fence.at(-1)
    const w=hypot(x1-x0,y1-y0)/2, x=(x1+x0)/2,y=(y1+y0)/2,h=c.base(x,y)
    const angle=atan2(y1-y0,x1-x0), s=c.scale(5)
    locate(x,y,h,1,angle)
    for(const side of [-1,1]){
      box('#6b3522',w*side,9*s,0,2.6*s,21*s,2.6*s)
      for (const t of [1,15])box('#b46936',w*side,t*s,0,2.75*s,1.35*s,2.75*s)
      c.block(x+side*w*cos(angle),y+side*w*sin(angle),1.9*s)
      stick('#ab622d',[side*w,12*s,0],[side*(w-5),17*s,0],.8)
      box('#ac5525',0,20*s,side*2,w*2+6*s,.89*s,5.5,[side*.5,0,0])
      // Keep a narrow passage through the partly open leaves.
      const leaf=angle+side*.79
      const ax=x+side*w*cos(angle),ay=y+side*w*sin(angle)
      locate(ax,ay,h,1,leaf)
      for(let k=0;k<7;k++)box(picks(oak),0,7*s,-.86-k*1.51,.85,14.3*s,1.55)
      for(let k=0;k<2;k++){
        box(edge,0,(1.1+11.4*k)*s,-5.35,1.07,.91,10.5)
        for(let j=0;j<6;j++)ball('#342d25',.57*side,(1.1+11.4*k)*s,-1.33-j*1.61,.143,.163,.163)
      }
      stick(edge,[side*.45,1.4*s,-1],[side*.45,12.22*s,-9.86],.39)
      c.box(ax-5.35*sin(leaf),ay+5.35*cos(leaf),.69,5.4,leaf)
      locate(x,y,h,1,angle)
    }
    box(edge,0,17*s,0,2*w+4,2.7*s,2.6)
    box('#793c1e',0,21*s,0,2*w+7,1.46,1.34)
    aim(5,x+17*sin(angle),y-17*cos(angle),x,y,h+8*s)
    const [fx,fy]=c.sites[6]
    aim(6,738,914,fx+8,fy,c.base(fx,fy)+8.5)
  }

  buildBurrows(c,views,{add,box,locate,stick,taper,post,aim})
  const lodge=buildLodge(c)
  views[7]=lodge.view
  Object.defineProperty(views,'lodge',{value:lodge})

  // Reed nest built from crossing bent twigs. Duck with folded wings.
  {
    const [x,y]=c.sites[15],s=.72*c.scale(15),h=.09
    locate(x,y,h,s,PI)
    // The woven raft of bent reeds floats just above the water. Extend
    // individual stems out of the rim, leaving a tangled, uneven edge.
    ball('#5f472e',0,.07,0,3.3,.70,3.24)
    ball('#785536',0,.46,0,2.95,.48,2.94)
    const straw=['#ae7c40','#846035','#dec38a','#b88d47','#76472a','#d4a34e']
    for(let i=0;i<76;i++){
      const t=i*tau/76, r=3.15+rand()*1.02
      const l=rand()*1.18
      stick(picks(straw),[2.18*cos(t),-.21,2.1*sin(t)],
        [(r+l)*cos(t+.52),.04+rand()*.51,(r+l)*sin(t+.52)],.071+rand()*.084,taper)
    }
    for(let j=0;j<114;j++){
      const t=j*tau/37,r=2.38+rand()*.72,e=rand()*.69+.32
      const end=[(r+.64)*cos(t+.94),e+rand()*.53,(r+.64)*sin(t+.94)]
      stick(picks(straw),[r*cos(t),e,r*sin(t)],end,.085+rand()*.058,taper)
      if(j%3===0)stick('#baac69',end,[end[0]+rand()-.5,end[1]+rand()*.72,end[2]+rand()-.5],.046)
    }
    for(const side of [-1,1])ball('#e3dfc0',side*1.3,1.3,1.4,.48,.61,.46)
    hinge(0,1.34,0,(bone,t)=>{
      bone.position.y=.038*sin(t*2.16)
      bone.rotation.z=.031*sin(t*1.44)
      bone.scale.y=1+.024*sin(t*2.16)
    })
    ball('#865333',0,1.98,0,2.1,1.24,1.13)
    bunch('#684326',1.8,2.34,0,1.18,.5,.8,[0,0,.33])
    for(const side of [-1,1]){
      ball('#b27f4d',.32,2.11,side*.81,1.6,.83,.46,[0,0,.15])
      ball('#384e49',1.15,2.11,side*1.15,.67,.22,.12,[0,0,.16])
    }
    hinge(-1.27,2.65,0,(bone,t)=>{
      bone.position.y=.038*sin(t*2.16)
      bone.rotation.y=.43*sin(t*.85)+.265*sin(t*1.54)
      bone.rotation.z=.067*sin(t*1.43)+.32*Math.pow(.5+.5*sin(t*.86),12)
    })
    ball('#ba8543',-1.27,3,0,.75,1.23,.74)
    ball('#946035',-1.5,3.73,0,.91,.93,.86)
    ball('#f9ac39',-2.41,3.54,.27,.7,.2,.45,[0,.4,0])
    for(const side of [-1,1]){
      ball('#ebc984',-1.65,3.96,side*.74,.6,.2,.1)
      ball('#231916',-1.82,3.91,side*.8,.144,.154,.125)
      ball('#ffffff',-1.86,3.96,side*.92,.049,.044,.03)
    }
    moving=null
    c.block(x,y,2.6*s);c.shadow(x,y,5*s)
    views[15]=[x+1.55*s,y+9.8*s,x,y,-.285,h+5.12*s]
  }

  // Raised squirrel house and immense spreading canopy, page 7.
  {
    const [x,y]=c.sites[23],s=c.scale(23),h=c.base(x,y)
    locate(x,y,h,s)
    // The tallest ordinary fir is 63 units × max scale × max stretch.
    const height=3*63*1.24*1.23
    const seed=c.rng(2307)
    const choose=palette=>palette[Math.floor(seed()*palette.length)]
    const radial=(a,r,z)=>[r*cos(a),z,r*sin(a)]
    const tone=['#714225','#916036','#88552f','#754426','#805029','#a56b39']
    // Continuous fluting from the root flare to the crown. Twist each
    // successive ring to carry the grain around the bends of the trunk.
    const ribs=52, positions=[],colors=[]
    const grain=Array.from({length:ribs},()=>[.96+seed()*.082,choose(tone)])
    const rings=trunk.map(([z,r,dx,dz],i)=>grain.map(([factor],j)=>{
      const a=tau*j/ribs+.043*sin(i*1.33)+.018*cos(j+i*.42)
      const k=factor+(i<3?.1*(3-i)*cos(11*a):0)
      return [dx+k*r*cos(a),z,dz+k*r*sin(a)]
    }))
    for(let i=1;i<rings.length;i++)for(let j=0;j<ribs;j++){
      const k=(j+1)%ribs,a=rings[i-1],b=rings[i]
      const tint=new THREE.Color(grain[j][1]).multiplyScalar(.9+.18*seed())
      positions.push(...a[j],...b[j],...a[k],...a[k],...b[j],...b[k])
      for(let n=0;n<6;n++)colors.push(...tint)
    }
    const wood=new THREE.BufferGeometry()
    wood.setAttribute('position',new THREE.Float32BufferAttribute(positions,3))
    wood.setAttribute('color',new THREE.Float32BufferAttribute(colors,3))
    wood.computeVertexNormals()
    const bole=new THREE.Mesh(wood,new THREE.MeshLambertMaterial({vertexColors:true}))
    bole.name='Огромное дерево / ствол'
    bole.applyMatrix4(frame)
    c.group.add(bole)
    for(let j=0;j<11;j++){
      const a=tau*j/11
      stick(choose(tone),radial(a,7.5,8),radial(a-.08,11,2),1.86,taper)
      stick(choose(tone),radial(a-.08,11,2),radial(a+.13,15+4*seed(),-1.7),1.32,taper)
    }
    const shade=['#35623a','#3c7339','#457934','#538237']
    const sunny=['#6a9436','#86ae42','#739c3e','#99b74d']
    function spray([a,b,d],r){
      canopy(choose(shade),a,b,d,r,.79*r,.96*r)
      for(let j=0;j<6;j++){
        const ang=tau*(j+seed()*.51)/6
        const u=a+r*.69*cos(ang),v=d+r*.69*sin(ang),t=b+r*(seed()*.47-.14)
        canopy(choose(j%3?shade:sunny),u,t,v,r*.58,r*.56,r*.59)
        for(let k=0;k<3;k++){
          const q=ang+(k-1)*.85
          fronds(choose(k===1?sunny:shade),u+.44*r*cos(q),t+(seed()-.3)*r*.63,
            v+.44*r*sin(q),r*.31,r*.28,r*.31)
        }
      }
    }
    // Boughs branch out into a broad lower skirt and a sunlit upper crown.
    for(let j=0;j<26;j++){
      const a=j*2.4+seed()*.32
      const level=65+j*5.61+seed()*7
      const r=35+34*sin((j+4)*PI/31)+12*seed()-Math.max(0,j-13)*1.9
      const bend=radial(a+.25,r*.42,level+17+seed()*10)
      const elbow=radial(a,r*.82,level+29+seed()*9)
      const tip=radial(a+.07,r,level+49+seed()*11)
      const k=trunk.findIndex(p=>p[0]>level)
      const p=trunk[k-1],q=trunk[k],f=(level-p[0])/(q[0]-p[0])
      const start=[p[2]+f*(q[2]-p[2]),level,p[3]+f*(q[3]-p[3])]
      stick(choose(tone),start,bend,3.74,taper)
      stick(choose(tone),bend,elbow,2.56,taper)
      stick(choose(tone),elbow,tip,1.72,taper)
      const fork=radial(a-.38,r*1.12,level+39+seed()*12)
      stick(choose(tone),elbow,fork,1.35,taper)
      spray(tip,19+seed()*6)
      spray(fork,10+seed()*6)
      if(j%2===0) spray([bend[0],bend[1]+12,bend[2]],17+seed()*5)
    }
    for(let j=0;j<5;j++)spray(radial(j*tau/5,22,244+13*seed()),22)
    canopy('#7ea538',0,height-29,0,32,29,32)
    for(let j=0;j<8;j++)canopy(choose(sunny),24*cos(j*.785),262+5*seed(),24*sin(j*.785),15,14,15)
    // The fork, its perch and the hollow follow the bend of the trunk at
    // 49.5 plan units above the roots (about 12 m at the trial scale).
    const rise=h+(sill-13.5)*s
    const ax=x+.9*s,ay=y+.94*s
    locate(ax,ay,rise,s)
    for(const side of [-1,1]){
      const crook=[side*14,28+side*2,-2]
      stick('#764223',[side*4,20,-1],crook,2.5,taper)
      for(let j=0;j<3;j++){
        const fork=[side*(17+j*3),33+j,-4+j*3]
        const tip=[side*(22+seed()*6),34+seed()*6,-8+j*6]
        stick(choose(bark),crook,fork,1.14,taper)
        stick(choose(bark),fork,tip,.78,taper)
        spray(tip,4.5+seed()*1.83)
      }
    }
    // Grow a thick bough out of the left of the trunk, with a low fork
    // behind the squirrel and irregular roots around its junction.
    stick('#734321',[-2,7.5,2.4],[-7.6,12.7,1.1],2.46,taper)
    stick('#75492d',[-4,10.5,1],[-10.4,14,1],2.06,taper)
    stick('#6e4225',[-10.4,14,1],[-19,14,0],1.25,taper)
    stick('#815231',[-18,14,0],[-22,16,-2],.76,taper)
    stick('#835029',[-14,13.9,.6],[-18.7,16.4,-4.7],.53,taper)
    stick('#774627',[-18.7,16.4,-4.7],[-21.3,18.4,-4.2],.34,taper)
    spray([-24,16.2,-2],2.9)
    // Scale around the animal's feet to keep them on the same perch.
    const animal=.7
    locate(ax-11.8*(1-animal)*s,ay-(1-animal)*s,rise+14.9*(1-animal)*s,s*animal)
    const squirrelBody=hinge(-12,15.4,1,(bone,t)=>{
      bone.scale.y=1+.027*sin(t*3.95)
    })
    ball('#b14f1e',-12,16.5,1,1.61,1.96,1.23,[0,0,-.45])
    ball('#edba75',-10.98,16.32,1.4,.71,1.26,.92,[0,0,-.43])
    const squirrelHead=hinge(-10.99,17.1,1,(bone,t)=>{
      bone.rotation.z=.105*sin(4.97*t)-.15*Math.sin(t*1.5)
      bone.rotation.y=.37*sin(1.45*t)+.08*sin(4*t)
      bone.position.y=.058*sin(3.95*t)
    })
    ball('#c56226',-10.55,18,1,1.15,1.07,1.13)
    ball('#f6c082',-9.72,17.81,1,.74,.57,.68)
    ball('#43201a',-9.13,17.91,1,.23,.24,.23)
    hinge(-13.28,16.35,1,(bone,t)=>{
      bone.rotation.z=.174*sin(2.15*t)+.064*sin(5.4*t)
      bone.rotation.x=.187*sin(1.43*t)
    })
    ball('#a74315',-14.26,17.88,.9,1.64,3.08,1.54,[0,0,.39])
    ball('#c4581c',-14.83,20.26,.91,1.93,1.66,1.55)
    ball('#e98230',-13.69,20.2,.92,1.56,1.21,1.46)
    for(const side of [-1,1]){
      moving=squirrelHead
      add(cone,'#a83c12',-10.85,19.1,1+side*.6,.52,1.52,.42,[0,0,.21])
      ball('#150f0b',-10.11,18.13,1+side*.97,.237,.238,.203)
      ball('#fff8d1',-10.02,18.23,1+side*1.11,.083,.082,.074)
      moving=null
      ball('#a13f15',-11.7,15.36,1+side*.86,1.32,.56,.57)
      moving=squirrelBody
      ball('#a74816',-10.47,16.81,1+side*.69,.86,.36,.33,[0,0,-.2])
    }
    moving=null
    const house=c.scale(22)*.79
    locate(ax,ay,h+sill*s,house)
    // Anchor against the trunk regardless of the per-feature size setting.
    const z=7.2*s/house
    ball('#522d19',0,3.15,z-.54,2.87,3.99,1.12)
    for(const side of [-1,1]){
      const arch=[[side*2, -1.7,z-1.25],[side*2.75,1.8,z-.47],
        [side*2.62,4.45,z-.35],[side*1.75,6.32,z-.4],[side*.37,7.28,z-.7]]
      for(let i=1;i<arch.length;i++)
        stick(i%2?'#916037':'#7f4f2a',arch[i-1],arch[i],.68,taper)
    }
    door(0,0,z+.55,4.1,6.36,'#7f4322')
    c.block(x,y,9*s);c.shadow(x,y,17*s)
    c.treeShadow(x,y,70*s,height*s)
    views[22]=[ax-8*s,ay-25*s,ax-4.7*s,ay-3.2*s,-.048,h+(sill+3.8)*s]
    views[23]=[x+282*s,y-137*s,x,y,-.122,h+height*s*.64]
  }

  for(const [area,batches] of areas) for(const [geometry,parts] of batches) {
    const material=geometry===board?new THREE.MeshBasicMaterial():new THREE.MeshLambertMaterial({flatShading:geometry!==soft})
    if(area==='middleN'&&geometry!==board)houseFinish(material)
    const batch=new THREE.InstancedMesh(geometry,material,parts.length)
    batch.name='Homes / '+geometry.type
    if(geometry===crown||geometry===leavesCluster)batch.userData.foliage=true
    parts.forEach(([matrix,color,track],i)=>{
      if(track)track.parts.push([batch,i,track.inverse.clone().multiply(matrix)])
      batch.setMatrixAt(i,matrix)
      batch.setColorAt(i,new THREE.Color(color))
    })
    c.group.add(batch)
    if(geometry===board){
      // Soft glow around lit panes. Depth testing keeps it behind trees and
      // masonry. One draw per neighbourhood, regardless of window count.
      const halo=new THREE.ShaderMaterial({
        uniforms:{warmth:{value:0}},depthWrite:false,transparent:true,blending:THREE.AdditiveBlending,
        vertexShader:`varying vec2 p;varying float nearPane;
         void main(){
          vec4 eye=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
          p=position.xy*2.;
          nearPane=1.-smoothstep(65.,380.,-eye.z);
          eye.xy+=p*length(instanceMatrix[1].xyz)*1.83;
          eye.z+=.63;
          gl_Position=projectionMatrix*eye;
         }`,
        fragmentShader:`uniform float warmth;varying float nearPane;varying vec2 p;
         void main(){
          float bloom=exp(-7.*dot(p,p));
          gl_FragColor=vec4(1.,.54,.18,bloom*.34*warmth*nearPane);
         }`})
      const glow=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),halo,parts.length)
      glow.instanceMatrix.copy(batch.instanceMatrix)
      glow.userData.passable=true
      glow.frustumCulled=false
      glow.renderOrder=3
      c.group.add(glow);litPanes.push({material,glow})
    }
  }
  return views
}
