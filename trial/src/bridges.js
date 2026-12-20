// Structural footprints are the four survey corners in the approved atlas.
// u goes across the road, v from its northern bank to the southern one.
// Geometry and collision surfaces share the same bilinear projection.
import * as THREE from 'three';
import {slatePhoto,grassPhoto} from './photos.js'

// Stone courses and oak spars need their own grain directions. Use the long
// edge of each board, not a planar projection shared by all five structures.
function weathered(id){
  const stone=id===10
  const mat=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,
    map:slatePhoto,roughness:.86,defines:stone?{MASONRY:1}:{}})
  if(!slatePhoto)return mat
  mat.onBeforeCompile=shader=>{
    shader.uniforms.lichen={value:grassPhoto}
    shader.vertexShader='varying vec3 course;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ncourse=position;')
    shader.fragmentShader='varying vec3 course;uniform sampler2D lichen;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      vec2 st=vMapUv;
      vec3 m=texture2D(lichen,course.xz*.16+course.y*vec2(.05,.13)).rgb;
      float bed=dot(m,vec3(.26,.61,.13));
      float wet=1.-smoothstep(.14,2.5,course.y+.66*bed);
      float grain;
      #ifdef MASONRY
       vec3 chips=texture2D(map,st*.27).rgb;
       vec3 pitted=texture2D(map,st*.75+chips.xy*.04).rgb;
       grain=dot(chips*.8+pitted*.3,vec3(.31,.52,.17));
       float stain=smoothstep(.14,.44,bed)*(.32+.45*wet);
       vec3 patina=vec3(.67,.81,.78)*(.41+grain*2.51);
       diffuseColor.rgb*=mix(patina,vec3(.162,.314,.082)*(.69+bed),stain);
      #else
       float rings=st.y*14.+.5*sin(st.x*2.2)+.18*sin(1.2*st.y+st.x);
       vec3 bark=texture2D(map,vec2(st.x*.11,st.y*.87+.016*sin(rings))).rgb;
       vec3 hair=texture2D(map,st*vec2(.17,2.6)).rgb;
       grain=.72*bark.r+.28*hair.r+.06*sin(rings);
       diffuseColor.rgb*=(.25+grain*2.87+.43*bed)*vec3(.94,.91,.92);
      #endif
      diffuseColor.rgb*=1.-.56*wet;
    `).replace('#include <normal_fragment_maps>',`
      vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
      vec3 t=cross(dy,normal),b=cross(normal,dx);
      float det=dot(dx,t);
      normal=normalize(normal-.086*sign(det)*(t*dFdx(grain)+b*dFdy(grain))/max(.00001,abs(det)));
    `).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor-=.42*wet;')
  }
  return mat
}

const mix = (a,b,t) => a + t*(b-a);
const up = new THREE.Vector3(0,1,0);

function frame([a,b,c,d]) {
  function point(u,v,h=0) {
    return new THREE.Vector3(
      mix(mix(a[0],b[0],u),mix(d[0],c[0],u),v), h,
      -mix(mix(a[1],b[1],u),mix(d[1],c[1],u),v)
    );
  }
  function inverse(x,y) {
    let u=.5, v=.5;
    for (let i=0; i<3; i++) {
      const ux=mix(b[0]-a[0],c[0]-d[0],v), uy=mix(b[1]-a[1],c[1]-d[1],v);
      const vx=mix(d[0]-a[0],c[0]-b[0],u), vy=mix(d[1]-a[1],c[1]-b[1],u);
      const dx=x-mix(a[0],d[0],v)-u*ux, dy=y-mix(a[1],d[1],v)-u*uy;
      const det=ux*vy-uy*vx;
      u+=(dx*vy-dy*vx)/det;
      v+=(dy*ux-dx*uy)/det;
    }
    return [u,v];
  }
  return {point, inverse};
}

// One batch per structure; strokes, end grain and ropes are also 3-D.
function batch() {
  const coords=[], colors=[], indices=[],uv=[];
  function face(a,b,c,d,tint) {
    const i=coords.length/3;
    const col=new THREE.Color(tint);
    const side=d||c,x=a.distanceTo(b),y=a.distanceTo(side)
    const u=x>y?x:0,v=x>y?y:0,offset=(i%67)*.193
    uv.push(offset,0,offset+u,x-u,offset+u+y-v,x-u+v)
    if(d)uv.push(offset+y-v,v)
    for(const p of d?[a,b,c,d]:[a,b,c]) {
      coords.push(p.x,p.y,p.z);
      colors.push(col.r,col.g,col.b);
    }
    indices.push(i,i+1,i+2);
    if (d) indices.push(i,i+2,i+3);
  }
  function prism(bottom,top,tint) {
    face(...bottom,tint);
    face(...top,tint);
    for(let i=0;i<4;i++) {
      const j=(i+1)%4;
      face(bottom[i],bottom[j],top[j],top[i],tint);
    }
  }
  function limb(a,b,r,tint,r2=r,n=7,cap=tint) {
    const axis=b.clone().sub(a).normalize();
    const side=new THREE.Vector3().crossVectors(Math.abs(axis.y)>.95 ? new THREE.Vector3(1,0,0) : up,axis).normalize();
    const other=new THREE.Vector3().crossVectors(side,axis);
    let p,q;
    for(let i=0;i<=n;i++) {
      const ang=2*Math.PI*i/n;
      const radial=side.clone().multiplyScalar(Math.cos(ang)).addScaledVector(other,Math.sin(ang));
      const v=a.clone().addScaledVector(radial,r), w=b.clone().addScaledVector(radial,r2);
      if(i) {
        face(p,v,w,q,tint);
        face(a,v,p,null,cap);
        face(b,q,w,null,cap);
      }
      p=v; q=w;
    }
  }
  function flush(parent,id) {
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(coords,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    g.setIndex(indices);
    g.computeVertexNormals();
    const mesh=new THREE.Mesh(g,weathered(id));
    mesh.name='structure-'+id;
    mesh.userData.site=id;
    parent.add(mesh);
  }
  return {face,prism,limb,flush};
}

export function buildBridges(c) {
  const decks=[];
  for(const f of c.layers.structure) {
    const id=Number(f.properties.link), ring=f.geometry.coordinates[0];
    const {point:p,inverse}=frame(ring), s=c.scale(id);
    const random=c.rng(1600+id), pick=items=>items[Math.floor(random()*items.length)];
    const {limb,prism,flush,face}=batch();
    const xy=(u,v)=>{const q=p(u,v); return [q.x,-q.z]};
    const dirt=(u,v)=>c.base(...xy(u,v));
    function solid(a,b,r) {
      const dx=b.x-a.x, dy=a.z-b.z;
      c.box((a.x+b.x)/2,-(a.z+b.z)/2,Math.hypot(dx,dy)/2,r,Math.atan2(dy,dx));
    }
    function block(u0,u1,v0,v1,low,high,tint) {
      const layer=h=>[[u0,v0],[u1,v0],[u1,v1],[u0,v1]].map(([u,v])=>p(u,v,typeof h==='number'?h:h(v,u)));
      prism(layer(low),layer(high),tint);
    }
    const wood=['#965937','#ae7042','#b47c4b','#835332','#a66635'];
    const chalk=['#cbab76','#aa916b','#c6a574','#d1b989','#c2a579','#af966e'];
    if(id===10 || id===12) {
      const big=id===10;
      const north=Math.max(.1,dirt(.5,0))+.14, south=Math.max(.1,dirt(.5,1))+.14;
      // Sloped endpoints merge into the path at its exact elevation.
      const deck=v=>mix(north,south,v)+(big?16:1.5)*s*4*v*(1-v);
      decks.push({ring,inverse,deck});
      for(const u of big?[.032,.968]:[.024,.976]) solid(p(u,0),p(u,1),big?1.75:.52);
      if(big) {
        // The deck stays on the surveyed spline. Split each coping and
        // flagstone into a recessed bed and a hand-worn sloping edge.
        function dressed(u0,u1,v0,v1,low,high,tint){
          const inset=.037+.04*random(),bevel=.061+.035*random()
          const row=(u,v,y)=>p(u,v,typeof y==='number'?y:y(v,u))
          const pts=[[u0,v0],[u1,v0],[u1,v1],[u0,v1]]
          const bed=pts.map(([u,v])=>row(u,v,low))
          const rim=pts.map(([u,v])=>row(u,v,high).addScaledVector(up,-bevel))
          const cap=pts.map(([u,v])=>{
            const k=inset*(.65+random())
            return row(u+Math.sign(u1+u0-2*u)*k/50,v+Math.sign(v1+v0-2*v)*k/104,high)
          })
          face(...cap,tint)
          const side=new THREE.Color(tint).multiplyScalar(.74)
          for(let j=0;j<4;j++){
            const next=(j+1)%4
            face(bed[j],bed[next],rim[next],rim[j],side)
            face(rim[j],rim[next],cap[next],cap[j],tint)
          }
        }
        // Masonry arch, including the dark intrados and a full ring of
        // wedge-shaped voussoirs on each face.
        const under=v=>{
          const k=(v-.5)/.31;
          return k*k<=1 ? -1+14*s*Math.sqrt(1-k*k) : -8;
        };
        const breaks=[0,.1,.189,.19];
        for(let i=1;i<=28;i++)breaks.push(.5-.31*Math.cos(i*Math.PI/28));
        breaks.push(.811,.90,1);
        for(let i=1;i<breaks.length;i++)block(.003,.997,breaks[i-1],breaks[i],under,deck,'#786146');
        for(const sign of [-1,1]){
          const edge=t=>(sign===1?1:0)+t*sign;
          // Rubble coursing below the rail.
          for(let row=0;row<5;row++){
            const high=v=>deck(v)-row*3.5*s;
            const low=v=>Math.max(high(v)-3.28*s,under(v)+.2);
            for(let i=0;i<18;i++){
              const l=Math.max(0,(i-(row%2)*.5)/17), r=Math.min(1,(i+1-(row%2)*.5)/17-.002);
              if(l>=r || low(l)>=high(l) || low(r)>=high(r))continue;
              block(edge(-.005),edge(.004+random()*.006),l,r,low,high,pick(chalk));
            }
          }
          for(let j=0;j<17;j++) {
            function stone(t,rad,w) {
              const angle=Math.PI*t/17;
              return p(edge(w),.5-(.31+.032*rad)*Math.cos(angle),-1+(14+3.3*rad)*s*Math.sin(angle));
            }
            const wedge=w=>[stone(j+.025,0,w),stone(j+.975,0,w),stone(j+.975,1,w),stone(j+.025,1,w)];
            prism(wedge(-.01),wedge(.025),j===8?'#e3c68f':pick(chalk));
          }
          const z=h=>v=>deck(v)+h*s;
          for(let i=0;i<19;i++){
            const v=i/19,w=(i+1)/19;
            block(edge(-.065),edge(0),v,w,z(-.14),z(4.1),'#857254');
            for(let k=0;k<2;k++){
              const l=Math.max(0,v-k/38),r=(i===18?1:w-k/38)-.0015;
              block(edge(-.068),edge(.006),l,r,z(k*2),z(k*2+1.92),pick(chalk));
            }
            dressed(edge(-.078),edge(.019),v,w-.001,z(4),z(4.82),pick(chalk));
          }
        }
        // Warm worn paving, staggered joints. Base follows the same curve.
        for(let i=0;i<32;i++){
          const v=i/32,w=(i+1)/32;
          block(.06,.94,v,w,t=>deck(t)-.75,deck,'#9d835e');
          for(let j=0;j<=8;j++){
            const u=.067+(j-(i%2)*.5)*.10825;
            const a=Math.max(.067,u),b=Math.min(.933,u+.1067);
            if(a>=b)continue;
            const h=.12+random()*.032;
            dressed(a,b,v,w-.00096,deck,t=>deck(t)+h,pick(['#c4ab8b','#afa084','#cec0a3','#b49e86']));
          }
        }
      } else {
        for(const u of [.035,.5,.965]){
          for(let j=0;j<5;j++)block(u-.024,u+.024,j/5,(j+1)/5,v=>deck(v)-2,v=>deck(v)-.65,'#67412b');
          for(const v of [.115,.885])limb(p(u,v,-5),p(u,v,deck(v)-.3),.95,'#674128',.85);
        }
        for(let i=0;i<37;i++){
          const l=i/37,r=(i+1)/37-.001;
          block(0,1,l,r,v=>deck(v)-.8,deck,pick(['#bc8951','#c6945c','#c38543','#ad713b']));
          for (const u of [.071,.929]) {
            const v=(l+r)/2;
            limb(p(u,v,deck(v)-.08),p(u,v,deck(v)+.04),.135,'#54311f',.11,5);
          }
          for(let j=0;j<2;j++){
            const u=.1+random()*.59,v=l+.004+random()*(r-l-.006);
            face(p(u,v,deck(v)+.02),p(u+.15,v+.0008,deck(v)+.02),p(u+.07,v+.0022,deck(v)+.02),null,'#9c653f');
          }
        }
        for(const u of [.024,.976]) for(let i=0;i<=9;i++){
          const t=i/9;
          block(u-.017,u+.017,t-.008,t+.008,v=>deck(v)-1,v=>deck(v)+6.15*s,'#885532');
          block(u-.022,u+.022,t-.01,t+.01,v=>deck(v)+5.95*s,v=>deck(v)+6.27*s,'#c28e53');
          if(i)for(const z of [2.8,5.55])block(u-.014,u+.014,(i-1)/9,t,v=>deck(v)+(z-.26)*s,v=>deck(v)+(z+.26)*s,'#a66a37');
        }
      }
    }
    if(id===8){
      // Mud, stones and coarse willow packed down to the bottom of the
      // channel. The crest bows towards the pond. Both ends key into land.
      const {sin,cos,abs,max,min}=Math
      const axis=t=>.5+.10*sin(3.14*t)+.033*sin(31*t)+.024*cos(67*t)
      const breadth=t=>.41+.056*cos(t*47)+.043*sin(t*22)
      const dry=t=>max(0,dirt(axis(t),t))
      const top=t=>dry(t)+(.70+.24*sin(t*29)+.13*cos(t*39)+.09*cos(t*58))*2.9*s
      const flank=(d,t)=>top(t)-abs(d)*s*(d>0?3.2:2.8)
      const pos=(d,t,z=0)=>p(axis(t)+breadth(t)*d,t,flank(d,t)+z)
      const mud=['#4c3729','#634731','#684e38','#594531','#503b30','#785437']
      const bark=['#614430','#775235','#906238','#694127','#543e32','#74553b','#9f7447']
      let previous
      // The narrow continuous core blocks movement through the inside
      // corners between successive oriented collision rectangles.
      solid(p(.5,-.002),p(.5,1.002),4.7)
      const steps=52
      for(let i=0;i<=steps;i++){
        const t=i/steps, cross=[]
        const bed=dirt(axis(t),t)
        for(let j=-4;j<=4;j++){
          const side=j<0?-1:1
          const d=j/4, foot=abs(j)===4
          const u=axis(t)+breadth(t)*(foot?side*1.9:d)
          const h=foot?min(bed,dirt(u,t),-1)-2:flank(d,t)+(.44*random()-.23)*s
          cross.push(p(u,t,h))
        }
        if(i>0){
          const last=(i-1)/steps
          solid(p(axis(last),last),p(axis(t),t),9.6*breadth(t)*2)
          for(let j=1;j<cross.length;j++)
            face(previous[j-1],previous[j],cross[j],cross[j-1],pick(mud))
        }
        if(i===0||i===steps){
          for(let j=2;j<cross.length;j++)face(cross[0],cross[j-1],cross[j],null,pick(mud))
        }
        previous=cross
      }
      // The cut ends of the longer limbs are criss-crossed by smaller
      // twigs. Their pitch follows the wet bank and their tips fork out.
      for(let i=0;i<690;i++){
        const t=.05+random()*.90, d=random()*1.68-.84
        const log=i%9===0, transverse=i%4===0
        const turn=(random()-.5)*.85, len=log?(.05+.10*random()):(.014+.047*random())
        const a=pos(d,t,(.55*random()-.22)*s)
        const v=min(.994,t+(random()<.5?-1:1)*len)
        const u=transverse?-d+turn:THREE.MathUtils.clamp(d+turn,-1,1)
        const b=pos(u,v,(random()-.31)*s)
        const r=(log?.31+random()*.20:.083+random()*.16)*s
        const color=pick(bark)
        const joint=a.clone().lerp(b,.58).add(new THREE.Vector3(random()-.5,s*(.18+random()*.91),0))
        limb(a,joint,r,color,.77*r,5,'#ba925d')
        limb(joint,b,.8*r,color,.42*r,4)
        if(i%3===0){
          const tip=joint.clone().lerp(b,.7).add(new THREE.Vector3(random()*5-2.5,(random()*2.7-.6)*s,random()*3-1.5))
          limb(joint,tip,.52*r,color,.032*s,3)
        }
      }
      // Scattered upright ends project through the wattle at uneven angles.
      for(let i=0;i<95;i++){
        const t=.08+.84*random(),d=random()*1.66-.83
        const a=pos(d,t,-.7*s),b=pos(d+(random()-.5)*.38,t+(random()-.5)*.033,(.61+random()*2.1)*s)
        const r=(.073+.16*random())*s
        limb(a,b,r,pick(bark),.7*r,5,'#c29660')
      }
    }
    if(id===14){
      // Whole unsawn logs and paired rope turns, like illustration 13.
      const base=Math.max(0,dirt(.5,.5),...ring.map(([x,y])=>c.base(x,y)));
      // Buoyancy holds each log partly below the waterline.
      const count=5,rad=1.65,level=base+.33*rad*s;
      for(let i=0;i<count;i++){
        const v=(i+.5)/count;
        const a=p(random()*.024,v,level),b=p(.98+random()*.02,v,level);
        limb(a,b,rad*s,pick(wood),rad*s,12,'#d6a25d');
        for(const t of [.17,.20,.80,.83]) {
          limb(a.clone().lerp(b,t),a.clone().lerp(b,t+.024),(rad+.12)*s,'#e3c884',(rad+.12)*s,10);
        }
        for (const [end,other] of [[a,b],[b,a]]) {
          for(let j=1;j<=4;j++){
            const from=end.clone().lerp(other,-.001*j);
            limb(from,end,rad*s*(1-.19*j),j%2?'#b27843':'#e9b869',rad*s*(1-.19*j),10);
          }
        }
      }
      decks.push({ring,inverse,deck:()=>level+rad*s});
    }
    if(id===36){
      // Lifted on its eastern hinge, with a child-height clear passage.
      const ground=dirt(.975,.5), axle=ground+7.25*s;
      const post=(u,b,h,col)=>block(u-.036,u+.036,.20,.80,b,h,col);
      post(.96,ground-1,axle+1.2*s,'#83532f');
      post(.96,axle-.6*s,axle+1.4*s,'#dbac51');
      solid(p(.96,.24),p(.96,.76),1.18);
      const arm=t=>p(.96-.76*t,.86,axle+Math.max(16,18*s)*t);
      for(let i=0;i<11;i++)limb(arm(i/11),arm((i+1)/11),.63*s,i%2?'#fce9ac':'#c54421',.63*s,10);
      limb(p(.96,.35,axle),p(.96,1.13,axle),.38*s,'#583522',.38*s,10);
    }
    flush(c.group,id);
  }
  return {
    walk(x,y) {
      for(const {ring,inverse,deck} of decks){
        if(!c.inside(x,y,ring))continue;
        const [u,v]=inverse(x,y);
        return deck(v,u);
      }
    }
  };
}
