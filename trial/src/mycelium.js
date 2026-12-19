// A tile of intertwined pine needles and the shadows below them, sampled in
// the horizontal plane. The slope adds relief through the actual 3D tufts.
import * as THREE from 'three';

export function pineLitter(material,hx,hy,bottom,height,radius){
  if(typeof document==='undefined')return material;
  const canvas=document.createElement('canvas'),w=768;
  canvas.width=canvas.height=w;
  const ctx=canvas.getContext('2d');
  let seed=43212;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const colors=['#68432c','#91582c','#6d4f2e','#684326','#a46934','#b58545','#c2944f','#9b7338'];
  ctx.fillStyle='#4f361f';
  ctx.fillRect(0,0,w,w);
  ctx.lineCap='round';
  for(let i=0;i<32000;i++){
    const x=random()*(w+46)-23,y=random()*(w+46)-23;
    const angle=random()*2*Math.PI,length=7+random()*21;
    const dx=length*Math.cos(angle),dy=length*Math.sin(angle);
    const width=.7+random(),color=colors[Math.floor(random()*colors.length)];
    // Multiple light, dark and recently fallen layers with curved tips.
    for(const shadow of [true,false]){
      const d=shadow?1.3:0;
      ctx.beginPath();
      ctx.moveTo(x+d,y+d);
      ctx.quadraticCurveTo(x+d+.56*dx+.15*dy,y+d+.56*dy-.15*dx,x+d+dx,y+d+dy);
      ctx.lineWidth=width*(shadow?1.8:1);
      ctx.strokeStyle=shadow?'#291a11a8':color;
      ctx.stroke();
    }
  }
  const tile=new THREE.CanvasTexture(canvas);
  tile.wrapS=tile.wrapT=THREE.RepeatWrapping;
  tile.anisotropy=4;
  tile.colorSpace=THREE.SRGBColorSpace;
  material.addEventListener('dispose',()=>tile.dispose());
  material.onBeforeCompile=shader=>{
    shader.uniforms.needleTile={value:tile};
    shader.uniforms.summit={value:new THREE.Vector4(hx,-hy,bottom+height,height/radius)};
    shader.uniforms.pineRadius={value:radius*.56};
    shader.vertexShader='varying vec3 floorPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n floorPoint=position;');
    shader.fragmentShader='varying vec3 floorPoint;uniform vec4 summit;uniform float pineRadius;uniform sampler2D needleTile;\n'+
    shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec2 localxz=floorPoint.xz-summit.xy;
    float radius2=length(localxz);
    float offset=floorPoint.y-summit.z+radius2*summit.w;
    if (abs(offset)<0.42 && radius2<pineRadius+7.0) {
      float jitter=sin(.28*localxz.x)+sin(.49*localxz.y)+sin(.17*localxz.x+.13*localxz.y);
      vec3 litter=texture2D(needleTile,localxz/17.0).rgb;
      vec3 duff=litter*(1.15+.12*jitter);
      float cover=1.-smoothstep(pineRadius-6.,pineRadius+6.,radius2+2.0*jitter);
      diffuseColor.rgb=mix(diffuseColor.rgb,duff,cover);
    }`);
  };
  return material;
}
