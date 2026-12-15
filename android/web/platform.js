'use strict'
;(()=>{
 const bus=new EventTarget()
 window.chrome??={}
 window.chrome.webview=bus
 bus.postMessage=value=>FrameHost.postMessage(typeof value==='string'?value:JSON.stringify(value))
 FrameHost.onmessage=e=>{
   const data=JSON.parse(e.data)
   if(data.failedUrl){
     const frame=document.querySelector('#screen iframe')
     if(!frame?.name.startsWith('frame-player-')||frame.src!==data.failedUrl)return
     data.failedPlayer=frame.name
   }
   bus.dispatchEvent(new MessageEvent('message',{data}))
 }
 // Older WebView builds need a Promise capability for the shared request queue.
 Promise.withResolvers??=()=>{
   let resolve,reject
   const promise=new Promise((yes,no)=>{resolve=yes;reject=no})
   return {promise,resolve,reject}
 }
 window.setFrameAudio??=()=>window.dispatchEvent(new CustomEvent('frameAudioLimit',{detail:true}))
})()
