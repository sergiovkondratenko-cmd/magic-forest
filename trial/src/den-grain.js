// A small, tileable grain map reused for plaster, soil and timber. Object-space
// projection follows the material on the slanted walls and irregular stump.
import * as T from 'three'
let pixels
function grain(){
  if(!pixels){
    let seed=76311
    const n=256,data=new Uint8Array(n*n*4),field=new Float32Array(n*n)
    for(let i=0;i<field.length;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      field[i]=seed/4294967296-.5
    }
    function noise(x,y,k){
      const a=x/k,b=y/k,i=Math.floor(a),j=Math.floor(b),u=a-i,v=b-j
      const at=(x,y)=>field[(x%(n/k))+n*(y%(n/k))]
      return (1-u)*(at(i,j)*(1-v)+at(i,j+1)*v)+u*(at(i+1,j)*(1-v)+at(i+1,j+1)*v)
    }
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const i=x+y*n
      const value=field[i]*108+noise(x,y,2)*75+noise(x,y,4)*37+noise(x,y,16)*63+noise(x,y,32)*32
      const k=Math.max(0,Math.min(255,Math.round(value+128)))
      data.set([k,k,k,255],i*4)
    }
    pixels=data
  }
  const t=new T.DataTexture(pixels,256,256,T.RGBAFormat)
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.generateMipmaps=true
  t.magFilter=T.LinearFilter
  t.minFilter=T.LinearMipmapLinearFilter
  t.needsUpdate=true
  return t
}
export function denGrain(roughness='earth'){
  const map=grain()
  return mat=>{
    mat.map=map
    mat.customProgramCacheKey=()=>'dens-05-'+roughness
    mat.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 denP;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        denP=position;
      `)
      shader.fragmentShader='varying vec3 denP;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        vec2 denUV=vec2(denP.x+.41*denP.z,denP.y+.67*denP.z);
        float speck=texture2D(map,denUV*.31).r-.5;
        float broad=texture2D(map,denUV*.056).r-.5;
        float k=1.+.32*speck+.37*broad;
        ${roughness==='bark'?`
          vec2 face=vec2(.37*denP.x+.19*denP.z+.017*broad,denP.y*.035);
          k+=.94*(texture2D(map,face).r-.5);
        `:roughness==='room'?`
          k+=.29*(texture2D(map,vec2(.049*denP.x+.04*denP.z,.27*denP.y+.36*denP.z)).r-.5);
        `:`
          k+=.48*(texture2D(map,denUV*.133).r-.5);
        `}
        diffuseColor.rgb*=max(.36,k);
      `)
    }
    return mat
  }
}
