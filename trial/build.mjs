import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs';
import {build} from 'esbuild';
const tiles=Object.fromEntries(['rock023','ground037'].map(id=>[id,'data:image/jpeg;base64,'+read('textures/'+id+'.jpg').toString('base64')]))
// Offline thumbnails captured from the live 3D models for the visit menu.
const portraits=Object.fromEntries('hedgehog hollow mother kits fox wolf pike birds spring'.split(' ').map(id=>[id,'data:image/webp;base64,'+read('textures/portraits/'+id+'.webp').toString('base64')]))
const licenses=['three','three-mesh-bvh','delaunator','robust-predicates'].map(k=>read('node_modules/'+k+'/LICENSE','utf8')).join('\n')
for(const [src,out] of [['src/','dist/'],['src/real/','dist/hedgehog/']]){
 if(process.argv[2]&&!src.endsWith(process.argv[2]+'/'))continue
 const js=(await build({define:{__PHOTO_TILES__:JSON.stringify(tiles),__PORTRAITS__:JSON.stringify(portraits)},entryPoints:[src+'main.js'],bundle:true,write:false,minify:true,target:'safari15',legalComments:'none'})).outputFiles[0].text
 let html=read(src+'page.html','utf8').replace('/*STYLE*/',()=>read(src+'style.css','utf8')).replace('/*SCRIPT*/',()=>js.replaceAll('</script','<\\/script'))
 mkdirSync(out,{recursive:true})
 write(out+'index.html',html+'\n<!--\n'+licenses+'\n'+read('textures/credits.txt','utf8')+'\n-->')
 console.log('Built '+out+'index.html',html.length)
}
write('dist/pair.html',read('mac/pair.html','utf8').replace('/*QR*/',()=>read('node_modules/qrcode-generator/qrcode.js','utf8')))
write('dist/iPhone.command',read('mac/iPhone.command'),{mode:0o755})
write('dist/START.txt',read('mac/START.txt'))
