import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs';
import {build} from 'esbuild';
const tiles=Object.fromEntries(['rock023','ground037'].map(id=>[id,'data:image/jpeg;base64,'+read('textures/'+id+'.jpg').toString('base64')]))
const js=(await build({define:{__PHOTO_TILES__:JSON.stringify(tiles)},entryPoints:['src/main.js'],bundle:true,write:false,minify:true,target:'safari15',legalComments:'none'})).outputFiles[0].text
const licenses=['three','three-mesh-bvh','delaunator','robust-predicates'].map(k=>read('node_modules/'+k+'/LICENSE','utf8')).join('\n')
let html=read('src/page.html','utf8').replace('/*STYLE*/',()=>read('src/style.css','utf8')).replace('/*SCRIPT*/',()=>js.replaceAll('</script','<\\/script'))
mkdirSync('dist',{recursive:true})
write('dist/index.html',html+'\n<!--\n'+licenses+'\n'+read('textures/credits.txt','utf8')+'\n-->')
console.log('Built dist/index.html',html.length)
write('dist/pair.html',read('mac/pair.html','utf8').replace('/*QR*/',()=>read('node_modules/qrcode-generator/qrcode.js','utf8')))
write('dist/iPhone.command',read('mac/iPhone.command'),{mode:0o755})
write('dist/START.txt',read('mac/START.txt'))
