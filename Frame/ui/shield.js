;(() => {
 const panel=$('#shieldDialog'), toggle=$('#shieldToggle'), status=$('#shieldState')
 const triggers=['shieldButton','playerShield'].map(id=>{
   const trigger=button('',()=>panel.showModal())
   trigger.id=id
   trigger.title='Ad blocking'
   trigger.setAttribute('aria-label','Ad blocking')
   trigger.setAttribute('aria-haspopup','dialog')
   trigger.setAttribute('aria-controls',panel.id)
   trigger.innerHTML='<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 3.5 5v6c0 5 4.2 9.2 8.5 11 4.3-1.8 8.5-6 8.5-11V5Z"/><path class="shieldCheck" d="m8 12 2.6 2.6 5.5-6"/></svg>'
   if(id==='shieldButton'){
     trigger.append(el('span','','Ad blocking'))
     const actions=el('div','railActions')
     $('#open').before(actions)
     actions.append(trigger,$('#open'))
   }else $('#volumeButton').before(trigger)
   return trigger
 })

 let timer, requested
 function display({enabled,available,name}){
   clearTimeout(timer)
   const active=available&&enabled
   toggle.checked=active
   toggle.disabled=!available
   $('#shieldEngine').textContent=name||'Playback protection'
   const label='Ad blocking · '+(!available?'Unavailable':active?'On':'Off')
   for(const trigger of triggers){
     trigger.title=label
     trigger.setAttribute('aria-label',label)
     trigger.classList.toggle('shieldEnabled',active)
   }
   if(!available)status.textContent='Ad blocking is unavailable. Restart FRAME to try again.'
   else if(requested!==undefined&&requested!==enabled)status.textContent='Could not change the setting. '+label
   else if(requested!==undefined&&!player.hidden)status.textContent=label+'. Reopen the video to apply this change.'
   else status.textContent=active?'Filtering ad and tracking requests.':'Ad and tracking requests are allowed.'
   requested=undefined
 }
 function request(enabled){
   requested=enabled
   toggle.disabled=true
   status.textContent=enabled===undefined?'Checking availability…':'Applying change…'
   timer=setTimeout(()=>display({available:false}),10000)
   chrome.webview.postMessage(enabled===undefined?'shield:get':enabled?'shield:on':'shield:off')
 }
 chrome.webview.addEventListener('message',({data})=>{
   if(data?.shield)display(data.shield)
 })
 toggle.onchange=()=>request(toggle.checked)
 $('#shieldDone').onclick=()=>panel.close()
 request()
})()
