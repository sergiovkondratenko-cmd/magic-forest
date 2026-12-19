// Fine bark, leaf veins and pine sprays are generated locally. The three
// repeating patterns modulate colour on solid botanical meshes. No billboards.
import * as T from 'three'

function weave(kind,random){
  const canvas=document.createElement('canvas'),w=512
  canvas.width=canvas.height=w
  const g=canvas.getContext('2d')
  const R=(a,b)=>a+(b-a)*random()
  const gray=g=>`rgb(${g},${g},${g})`
  g.fillStyle=kind==='wood'?'#777':'#232323'
  g.fillRect(0,0,w,w)
  // Repeat only the strokes that can cross a seam.
  function stamp(x,y,r,paint){
    const left=x+r>w?-w:0, right=x<r?w:0
    const top=y+r>w?-w:0, bottom=y<r?w:0
    for(let i=left;i<=right;i+=w)for(let j=top;j<=bottom;j+=w)paint(x+i,y+j)
  }
  if(kind==='wood'){
    // Long tapering plates of bark, with a shadow in each fissure and a
    // narrow, sunlit edge on just one side. Small scales overlie larger ones.
    for(let i=0;i<5300;i++){
      const k=i<270?1:i<1450?.44:.16
      const x=R(0,w),y=R(0,w),length=R(27,144)*k,a=R(1.8,17)*k
      const bend=R(-.11,.11)*length,split=R(-.04,.04)*length
      const tone=R(63,188),wear=.72*k+.22
      stamp(x,y,length,(u,v)=>{
        g.globalAlpha=wear
        g.beginPath();g.moveTo(u,v)
        g.lineTo(u+bend,v+length*.27)
        g.lineTo(u+split,v+length*.67)
        g.lineTo(u-bend*.75,v+length)
        g.lineJoin='round'
        g.strokeStyle='#251f1a';g.lineWidth=a+2.8*k;g.stroke()
        g.strokeStyle=gray(tone+40);g.lineWidth=a+1.2*k;g.stroke()
        g.strokeStyle=gray(tone);g.lineWidth=a;g.stroke()
      })
    }
  }else{
    const pine=kind==='pine'
    // Draw sprays of actual individual leaves over deeper shaded layers.
    // The darkest gaps are clipped near the viewer for an open silhouette.
    for(let i=0;i<(pine?380:840);i++){
      const x=R(0,w),y=R(0,w),ang=R(-3.14,3.14),t=R(.65,1.28)
      const tone=R(88,186)
      stamp(x,y,58,(u,v)=>{
        g.save();g.translate(u,v);g.rotate(ang);g.scale(t,t)
        g.strokeStyle='#493b2a';g.lineWidth=1.35
        g.beginPath();g.moveTo(-20,0);g.lineTo(19,0);g.stroke()
        if(pine){
          for(let j=0;j<34;j++){
            const d=j-17,sgn=j%2?1:-1
            g.lineWidth=1.22
            g.strokeStyle=gray(tone+(j*23)%67-28)
            g.beginPath();g.moveTo(d,-1)
            g.lineTo(d+8+Math.sin(j*7)*3,sgn*((j*17)%9+9));g.stroke()
          }
        }else{
          for(let j=0;j<6;j++){
            const sgn=j%2?1:-1
            g.save();g.translate((j-3)*5.5,0);g.rotate(sgn*(.77+.18*Math.sin(j)))
            const len=j<3?15:11
            g.fillStyle=gray(tone-42+j*8)
            g.beginPath();g.moveTo(0,0)
            g.quadraticCurveTo(len*.54,len*.66,len,0)
            g.quadraticCurveTo(len*.54,-len*.66,0,0)
            g.fill()
            g.fillStyle=gray(tone+21+j*5)
            g.beginPath();g.moveTo(0,0)
            g.quadraticCurveTo(len*.54,-len*.66,len,0);g.fill()
            g.restore()
          }
        }
        g.restore()
      })
    }
  }
  const texture=new T.CanvasTexture(canvas)
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.anisotropy=2
  return texture
}

export function woodlandMaterial(random){
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  if(typeof document==='undefined')return material
  const bark=weave('wood',random),leaves=weave('leaf',random),pine=weave('pine',random)
  material.addEventListener('dispose',()=>{bark.dispose();leaves.dispose();pine.dispose()})
  material.onBeforeCompile=s=>{
    s.uniforms.barkWeave={value:bark}
    s.uniforms.leafWeave={value:leaves}
    s.uniforms.pineWeave={value:pine}
    s.vertexShader='attribute vec3 growth; varying vec3 vGrowth; varying float vAltitude;\n'+s.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nvGrowth=growth; vAltitude=position.y;')
    s.fragmentShader='varying vec3 vGrowth; varying float vAltitude; uniform sampler2D barkWeave,leafWeave,pineWeave;\n'+s.fragmentShader.replace(
      '#include <color_fragment>',`#include <color_fragment>
      float tag=vGrowth.z;
      if(tag>.5){
        vec2 st=vGrowth.xy;
        if(tag<1.5){
          float b=texture2D(barkWeave,st).r;
          float moss=(1.-smoothstep(.0,3.2,vAltitude))*(1.-smoothstep(.26,.54,b));
          vec3 wood=diffuseColor.rgb*(.25+1.63*b);
          diffuseColor.rgb=mix(wood,vec3(.111,.142,.037)*(.81+b),moss*.8);
        }else{
          float v=tag>2.5?texture2D(pineWeave,st).r:texture2D(leafWeave,st).r;
          // Texture filtering closes the small gaps progressively with distance.
          float nearView=1.-smoothstep(54.,195.,vViewPosition.z);
          if(v<.219*nearView)discard;
          vec3 shade=vec3(.22,.29,.24);
          vec3 sunlit=vec3(1.87,1.71,1.31);
          diffuseColor.rgb*=mix(shade,sunlit,v);
        }
      }
      `)
  }
  return material
}
