import React,{useEffect,useRef,useState} from 'react'
type Point=[number,number]
const key=(import.meta as any).env.VITE_GOOGLE_MAPS_API_KEY?.trim()
let library:Promise<any>
function maps(){
 return library??=new Promise((resolve,reject)=>{
 const w=window as any
 w.poolupGoogleReady=()=>resolve(w.google.maps)
 w.gm_authFailure=()=>window.dispatchEvent(new Event('poolup-auth-failed'))
 const script=document.createElement('script')
 script.async=true
 script.onerror=()=>reject(Error('Google Maps unavailable'))
 script.src='https://maps.googleapis.com/maps/api/js?loading=async&callback=poolupGoogleReady&key='+encodeURIComponent(key)
 document.head.append(script)
 })
}
export function LiveStreet({fallback,sampler}:any){
 const [title,setTitle]=useState("Kompally → CMR Technical Campus")
 const street=useRef<HTMLDivElement>(null),mini=useRef<HTMLDivElement>(null)
 const [failed,fail]=useState(false),[message,say]=useState('Loading street photography…'),[routes,setRoutes]=useState<any[]>([]),[index,select]=useState(0)
 const [playing,run]=useState(true),[percent,show]=useState(0)
 const motion=useRef({playing:true,t:0})
 useEffect(()=>{
 if(!key)return
 const auth=()=>fail(true)
 window.addEventListener('poolup-auth-failed',auth)
 const saved=sessionStorage.getItem('ridePreview')
 if(saved){
 try{
 const data=JSON.parse(saved)
 if(!data.routes?.[data.index]?.geometry?.coordinates?.length)throw Error()
 setTitle(data.names.join(' → '));select(data.index);setRoutes(data.routes)
 }catch{fail(true)}
 }else fetch('/road.json').then(r=>r.json()).then(d=>setRoutes(d.routes)).catch(auth)
 return()=>window.removeEventListener('poolup-auth-failed',auth)
 },[])
 useEffect(()=>{
 if(!key||failed||!routes.length)return
 let disposed=false,frame=0,nonce=0,model:any,pano:any
 const route=routes[index],sample=sampler(route.geometry.coordinates)
 const state=motion.current
 state.t=0;show(0)
 const point=([lng,lat]:Point)=>({lat,lng})
 const timer=setTimeout(()=>{if(!disposed&&!model)fail(true)},15000)
 maps().then(async g=>{
 const {StreetViewService,StreetViewPanorama}=await g.importLibrary('streetView')
 const {Map,Polyline,Circle}=await g.importLibrary('maps')
 if(disposed)return
 model=new Map(mini.current,{center:point(sample(0).point),zoom:16,streetViewControl:false,mapTypeControl:false,fullscreenControl:false})
 new Polyline({map:model,path:route.geometry.coordinates.map(point),strokeColor:'#008c52',strokeWeight:6})
 const car=new Circle({map:model,radius:12,fillColor:'#0267c9',fillOpacity:1,strokeColor:'#fff',strokeWeight:3})
 const service=new StreetViewService()
 pano=new StreetViewPanorama(street.current,{visible:false,linksControl:false,clickToGo:false,fullscreenControl:true,addressControl:true})
 let last=performance.now(),previous=-1000,lastPano='',lastPan=-1000
 function tick(now:number){
 if(disposed)return
 if(state.playing&&!document.hidden)state.t=Math.min(1,state.t+Math.min(now-last,150)*.012/route.distance)
 last=now
 const pos=sample(state.t),location=point(pos.point),meters=state.t*route.distance
 car.setCenter(location)
 if(Math.abs(meters-lastPan)>40){model.panTo(location);lastPan=meters}
 show(Math.round(state.t*100))
 if(Math.abs(meters-previous)>=55||(state.t===1&&previous!==meters)){
 previous=meters
 const token=++nonce
 service.getPanorama({location,radius:45,source:g.StreetViewSource.OUTDOOR,preference:g.StreetViewPreference.NEAREST}).then(({data}:any)=>{
 if(disposed||token!==nonce)return
 const id=data.location.pano
 if(id!==lastPano){pano.setPano(id);lastPano=id}
 pano.setPov({heading:(pos.angle+360)%360,pitch:3});pano.setVisible(true);say('')
 }).catch((e:any)=>{
 if(disposed||token!==nonce)return
 if(String(e).includes('REQUEST_DENIED')){fail(true);return}
 pano.setVisible(false);say('No street photo here. Checking again along the route.')
 })
 }
 if(state.t===1&&state.playing){state.playing=false;run(false)}
 frame=requestAnimationFrame(tick)
 }
 frame=requestAnimationFrame(tick)
 }).catch(()=>{if(!disposed)fail(true)})
 return()=>{disposed=true;clearTimeout(timer);cancelAnimationFrame(frame);pano?.setVisible(false);if(model)mini.current?.replaceChildren();street.current?.replaceChildren()}
 },[routes,index,failed])
 if(!key||failed)return <>{fallback}</>
 return <section><h2>{title}</h2><p>Simulated ride · Google Street View photography updates along the route. Drag to look around.</p>
 <div className="streetRide"><div className="roadPhoto"><div ref={street}/>{message&&<p role="status">{message}</p>}</div><div ref={mini}/></div>
 <div className="tabs">{routes.map((r,i)=><button key={i} className={index===i?'active':''} onClick={()=>select(i)}>Route {i+1} · {(r.distance/1000).toFixed(1)} km</button>)}
 <button onClick={()=>{const s=motion.current;if(s.t===1)s.t=0;s.playing=!s.playing;run(s.playing)}}>{playing?'Pause':percent===100?'Replay':'Resume'}</button></div>
 <input aria-label="Journey position" type="range" min={0} max={100} value={percent} onChange={e=>{motion.current.t=Number(e.target.value)/100;show(+e.target.value)}}/></section>
}
