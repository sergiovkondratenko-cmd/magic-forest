// The giant oak uses the same lobed-leaf atlas and fissured bark as
// the woodland. All dimensions here are local to one branch cluster.
import * as T from 'three'
import {leafAtlas,bark} from './real/trees.js'

export function oakBark(){
  if(typeof document==='undefined')return new T.MeshLambertMaterial({vertexColors:true})
  const material=bark()
  const relief=material.normalMap
  material.addEventListener('dispose',()=>relief.dispose())
  material.normalScale.set(.78,.78)
  return material
}

export function oakLeaves(crown,fringe,materials,rand){
  const map=typeof document==='undefined'?null:leafAtlas(true)
  const material=new T.MeshLambertMaterial({map,side:T.DoubleSide,vertexColors:true,alphaTest:.31})
  if(map)material.onBeforeCompile=shader=>{
    // Compensate the dark texels at the transparent borders of twig
    // cutouts, then reduce the alpha threshold for distant mip levels.
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      vec4 twig=texture2D(map,vMapUv);
      float coarse=smoothstep(.006,.046,max(fwidth(vMapUv.x),fwidth(vMapUv.y)));
      if(twig.a<mix(.31,.14,coarse))discard;
      diffuseColor.rgb*=twig.rgb/mix(1.,max(.4,twig.a),.79);
    `).replace('#include <lights_fragment_end>',`
      #include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
        float through=max(0.,-dot(directionalLights[0].direction,normal));
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.14,.12,.067)*directionalLights[0].color*through;
      #endif
    `)
  }
  // Keep both original instanced batches and the measured extents of
  // the crown. Rays, the squirrel landing and the door use other meshes.
  function fill(g,count){
    const pos=[],uv=[],tint=[],idx=[]
    const axis=new T.Vector3(0,1,0)
    for(let i=0;i<count;i++){
      const y=1-2*i/(count-1),r=Math.sqrt(1-y*y),angle=2.399963*i+.7*rand()
      const direction=new T.Vector3(Math.cos(angle)*r,y,Math.sin(angle)*r)
      const side=new T.Vector3(-Math.sin(angle),0,Math.cos(angle))
        .applyAxisAngle(direction,i===0||i===count-1?0:Math.PI*(rand()-.5))
      const start=direction.clone().multiplyScalar(-.14+.36*rand())
      const end=direction.clone().multiplyScalar(i===0||i===count-1?1:.77+.35*rand())
      const half=(.45+.24*rand())*(count>20?1:1.2)
      start.addScaledVector(axis,-.15*r)
      end.addScaledVector(axis,.12*r)
      const gain=.76+.22*y+.4*rand()
      const base=pos.length/3
      // Upper right atlas cell contains oak sprays. Vary their yaw,
      // twist and handedness without rotating them toward the camera.
      const flip=rand()>.5
      for(const distal of [false,true]){
        for(const right of [false,true]){
          const p=(distal?end:start).clone().addScaledVector(side,right?half:-half)
          pos.push(p.x,Math.max(-1,Math.min(1,p.y)),p.z)
          uv.push(right!==flip?.997:.503,distal?.997:.503)
          const k=gain*(distal?1.09:.51)
          tint.push(k,k,k)
        }
      }
      idx.push(base,base+1,base+2,base+2,base+1,base+3)
    }
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('color',new T.Float32BufferAttribute(tint,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.deleteAttribute('normal')
    g.setIndex(idx)
    g.computeVertexNormals()
    materials.set(g,material)
  }
  fill(crown,40)
  fill(fringe,13)
  return ()=>[0,Math.PI*2*rand(),0]
}
