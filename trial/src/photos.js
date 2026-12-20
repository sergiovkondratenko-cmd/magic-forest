import * as T from 'three'
// Keep the scene self-contained for local file:// and the offline ZIP.
// esbuild supplies both CC0 tiles. Node geometry and GIS tests do not need a DOM.
const tiles=typeof __PHOTO_TILES__==='undefined'?null:__PHOTO_TILES__
function tile(id){
 if(!tiles||typeof document==='undefined')return null
 const texture=new T.TextureLoader().load(tiles[id])
 texture.colorSpace=T.SRGBColorSpace
 texture.wrapS=texture.wrapT=T.RepeatWrapping
 texture.anisotropy=4
 return texture
}
export const grassPhoto=tile('ground037'),slatePhoto=tile('rock023')
