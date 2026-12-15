;(() => {
 const trigger=button('',()=>panel.showModal())
 trigger.id='updatesButton'
 trigger.setAttribute('aria-haspopup','dialog')
 trigger.append(el('i','','\uE895'),el('span','','Updates'))
 $('#shieldButton').before(trigger)
 const panel=el('dialog')
 panel.id='updateDialog'
 panel.setAttribute('aria-labelledby','updateTitle')
 panel.innerHTML=`<h2 id="updateTitle">FRAME updates</h2>
   <div class="version"></div>
   <p role="status"></p>
   <progress max="100" aria-label="Download progress" hidden></progress>
   <small>FRAME checks GitHub at launch and every six hours. No sign-in needed. You choose when to install.</small>
   <footer></footer>`
 document.body.append(panel)
 const send=action=>chrome.webview.postMessage('update:'+action)
 const main=button('',()=>send(main.dataset.action),'primary')
 const progress=panel.querySelector('progress')
 panel.querySelector('footer').append(button('Close',()=>panel.close()),main)
 function render({current,latest,state,message,busy,percent}){
   const available=state==='available'||state==='ready'
   const label=available?'Update available · v'+latest:'Updates'
   trigger.title=label
   trigger.setAttribute('aria-label',label)
   trigger.classList.toggle('available',available)
   trigger.querySelector('span').textContent=state==='ready'?'Install update':available?'Update available':'Updates'
   panel.querySelector('.version').textContent='Installed  ·  v'+current
   panel.querySelector('p').textContent=message||({
     checking:'Checking GitHub…',current:'You’re up to date.',
     available:'Version '+latest+' is available.',
     downloading:percent===100?'Verifying the update…':'Downloading v'+latest+' · '+percent+'%',
     ready:'Version '+latest+' is verified. Restart FRAME to install it.',
     installing:'Restarting FRAME…'
   })[state]
   progress.hidden=state!=='downloading'
   progress.value=percent||0
   main.dataset.action=state==='ready'?'install':state==='available'?'download':'check'
   main.textContent=({install:'Restart & install',download:'Download update',check:'Check now'})[main.dataset.action]
   main.hidden=!!busy
 }
 chrome.webview.addEventListener('message',({data})=>{if(data?.update)render(data.update)})
 render({current:'…',state:'checking',busy:true})
 if(location.search!=='?test')send('init')
})()
