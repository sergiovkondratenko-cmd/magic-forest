// The old cutting has closed in from the margins. Its wooded fringe, the
// open ground, and the individual clumps share this outline in every view.
export function regrow(model) {
  const feature=(layer,id)=>model.features.find(f=>f.properties.layer===layer && +f.properties.link===id)
  const ring=[
    [424,274],[438,258],[446,238],[473,228],[504,230],[535,218],
    [553,223],[578,216],[601,231],[619,236],[647,257],[649,272],
    [633,287],[628,304],[602,318],[562,320],[555,315],[535,323],
    [519,319],[499,327],[472,315],[447,313],[439,293],[424,274]
  ]
  feature('clearing',24).geometry.coordinates=[ring]
  feature('site',24).geometry.coordinates=[567,298]
  feature('site',25).geometry.coordinates=[493,274]
  feature('site',26).geometry.coordinates=[493.08,264.78]

  // Fixed seed and separate spacing for surviving stumps and clustered
  // second growth. Keep a gap south of the doorway and the foreground of
  // the view of the stump against the wooded cone on illustration 3.
  let seed=8107
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const {hypot,sin,cos}=Math
  const inside=(x,y)=>{
    let ok=false
    for(let i=1;i<ring.length;i++){
      const [a,b]=ring[i-1],[u,v]=ring[i]
      if((b>y)!=(v>y)&&x<a+(u-a)*(y-b)/(v-b))ok=!ok
    }
    return ok
  }
  const placed=[], thickets=[]
  for(const [kind,count,r] of [['old_stump',126,2.8],['young_tree',236,1.8]]){
    const group=model.features.filter(f=>f.properties.layer==='vegetation'&&+f.properties.link===24&&f.properties.kind===kind)
    for(let i=0;i<count;i++){
      let f=group[i]
      if(!f){
        f={type:'Feature',properties:{...group[0].properties},geometry:{type:'Point'}}
        model.features.push(f)
      }
      const young=kind==='young_tree'
      const variation=young?(rand()<.43?'coppice':'sapling'):(i%16===0?'snag':'stump')
      let chosen=false
      for(let n=0;n<1000;n++){
        let x=425+rand()*224,y=217+rand()*110
        if(n===0&&f.geometry.coordinates)[x,y]=f.geometry.coordinates
        else if(young&&thickets.length&&rand()<.77){
          const [a,b]=thickets[Math.floor(rand()*thickets.length)]
          const t=rand()*Math.PI*2,d=4+rand()*9
          x=a+cos(t)*d;y=b+sin(t)*d
        }
        if(!inside(x,y)||hypot(x-493,y-274)<26||hypot(x-493,y-264.78)<26)continue
        if(y<281&&x<505&&hypot(x-467,y-240)<11)continue
        if(Math.abs(x-467-(y-240)*.795)<10&&variation!=='stump')continue
        if(placed.some(([a,b,g])=>(x-a)**2+(y-b)**2<(r+g)**2))continue
        f.geometry.coordinates=[x,y]
        f.properties.form=variation
        placed.push([x,y,r])
        if(young&&i%4===0)thickets.push([x,y])
        chosen=true
        break
      }
      if(!chosen)throw new Error('No free ground in the cutting')
    }
  }
}
