// These frames belong to the atlas. Every portrait opens the live model.
const portraits=__PORTRAITS__
const visits=[
 ['hedgehog','Ёж','Нажмите «К Ежу», затем «Открыть дверь».'],
 ['hollow','Бельчата','Вдоль стен дупла поднимается лестница.'],
 ['mother','Зайчиха','Детская находится на нижнем этаже.'],
 ['kits','Бобрята','Трое малышей играют у самой кромки воды.'],
 ['fox','Лиса','В избушке стоит ткацкий станок.'],
 ['wolf','Волк','У стены сложены дрова.'],
 ['pike','Щука','Двигайтесь или поверните камеру, чтобы перестать следить за щукой.'],
 ['birds','Птицы','Понаблюдайте за птенцами в гнезде.'],
 ['spring','Гномы','У источника горные гномы набирают воду.']
]
export function visitsUI(jump){
 const grid=document.getElementById('portraits')
 const seen=new Set()
 try{for(const key of JSON.parse(localStorage.getItem('forest.visits.9')||localStorage.getItem('forest.visits.8')||localStorage.getItem('forest.visits.7')||'[]'))seen.add(key)}catch{}
 for(const [key,label,hint] of visits){
  const b=document.createElement('button')
  const img=document.createElement('img')
  img.alt='';img.src=portraits[key]
  b.append(img,label)
  b.classList.toggle('seen',seen.has(key))
  b.onclick=()=>{
   jump(key,hint)
   seen.add(key);b.classList.add('seen')
   try{localStorage.setItem('forest.visits.9',JSON.stringify([...seen]))}catch{}
  }
  grid.append(b)
 }
}
