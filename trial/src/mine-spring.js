import * as T from 'three'

// Each fall has a sheet that separates into thin streams below the lip.
// Its run-out, standing wave and ballistic droplets meet at the same
// point in the pool. Uniform time is shared with the chamber lamps.
export function springWater(group,at,random,clock){
  const xyz=[],flow=[],indices=[]
  function put(p,u,v,material){
    xyz.push(p[0],p[2],-p[1]);flow.push(u,v,material)
    return xyz.length/3-1
  }
  const join=(i,stride)=>indices.push(i,i-stride,i-1,i-1,i-stride,i-stride-1)
  const n=72,m=27
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
    const r=7.45*j/m,a=i*Math.PI*2/n,x=r*Math.cos(a),v=r*Math.sin(a)
    const k=put(at(x,v,.733),x,v-.41,0)
    if(i&&j)join(k,n+1)
  }
  function curtain(d,w,offset,top,material){
    for(let j=0;j<=40;j++)for(let i=0;i<=10;i++){
      const t=j/40,x=i/5-1
      const pos=d*(1+.197*t*t)+w*x*(1-.23*Math.sin(Math.PI*t)+.13*t)+.081*Math.sin(t*7+d)*t
      const y=5.83+offset-5.41*t+.059*Math.sin(t*9+x*5)+t*.186*Math.cos(13*d)
      const z=top-(top-.645)*t*t+.07*Math.sin(5*x+d)
      const k=put(at(pos,y,z),x,t,material)
      if(i&&j)join(k,11)
    }
  }
  curtain(0,1.47,.19,8.08,1)
  for(let i=0;i<18;i++)curtain((i-8.5)*.199,.047+random()*.108,-.42+random()*.53,7.89+random()*.39,2+i*.03)
  // World-space quads are turned towards the viewer in the vertex
  // shader. Depth testing keeps spray behind the well and the banks.
  for(let i=0;i<186;i++){
    const p=at((random()-.5)*3.24,(random()-.5)*1.52+.37,.744)
    const j=xyz.length/3
    for(let k=0;k<4;k++)put(p,k%2*2-1,Math.floor(k/2)*2-1,3+i)
    indices.push(j,j+1,j+2,j+1,j+2,j+3)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geo.setAttribute('flow',new T.Float32BufferAttribute(flow,3))
  geo.setIndex(indices);geo.computeBoundingSphere()
  const material=new T.ShaderMaterial({
    uniforms:{clock},side:T.DoubleSide,forceSinglePass:true,transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec3 flow;
      varying vec3 local,eye;
      uniform float clock;
      void main(){
        vec3 p=position;local=flow;
        float t=clock;
        if(flow.z<.5){
          float r=length(flow.xy);
          p.y+=.047*sin(r*6.7-t*8.)/(1.+.3*r)+.026*sin(p.x*3.06+p.z*3.+t*3.7);
        }else if(flow.z<2.9){
          p.xz+=vec2(.07,.048)*flow.y*sin(flow.x*10.+flow.y*12.-t*8.+flow.z*7.);
        }else{
          float id=flow.z;
          float q=fract(id*.936+t*(1.38+.44*sin(id*8.4)));
          float height=.38+1.19*pow(.5+.5*cos(id*1.37),4.);
          p.y+=height*4.*q*(1.-q);
          p.xz+=vec2(cos(id*11.),sin(id*11.))*q*(.81+height);
          p+=(vec3(viewMatrix[0].x,viewMatrix[1].x,viewMatrix[2].x)*flow.x
            +vec3(viewMatrix[0].y,viewMatrix[1].y,viewMatrix[2].y)*flow.y*1.4)*(.087-.066*q);
        }
        eye=cameraPosition-p;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform float clock;varying vec3 local,eye;
      float hash(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1031,.11369,.13787));q+=dot(q,q.yzx+19.19);
        return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main(){
        vec2 p=local.xy;float t=clock;
        vec3 col;float alpha;
        if(local.z<.5){
          float r=length(p),h=length(p*vec2(.5,1.));
          float swell=sin(7.*r-8.*t+noise(p*2.+vec2(0.,t)));
          float waves=noise(p*vec2(3.,6.)+vec2(t*.9,t*1.42));
          float glints=noise(p*vec2(6.,12.)-vec2(t*.62,t*1.79));
          float shiver=.48*waves+.31*glints+.21*swell;
          // The same phase drives expanding ripples and their highlights.
          // Positions are in the moving spring's local frame.
          vec2 gradient=vec2(dFdx(shiver),dFdy(shiver));
          float fresnel=pow(1.-abs(normalize(eye).y),3.);
          float ripple=.5+.5*cos(11.*h-9.1*t+2.14*waves+1.69*shiver);
          float crest=pow(ripple,9.)/(1.+.23*h*h);
          float sheen=clamp(dot(gradient,vec2(3.,-3.4)),0.,1.);
          vec3 deep=mix(vec3(.019,.088,.104),vec3(.068,.31,.309),noise(p*.81));
          vec3 sky=mix(vec3(.079,.182,.25),vec3(.74,.537,.303),smoothstep(.37,.72,shiver));
          col=mix(deep,sky,.23+.68*fresnel);
          float foam=(1.-smoothstep(.5,2.17,h+shiver))*(.35+.65*waves);
          float spark=smoothstep(.741,.91,shiver);
          float border=smoothstep(4.86,6.88,r+.59*waves);
          col=mix(col,vec3(.71,.913,.923),foam)+spark*.84;
          col+=vec3(.48,.831,.9)*(crest*.56+sheen*.23);
          col*=1.-.416*border;
          alpha=.79+foam*.119+fresnel*.082;
        }else if(local.z<2.9){
          float d=local.z;
          float path=p.y*9.-t*10.;
          float f=noise(vec2(p.x*8.+d,path+d));
          float streak=noise(vec2(p.x*29.+f*.62,path*.88+d*32.));
          float veil=noise(vec2(p.x*66.+f,path*1.24+d));
          float texture=.37*streak+.63*f;
          float white=smoothstep(.48,.97,texture+p.y*.187);
          col=mix(vec3(.066,.195,.222),vec3(.822,.926,.937),white);
          col+=vec3(.24,.32,.37)*smoothstep(.761,.971,veil);
          alpha=(.16+.49*texture+.281*veil)*(1.-smoothstep(.68,.995,abs(p.x)))*(d<1.5?.855:.616);
        }else{
          float d=length(p);
          float gleam=1.-smoothstep(.0,.51,length(p-vec2(-.28,.28)));
          col=mix(vec3(.46,.682,.747),vec3(.83,.926,1.),.47*d+gleam);
          alpha=(.38+.43*gleam+.27*d)*(1.-smoothstep(.52,1.,d));
        }
        if(alpha<.01)discard;
        gl_FragColor=vec4(col,alpha);
        #include <colorspace_fragment>
      }`
  })
  const water=new T.Mesh(geo,material)
  water.name='Подземный водопад'
  water.userData.passable=true
  group.add(water)
  return water
}
