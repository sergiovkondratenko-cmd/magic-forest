// Shared by the standing tree (№23) and the occupied hollow (№22).
// Each atlas ring records elevation, radius, and the two horizontal offsets.
export const trunk=[
 [-3,14,0,0],[1,11,0,0],[6,8.8,0,0],[12,7.9,0,0],
 [21,7.5,0,0],[31,7.2,-.8,.45],[48,7.2,.8,-1],[73,7.1,2.5,0],
 [102,6.6,-2,2],[132,5.7,-2,-4],[169,4.8,4,-2],
 [206,3.5,0,5],[242,1.8,-3,0]
]
export const sill=49.5

export function ringAt(height){
 const k=trunk.findIndex(r=>r[0]>height),a=trunk[k-1],b=trunk[k]
 const t=(height-a[0])/(b[0]-a[0])
 const lerp=i=>a[i]+(b[i]-a[i])*t
 return [lerp(2),lerp(3),lerp(1)]
}
