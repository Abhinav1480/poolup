import type {Map as GLMap} from 'maplibre-gl'
type P=[number,number]
export function satelliteDetails(m:GLMap,enabled:()=>boolean){
 const id='satellite-architecture'
 m.addSource(id,{type:'geojson',data:{type:'FeatureCollection',features:[]},maxzoom:19,tolerance:0})
 m.addLayer({id,type:'fill-extrusion',source:id,minzoom:16.5,paint:{
 'fill-extrusion-base':['get','base'],'fill-extrusion-height':['get','height'],
 'fill-extrusion-color':['get','tint'],'fill-extrusion-vertical-gradient':true
 }})
 let last='',timer=0
 function refresh(){
 const visible=enabled()&&m.getPitch()>15&&m.getZoom()>=16.5
 if(m.getLayoutProperty(id,'visibility')!==(visible?'visible':'none'))m.setLayoutProperty(id,'visibility',visible?'visible':'none')
 if(!visible)return
 const c=m.getCenter(),sx=111320*Math.cos(c.lat*Math.PI/180),sy=111320
 const key=[Math.round(c.lng*3000),Math.round(c.lat*3000),Math.floor(m.getZoom()),m.areTilesLoaded()].join('/')
 if(last===key)return
 const features:any[]=[],seen=new Set<string>()
 const geo=(x:number,y:number)=>[c.lng+x/sx,c.lat+y/sy]
 function slab(x:number,y:number,a:number,w:number,d:number,base:number,height:number,tint:string){
 const u=Math.cos(a),v=Math.sin(a)
 const corner=(i:number,j:number)=>geo(x+i*w*u/2-j*d*v/2,y+i*w*v/2+j*d*u/2)
 const p=corner(-1,-1)
 features.push({type:'Feature',properties:{base,height,tint},geometry:{type:'Polygon',coordinates:[[p,corner(1,-1),corner(1,1),corner(-1,1),p]]}})
 }
 const buildings:any[]=[]
 for(const f of m.querySourceFeatures('openmaptiles',{sourceLayer:'building'})){
 const g:any=f.geometry
 if(f.properties.hide_3d||f.properties.render_min_height>0)continue
 for(const poly of g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[]){
 const ring:P[]=poly[0].map(([x,y]:P)=>[(x-c.lng)*sx,(y-c.lat)*sy])
 const [x,y]=ring[0],r=Math.hypot(x,y)
 if(r>340||seen.has(String(ring[0])))continue
 seen.add(String(ring[0]))
 buildings.push({ring,r,h:Math.max(4,+f.properties.render_height||7),simple:poly.length===1&&ring.length===5})
 }}
 for(const {ring,r,h,simple} of buildings.sort((a,b)=>a.r-b.r)){
 if(features.length>5500)break
 const floors=Math.min(16,Math.max(1,Math.round(h/3.3))),step=h/floors
 for(let i=1;i<ring.length;i++){
 const [x,y]=ring[i-1],[u,v]=ring[i],w=Math.hypot(u-x,v-y),a=Math.atan2(v-y,u-x)
 if(w<2)continue
 slab((x+u)/2,(y+v)/2,a,w,.32,h-.12,h+.36,'#ece6dc')
 const n=r>135?1:Math.min(15,Math.floor(w/3.1))
 for(let j=0;j<n;j++)for(let k=0;k<floors;k++){
 const t=(j+.5)/n
 slab(x+t*(u-x),y+t*(v-y),a,w/n*(r>135?.88:.61),.36,k*step+.93,k*step+step*.79,['#466274','#314b5a','#647e8a'][(j+k+i)%3])
 }
 }
 if(simple){
 const [a,b,d]=ring,span=Math.hypot(a[0]-b[0],a[1]-b[1]),depth=Math.hypot(d[0]-b[0],d[1]-b[1])
 if(Math.min(span,depth)<7)continue
 const x=(a[0]+d[0])/2,y=(a[1]+d[1])/2,angle=Math.atan2(b[1]-a[1],b[0]-a[0])
 slab(x,y,angle,3.6,2.8,h,h+1.55,'#b9b2a5')
 if(Math.floor(span)%2)slab(x,y,angle,1.35,1.35,h+1.55,h+2.65,'#384554')
 else for(let j=-1;j<=1;j++)slab(x+j*Math.cos(angle),y+j*Math.sin(angle),angle,.93,2.3,h+1.55,h+1.72,'#29455c')
 }
 }
 if(features.length)last=key
 m.getSource<any>(id)?.setData({type:'FeatureCollection',features})
 }
 function schedule(){if(!timer)timer=window.setTimeout(()=>{timer=0;if(m.getLayer(id))refresh()},280)}
 m.on('move',schedule);m.on('sourcedata',e=>{if(e.sourceId==='openmaptiles')schedule()})
 m.on('remove',()=>clearTimeout(timer))
 return refresh
}
