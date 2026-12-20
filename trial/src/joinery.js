import * as T from 'three'

// Quarter-sawn grain. R distortion, G annual rings and B latewood fibres.
// Mipmaps filter fine pores at oblique angles on the floors and beams.
let atlas
function grain(){
 if(atlas||typeof document==='undefined')return atlas
 let seed=7219
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const n=512,buf=new Uint8Array(n*n*4)
 const g=Float32Array.from({length:n*n},()=>rnd()-.5)
 function noise(x,y){
  const a=Math.floor(x),b=Math.floor(y),u=x-a,v=y-b
  const at=(x,y)=>g[(x&511)+((y&511)<<9)]
  return (at(a,b)*(1-u)+at(a+1,b)*u)*(1-v)+(at(a,b+1)*(1-u)+at(a+1,b+1)*u)*v
 }
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const u=i/n,v=j/n
  const t=Math.PI*2,warp=Math.sin(t*u)*.42+Math.sin(t*(2*u+v))*.49+noise(8*u,9*v)*.52
  const knot=Math.exp(-(((u-.58)*24)**2+((v-.38)*31)**2))
  const stripe=31*v+warp+.16*noise(8*u,43*v)+knot*2.46
  const fiber=noise(16*u,14*stripe)+.42*noise(44*u,28*stripe)
  const growth=Math.pow(.5+.5*Math.sin(t*stripe),5)
  const tone=.56+.24*noise(3*u,8*v)+.14*noise(12*u,60*v)+.095*noise(133*u,220*v)+.31*fiber-.17*growth-.38*knot
  buf.set([128+110*noise(15*u,15*v),255*Math.min(.99,Math.max(.02,tone)),126+150*fiber,255],(i+j*n)*4)
 }
 const map=atlas=new T.DataTexture(buf,n,n)
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.generateMipmaps=true
 map.minFilter=T.LinearMipmapLinearFilter
 map.magFilter=T.LinearFilter
 map.anisotropy=4
 map.needsUpdate=true
 return map
}
export function woodFinish(unit=1){
 const m=new T.MeshStandardMaterial({roughness:.69})
 m.customProgramCacheKey=()=>"sawn-boards"
 m.onBeforeCompile=s=>{
  s.uniforms.boardUnit={value:unit}
  s.uniforms.sawn={value:grain()}
  const vary='varying vec3 fibre;\n'
  s.vertexShader=vary+"uniform float boardUnit;\n"+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   // Follow the longest local axis of a board or log, including turned pieces.
   mat3 axes=mat3(instanceMatrix);
   vec3 len=vec3(length(axes[0]),length(axes[1]),length(axes[2]));
   vec3 q=position*len*boardUnit;
   float shift=dot(instanceMatrix[3].xyz,vec3(.36,.58,.72));
   fibre=len.x>max(len.y,len.z)?vec3(q.x,q.z+q.y,0.):len.y>len.z?vec3(q.y,q.z+q.x,0.):vec3(q.z,q.y+q.x,0.);
   fibre.xy+=vec2(shift*.41,shift*.74);
  `)
  s.fragmentShader=vary+'uniform sampler2D sawn;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 uv0=fibre.xy*vec2(.48,1.09);
   vec3 pores=texture2D(sawn,uv0).rgb;
   vec3 split=texture2D(sawn,uv0*2.41+.03*pores.r).rgb;
   float ridge=.69*pores.g+.31*split.g;
   diffuseColor.rgb*=vec3(.19+1.46*ridge,.14+1.49*ridge,.09+1.54*ridge);
   diffuseColor.rgb*=.87+.19*pores.r+.09*split.b;
  `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   vec3 du=dFdx(-vViewPosition),dv=dFdy(-vViewPosition);
   vec3 ax=cross(dv,normal),ay=cross(normal,du);
   float area=dot(du,ax);
   float emboss=.00145*ridge;
   normal=normalize(normal-sign(area)*(ax*dFdx(emboss)+ay*dFdy(emboss))/max(abs(area),.000001));
  `)
 }
 return m
}

// Pleated linen gathered around a tie-back. Each side uses the same
// normalised pattern, mirrored in the cloth rather than the instance.
export function curtainPanel(side){
 const g=new T.PlaneGeometry(1,1,24,20)
 const p=g.attributes.position,colors=[]
 for(let i=0;i<p.count;i++){
  const u=p.getX(i)+.5,t=.5-p.getY(i)
  const tie=Math.exp(-((t-.616)**2)*48)
  const phase=2*Math.PI*(u*4.5+.09*Math.sin(5*t+u*3))
  const hem=t**7*(.011*Math.cos(phase)+.023*Math.sin(Math.PI*u))
  const gather=(1-tie)*(.81+.29*Math.cos(t*6))+.38*tie
  const x=side*((u-.5)*gather-.35*(1-t)**2-.16*t**5)
  p.setXYZ(i,x,.5-t+hem,(.54-.27*tie)*Math.cos(phase)+.16*Math.sin(t*8))
  const light=.85+.14*Math.cos(phase)-.16*tie
  colors.push(light,light*.99,light*.96)
 }
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 g.computeVertexNormals()
 return g
}
