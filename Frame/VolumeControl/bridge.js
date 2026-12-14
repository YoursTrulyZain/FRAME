// FRAME adapter for Chaython/volumecontrol's v3 page bridge.
// Only the app document sets gain. Embedded players can report limitations.
;(() => {
 const origin = 'https://frame.example'
 const root = window === top
 if (root && location.origin !== origin) return
 const token = Array.from(crypto.getRandomValues(new Uint32Array(8))).join('-')
 const envelope = {source:'volume-control-extension',target:'volume-control-page-audio',version:3,token}
 let settings, heartbeat, limited = false
 function sync(){
   if (!settings) return
   const {enabled,dB,mono,muted,normalizerEnabled} = settings
   window.postMessage({...envelope,command:'setState',enabled,muted,
     dB:limited ? Math.min(0,dB) : dB,mono:mono&&!limited,
     normalizerEnabled:normalizerEnabled&&!limited}, '*')
 }
 function apply(state){
   settings = state
   sync()
   clearInterval(heartbeat)
   if(state.enabled) heartbeat=setInterval(()=>window.postMessage({...envelope,command:'heartbeat'},'*'),3000)
 }
 function report(){
   top.postMessage({frameAudioStatus:true, limited},origin)
 }
 addEventListener('message',({source,data,origin:sender})=>{
   if (!data) return
   if (!root && source===top && sender===origin && data.frameAudioState) apply(data.frameAudioState)
   if (source!==window || data.source!==envelope.target || data.token!==token) return
   if (data.command==='requestState') sync()
   if (data.command==='pageRestrictionChanged'){
     limited=!!data.restriction
     sync()
     report()
   }
 })
 if (!root) {
   report()
   addEventListener('pageshow',report)
   return
 }
 const children = new Map()
 function notify(){
   for (const child of children.keys()) if(child.closed) children.delete(child)
   window.dispatchEvent(new CustomEvent('frameAudioLimit',{detail:limited||[...children.values()].some(Boolean)}))
 }
 function send(child){
   child.postMessage({frameAudioState:settings},'*')
 }
 addEventListener('message',({source,data})=>{
   if (!data?.frameAudioStatus || !source || source.top!==window) return
   if (source!==window){
     children.set(source,!!data.limited)
     if (settings) send(source)
   }
   notify()
 })
 window.setFrameAudio=state=>{
   apply(state)
   notify()
   for(const child of children.keys()) send(child)
   if(!state.enabled) children.clear()
 }
})()
