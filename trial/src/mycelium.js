// A tile of intertwined pine needles and the shadows below them, sampled in
// the horizontal plane. The slope adds relief through the actual 3D tufts.
import * as THREE from 'three';
import {grassPhoto,slatePhoto} from './photos.js'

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
  // The full forest shadow map cannot resolve a stalk a few centimetres
  // across. Deposit local contact shadows on the slope at the actual roots.
  const n=1536,field=new Uint8Array(n*n),density=n/(1.12*radius);
  const contact=new THREE.DataTexture(field,n,n,THREE.RedFormat);
  contact.magFilter=contact.minFilter=THREE.LinearFilter;
  contact.needsUpdate=true;
  material.userData.pineContacts=plants=>{
    field.fill(0);
    for(const {m} of plants){
      const e=m.elements,x=(e[12]-hx)*density+n*.5,y=(e[14]+hy)*density+n*.5;
      const width=Math.max(1.1,Math.hypot(e[0],e[2])*.44*density);
      for(let j=Math.max(0,Math.floor(y-width));j<=Math.min(n-1,y+width);j++){
        for(let i=Math.max(0,Math.floor(x-width));i<=Math.min(n-1,x+width);i++){
          const d=((x-i-.5)**2+(y-j-.5)**2)/(width*width);
          if(d<1)field[i+n*j]=Math.max(field[i+n*j],255*(1-d)**2);
        }
      }
    }
    contact.needsUpdate=true;
  };
  material.addEventListener('dispose',()=>{tile.dispose();contact.dispose()});
  material.onBeforeCompile=shader=>{
    shader.uniforms.needleTile={value:tile};
    shader.uniforms.rootContact={value:contact};
    shader.uniforms.loam={value:grassPhoto};shader.uniforms.humus={value:slatePhoto};
    shader.uniforms.summit={value:new THREE.Vector4(hx,-hy,bottom+height,height/radius)};
    shader.uniforms.pineRadius={value:radius*.56};
    shader.vertexShader='varying vec3 floorPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n floorPoint=position;');
    shader.fragmentShader='varying vec3 floorPoint;uniform vec4 summit;uniform float pineRadius;uniform sampler2D needleTile,loam,humus,rootContact;\n'+
    shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec2 localxz=floorPoint.xz-summit.xy;
    float radius2=length(localxz);
    float offset=floorPoint.y-summit.z+radius2*summit.w;
    vec3 fall=texture2D(loam,localxz/10.).rgb;
    vec3 bark=texture2D(humus,localxz.yx/6.1).rgb;
    vec3 earth=mix(fall*vec3(.83,.9,.66),bark*vec3(.62,.46,.35),smoothstep(.10,.32,bark.g));
    float outside=smoothstep(-1.8,-.06,offset);
    diffuseColor.rgb=mix(diffuseColor.rgb,earth*(.58+1.21*diffuseColor.g),.73*outside);
    if (abs(offset)<0.42 && radius2<pineRadius+7.0) {
      float jitter=sin(.28*localxz.x)+sin(.49*localxz.y)+sin(.17*localxz.x+.13*localxz.y);
      vec3 litter=texture2D(needleTile,localxz/7.8).rgb;
      vec3 duff=mix(litter,earth,.19)*(.83+.12*jitter+1.14*bark.r);
      float cover=1.-smoothstep(pineRadius-6.,pineRadius+6.,radius2+2.0*jitter);
      float ao=texture2D(rootContact,localxz/(2.*pineRadius)+.5).r;
      diffuseColor.rgb=mix(diffuseColor.rgb,duff*(1.-.84*ao),cover);
    }`);
  };
  return material;
}

// Lactarius deliciosus. The stalk, descending gills and inrolled orange
// edge share one continuous profile, with a shallow depression in the cap.
export function saffron(compact){
  const position=[],uv=[],indices=[],colors=[],steps=compact?32:48;
  // Radius, elevation, pigment and tissue (stalk, gills, cuticle).
  const outline=[
    [.074,-.195,0x603717,-1],[.09,-.018,0x774321,-1],[.083,.016,0x9d5321,-1],
    [.076,.064,0xe39a48,-1],[.07,.13,0xffbb69,-1],[.064,.205,0xf6a65b,-1],
    [.071,.252,0xc96932,-1],[.092,.281,0xde7b3b,0],[.124,.314,0xffad47,0],
    [.196,.352,0xffb359,0],[.258,.379,0xffb465,0],[.29,.388,0xffce79,0],
    [.306,.398,0xf69747,1],[.31,.409,0xf29432,1],[.307,.425,0xffbf76,1],
    [.297,.438,0xffc464,1],[.276,.444,0xff9830,1],[.237,.443,0xe87023,1],
    [.174,.429,0xfa8734,1],[.121,.407,0xe66b23,1],[.078,.384,0xcf5218,1],
    [.04,.374,0xe76723,1],[0,.376,0xd7641c,1]
  ];
  for(let j=0;j<outline.length;j++){
    const [r,y,color,tag]=outline[j],tint=new THREE.Color(color);
    for(let i=0;i<steps;i++){
      const a=i*2*Math.PI/steps,t=r/.31;
      const curl=.027*Math.cos(a*2)+.048*Math.sin(3*a+.52)+.024*Math.cos(a*5);
      const width=r*(1+curl*.76+.013*Math.cos(9*a+.2*y));
      const fold=t*(.022*Math.sin(a*2)+.015*Math.cos(3*a+.75)+.005*Math.sin(7*a));
      position.push(.035*Math.sin(y*4.2)+width*Math.cos(a),y+fold,width*Math.sin(a));
      uv.push(t,tag);
      colors.push(tint.r,tint.g,tint.b);
      if(!j)continue;
      const k=j*steps+i,l=j*steps+(i+1)%steps;
      indices.push(k-steps,k,l-steps);
      if(r)indices.push(l-steps,k,l);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(position,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  g.setIndex(indices);g.computeVertexNormals();
  return g;
}

export function saffronSkin(){
  const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.57,side:THREE.DoubleSide});
  mat.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 fruitBody; varying vec2 section; varying vec2 offsetSeed;\n'+s.vertexShader.replace(
      '#include <begin_vertex>',`#include <begin_vertex>
      fruitBody=position-vec3(.035*sin(4.2*position.y),0.,0.);
      section=uv;
      offsetSeed=fract(instanceMatrix[3].xz);`);
    s.fragmentShader=`
      varying vec3 fruitBody;
      varying vec2 section;
      varying vec2 offsetSeed;
      float speck(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float freckle(vec2 p){
        vec2 a=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(speck(a),speck(a+vec2(1,0)),f.x),mix(speck(a+vec2(0,1)),speck(a+1.),f.x),f.y);
      }
    `+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 p=fruitBody.xz+vec2(.28,.61)*fruitBody.y+offsetSeed;
      float spots=freckle(p*48.);
      float fine=freckle(p*190.+spots);
      float relief=.27*spots+.12*fine;
      if(section.y>.47){
        float band=section.x+.057*spots+.018*fine;
        float rings=.54*cos(32.*band)+.29*cos(56.*band)+.17*cos(94.*band);
        diffuseColor.rgb*=vec3(1.+.11*rings,1.+.35*rings,1.+.47*rings)*(.53+.56*spots+.37*fine);
        diffuseColor.rgb+=vec3(.27,.17,.093)*smoothstep(.66,.83,.71*spots+.29*fine);
        float stain=smoothstep(.67,.93,freckle(p*18.)+.21*spots);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.129,.046),stain*.63);
        relief+=.18*rings;
      }else if(section.y>-.46){
        float angle=atan(fruitBody.z,fruitBody.x);
        float rib=cos(72.*angle+1.7*section.x+spots);
        float gill=smoothstep(-1.,.85,rib);
        diffuseColor.rgb*=.52+.61*gill;
        relief+=.64*gill;
      }else{
        float pit=smoothstep(.61,.77,.75*spots+.25*fine);
        diffuseColor.rgb*=vec3(1.)-vec3(.29,.59,.71)*pit;
        relief-=.61*pit;
      }
    `).replace('#include <normal_fragment_maps>',`
      vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
      vec3 a=cross(dy,normal),b=cross(normal,dx);
      float det=dot(dx,a);
      vec3 grad=sign(det)*.0013*(dFdx(relief)*a+dFdy(relief)*b);
      normal=normalize(max(abs(det),1.e-12)*normal-grad);
    `).replace('#include <roughnessmap_fragment>',`
      float roughnessFactor=section.y>.47?.27+.29*fine:.82;
    `);
  };
  return mat;
}
