// Little readers can navigate by portraits. These are buttons for the same
// walkable spaces and moving characters as the numbered atlas.
const visits=[
 ['hedgehog','Ёж','#a8c885','#a37047','Попробуй найти дверцу за листьями орешника.'],
 ['hollow','Бельчата','#ffd099','#cc5e24','Куда ведут ступеньки вдоль ствола?'],
 ['mother','Зайчиха','#ecbcbb','#ad8267','Загляни в детскую на нижнем этаже.'],
 ['kits','Бобрята','#9dced0','#8d5837','Сколько малышей играет у воды?'],
 ['fox','Лиса','#eabc80','#da591f','Поищи в избушке ткацкий станок.'],
 ['wolf','Волк','#abc9d7','#566376','Посмотри, где Волк хранит дрова.'],
 ['pike','Щука','#8bcbb6','#637d46','Посмотри, как изгибается хвост щуки.'],
 ['birds','Птицы','#dcbfea','#396e75','Подожди у гнёздышка. Кто прилетит?'],
 ['spring','Гномы','#c9d691','#9a3a22','Как звучит вода в пещере?']
]
function icon(id,bg,fur){
 const shape=(d,c)=>'<path d="'+d+'" fill="'+c+'"/>'
 const dot=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>'
 const oval=(x,y,w,h,c)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+w+'" ry="'+h+'" fill="'+c+'"/>'
 const ink='#302525',cream='#fff1cd'
 const side=part=>part+'<g transform="translate(100 0) scale(-1 1)">'+part+'</g>'
 const eye=(x,y)=>dot(x,y,4.4,ink)+dot(x-1,y-1.4,1.45,'white')
 let a='',m='',face=oval(50,56,31,26,fur),eyes=side(eye(36,54)),y=66
 if(id==='pike')return dot(50,50,46,bg)+shape('M48 42Q51 22 65 25L68 47M70 55L91 37Q83 52 91 66L68 60M48 59Q52 77 63 78L61 58','#d58232')+
   shape('M6 58Q16 53 26 44Q42 30 76 49L76 60Q52 72 17 68Z',fur)+shape('M7 58Q29 66 70 59Q33 80 7 58',cream)+eye(28,50)+[42,51,60].map(x=>dot(x,48,2.6,bg)+dot(x+4,55,2,bg)).join('')
 if(id==='hedgehog'){
  let d='M50 83'
  for(let i=0;i<=26;i++){const t=2.85+i*(3.72/26),r=i%2?34:44;d+=' L'+(50+r*Math.cos(t))+' '+(57+r*Math.sin(t))}
  a=shape(d,'#623821')+side(dot(25,47,9,'#ba7b49'))
  face=shape('M50 86Q-2 58 33 40Q44 36 50 53Q64 28 79 48Q89 65 50 86','#ecc591')
  eyes=side(eye(34,58));y=75
 }else if(id==='mother'){
  a=side(shape('M44 47C1 -2 45 -10 46 42',fur)+shape('M41 39Q20 4 37 17Z','#fbb095'))
  face=oval(50,62,30,24,fur);eyes=side(eye(36,60));y=69
 }else if(id==='hollow'){
  a=side(shape('M22 47Q14 33 21 11L25 19L30 12L39 37',fur)+shape('M25 43L25 26L35 40','#ffc175'))
  face+=side(oval(30,67,14,11,'#e7802f'))
 }else if(id==='kits'){
  a=side(dot(24,39,11,fur)+dot(24,39,6,'#512e1e'))
  face=oval(50,56,34,30,fur);m=shape('M42 70h16v16H42Z','white')+shape('M49 74h2v12h-2Z',ink)
 }else if(id==='fox'||id==='wolf'){
  a=side(shape('M20 51L18 14L45 34Z',fur)+shape('M24 40L24 25L36 36Z',ink))
  face=shape('M10 57Q50 2 90 57L50 86Z',fur)+side(shape('M10 57Q28 48 50 74V86Z',cream))
  y=74
 }else if(id==='birds'){
  face=oval(50,57,34,30,fur)+oval(50,68,23,19,'#ffbd47')+side(dot(35,52,12,cream))+shape('M50 34Q30 12 55 28L69 18L63 36',fur)
  m=shape('M39 60L50 52L61 60L50 72Z','#e27732')
 }else if(id==='spring'){
  face=shape('M17 48Q11 76 50 95Q90 74 83 48',cream)+oval(50,53,28,17,'#f7a668')+shape('M16 45Q21 15 67 6L83 9Q63 12 78 45',fur)+oval(49,43,34,6,'#c24c2d')
  m=oval(50,63,10,7,'#de815b')
 }
 if(!['spring','birds'].includes(id))m+=side(oval(43,y+4,10,7,cream))+oval(50,y,7,4.6,id==='mother'?'#bc6647':ink)
 return dot(50,50,46,bg)+a+face+eyes+m
}
export function visitsUI(jump){
 const grid=document.getElementById('portraits')
 const seen=new Set()
 try{for(const key of JSON.parse(localStorage.getItem('forest.visits.8')||localStorage.getItem('forest.visits.7')||'[]'))seen.add(key)}catch{}
 for(const [key,label,bg,fur,hint] of visits){
  const b=document.createElement('button')
  b.innerHTML='<svg viewBox="0 0 100 100" aria-hidden="true">'+icon(key,bg,fur)+'</svg>'+label
  b.classList.toggle('seen',seen.has(key))
  b.onclick=()=>{
   jump(key,hint)
   seen.add(key);b.classList.add('seen')
   try{localStorage.setItem('forest.visits.8',JSON.stringify([...seen]))}catch{}
  }
  grid.append(b)
 }
}
