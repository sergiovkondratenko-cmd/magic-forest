// Both scenes share the bark relief and all four leaf shapes. Sprays are
// fastened to boughs in 3D. No camera-aligned geometry or transparent sorting.
import * as T from 'three'
import {bark,silverBirch,leafAtlas} from './real/trees.js'

// Scots pine shoots and hanging spruce tips. Thin needles are grouped in
// overlapping fans so their coverage survives several levels of mipmapping.
function evergreen(random){
  const el=document.createElement('canvas')
  el.width=el.height=768
  const g=el.getContext('2d',{willReadFrequently:true})
  const R=(a,b)=>a+(b-a)*random()
  function line(x,y,u,v,width,tone){
    g.strokeStyle=tone;g.lineWidth=width
    g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()
  }
  for(let k=0;k<4;k++){
    const pine=k<2
    g.save()
    g.translate(192+384*(k%2),384*(k>>1)+381)
    g.beginPath();g.rect(-190,-379,380,380);g.clip()
    const bend=R(-.095,.095)
    for(let i=0;i<27;i++){
      const t=i/27,s=i%2?1:-1,x=330*t*bend,y=-330*t
      line(x,y,x+13*bend,y-13,5-4*t,'#836540')
      if(i<2)continue
      g.save();g.translate(x,y);g.rotate(s*R(.76,1.32)*(1-.53*t*t))
      const len=(1-t*t*.84)*R(119,177)
      line(0,0,0,-len,2.7,'#665127')
      for(let j=0;j<8;j++){
        const q=(j+1)*.125
        g.save();g.translate(0,-q*len);g.rotate((j%2?1:-1)*R(.47,1))
        const h=(1.5-q)*R(16,51)+8,col=R(.69,1.16)*(.94+.17*t)
        line(0,0,0,-h,2,'#505532')
        for(let p=0;p<18;p++){
          const f=p/18,u=pine?Math.max(f,.66):f
          const a=R(.35,1.32)*(p%2?1:-1),r=(pine?R(14,31):R(6,13))
          const c=col*(.78+.29*f)*R(.73,1.18)
          line(0,-h*u,r*Math.sin(a),-h*u-r*Math.cos(a),R(1.5,2.8),
            `rgb(${c*103},${c*151},${c*83})`)
        }
        g.restore()
      }
      g.restore()
    }
    g.restore()
  }
  const map=new T.CanvasTexture(el)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=2
  return map
}

export function woodlandMaterial(random){
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  if(typeof document==='undefined')return material
  const trunk=bark(),birch=silverBirch(trunk)
  const textures={wood:trunk.map,silver:birch.map,relief:trunk.normalMap,sprays:leafAtlas(true),
    needles:evergreen(random),lamina:leafAtlas(false)}
  trunk.dispose();birch.dispose()
  const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
  material.userData.depth=depth
  material.addEventListener('dispose',()=>{
    for(const texture of Object.values(textures))texture.dispose()
    depth.dispose()
  })
  const clock={value:0}
  material.userData.time=clock
  // Alpha cutouts also apply to the static shadow pass. Filtering partially
  // covers pixels on a distant branch, so reduce the threshold as it shrinks.
  function canopy(shader){
    for(const [key,value] of Object.entries(textures))shader.uniforms[key]={value}
    shader.uniforms.groveTime=clock
    shader.vertexShader='attribute vec3 growth; varying vec3 vGrowth; varying float vAltitude; uniform float groveTime;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`#include <begin_vertex>
      vGrowth=growth; vAltitude=position.y;
      if((growth.z>1.5&&growth.z<3.5)||growth.z>5.5) {
        vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
        float motion=sin(.045*p.x+.021*p.z-groveTime*1.18);
        float sway=motion+.31*sin(.16*p.z+.27*p.y-groveTime*2.36);
        float flutter=sin(dot(p,vec3(.63,.28,.84))+groveTime*2.03);
        transformed.xz+=vec2(.18,.08)*sway*min(1.,position.y*.043);
        transformed.y+=.065*flutter*smoothstep(.0,.49,fract(2.*growth.y));
      }`)
    shader.fragmentShader=`
      varying vec3 vGrowth; varying float vAltitude;
      uniform sampler2D wood,silver,relief,sprays,needles,lamina;
      vec3 shoot(float tag,vec2 uv){
        vec4 texel=tag>5.5?texture2D(lamina,uv):(tag>2.5?texture2D(needles,uv):texture2D(sprays,uv));
        float coarse=smoothstep(.006,.046,max(fwidth(uv.x),fwidth(uv.y)));
        if(texel.a<mix(tag>5.5?.43:.31,.14,coarse))discard;
        return texel.rgb/mix(1.,max(.4,texel.a),.79);
      }
    `+shader.fragmentShader
  }
  depth.onBeforeCompile=s=>{
    canopy(s)
    s.fragmentShader=s.fragmentShader.replace('#include <alphatest_fragment>',`
      if((vGrowth.z>1.5&&vGrowth.z<3.5)||vGrowth.z>5.5)shoot(vGrowth.z,vGrowth.xy);`)
  }
  material.onBeforeCompile=s=>{
    canopy(s)
    s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float tag=vGrowth.z;
      vec2 st=vGrowth.xy;
      bool barkSurface=abs(tag-1.)<.4||abs(tag-4.)<.4;
      bool green=(tag>1.5&&tag<3.5)||tag>5.5;
      if(green)diffuseColor.rgb*=shoot(tag,st);
      else if(barkSurface){
        vec3 plate=texture2D(wood,st).rgb;
        float moss=(1.-smoothstep(.0,4.9,vAltitude))*(1.-smoothstep(.14,.36,plate.r));
        vec3 grain=tag>3.5?texture2D(silver,st).rgb*1.26:plate*vec3(4.1,5.1,6.1);
        diffuseColor.rgb=mix(diffuseColor.rgb*grain,vec3(.062,.104,.023)*(.58+plate.r*3.),moss*.78);
      }else if(tag>4.5){
        float sheen=max(0.,dot(normalize(vNormal),normalize(vec3(-.46,.62,.71))));
        diffuseColor.rgb*=.91+.37*texture2D(wood,st*2.).r;
        diffuseColor.rgb+=.46*pow(sheen,39.)+.046*pow(sheen,5.);
      }
    `).replace('#include <normal_fragment_maps>',`
      if(barkSurface){
        vec3 ribs=texture2D(relief,st).rgb*2.-1.;
        vec3 a=cross(dFdy(-vViewPosition),normal),b=cross(normal,dFdx(-vViewPosition));
        vec2 u=dFdx(st),v=dFdy(st);
        vec3 t=a*u.x+b*v.x,q=a*u.y+b*v.y;
        float scale=inversesqrt(max(1.e-15,max(dot(t,t),dot(q,q))));
        normal=normalize(normal+scale*(t*ribs.x+q*ribs.y)*(tag>3.5?.31:.94));
      }
    `).replace('#include <lights_fragment_end>',`
      #include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
        if(green){
          float through=max(0.,-dot(directionalLights[0].direction,normal));
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.14,.12,.067)*directionalLights[0].color*through;
        }
      #endif
    `)
  }
  return material
}
