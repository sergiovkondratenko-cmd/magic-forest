// Revision 03. The reed bed occupies the submerged northern shelf. Both
// clearings for the floating objects are enclosed in the same stand.
export function wetlands(model){
  const find=(kind,id)=>model.features.find(f=>f.properties.layer===kind&&(!id||Number(f.properties.link)===id))
  const mark=(id,xy)=>{find('site',id).geometry.coordinates=xy}
  const ring=(f,a)=>{f.geometry.coordinates=[[...a,a[0]]]}
  ring(find('reeds'),[
    [100,681.1],[134.44,697.23],[206.07,731.5],[295.17,768.44],[325,769.77],
    [320,757],[308,749],[310,739],[292,729],[285,715],[267,711],[253,701],
    [233,702],[223,688],[204,684],[190,666],[166,663],[153,650],[138,646],
    [124,657],[112,661]
  ])
  mark(15,[159,685])
  mark(14,[267,727])
  // Five lashed logs, lying diagonally in an open pocket of the reeds.
  ring(find('structure',14),[[258.2,738.28],[281.12,730.72],[275.8,715.72],[252.88,723.28]])
  // The nominal section overlaps dry ground at both ends. The west flank
  // faces the stream, the east flank retains the pond.
  find('site',8).properties.name='Бобровья дамба'
  mark(8,[1190.5,849])
  const dam=find('structure',8)
  ring(dam,[[1155,931],[1177,937],[1226,767],[1204,761]])
  Object.assign(dam.properties,{material:'earth_logs_branches',water:'9',outlet:'11'})
}
