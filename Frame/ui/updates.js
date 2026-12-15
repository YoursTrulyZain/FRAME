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
   <section class="releaseNotes" aria-labelledby="releaseHeading" hidden>
    <h3 id="releaseHeading"></h3>
    <ul tabindex="0" aria-labelledby="releaseHeading"></ul>
    <small>No changes were listed for this release.</small>
   </section>
   <small>FRAME checks GitHub at launch and every six hours. No sign-in needed. You choose when to install.</small>
   <footer></footer>`
 document.body.append(panel)
 const send=action=>chrome.webview.postMessage('update:'+action)
 const main=button('',()=>send(main.dataset.action),'primary')
 const progress=panel.querySelector('progress')
 const notes=panel.querySelector('.releaseNotes'),list=notes.querySelector('ul')
 let displayedVersion
 panel.querySelector('footer').append(button('Close',()=>panel.close()),main)
 function render({current,latest,changes=[],state,message,busy,percent}){
   const available=state==='available'||state==='ready'
   const label=available?'Update available · v'+latest:'Updates'
   trigger.title=label
   trigger.setAttribute('aria-label',label)
   trigger.classList.toggle('available',available)
   trigger.querySelector('span').textContent=state==='ready'?'Install update':available?'Update available':'Updates'
   panel.querySelector('.version').textContent='Installed  ·  v'+current
   notes.hidden=!latest||(state==='current'&&latest!==current)
   // Keep keyboard focus and scroll position intact while progress events arrive.
   if(displayedVersion!==latest){
     displayedVersion=latest
     $('#releaseHeading').textContent='What’s new in v'+latest
     list.replaceChildren(...changes.map(text=>el('li','',text)))
     list.scrollTop=0
     list.hidden=!changes.length
     notes.querySelector('small').hidden=!!changes.length
   }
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
 if(location.search==='?test')panel.previewUpdate=render
 else send('init')
})()
