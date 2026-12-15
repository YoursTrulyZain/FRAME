'use strict'
;(()=>{
 const send=s=>chrome.webview.postMessage(s)
 // Stream the packaged film index on an Android worker thread.
 let nextScan=0
 searchArchive=q=>new Promise((resolve,reject)=>{
   const id=++nextScan
   const complete=({data})=>{
     if(data.archive!==id)return
     cleanup()
     if(data.error)reject(Error('Archive unavailable'))
     else resolve(data)
   }
   const cleanup=()=>{
     chrome.webview.removeEventListener('message',complete)
     if(nextScan===id)archiveWorker=null
   }
   archiveWorker={terminate(){
     cleanup()
     send('cancelArchive')
     resolve({rows:[],truncated:false})
   }}
   chrome.webview.addEventListener('message',complete)
   send('archive:'+JSON.stringify({id,q}))
 })
 const paths={
  Discover:'M3 10 12 3l9 7v11h-6v-7H9v7H3Z',
  Search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
  Library:'M4 4v16M9 4v16M14 5l6 14',
  More:'M4 12h.3M12 12h.3M20 12h.3',
  Filter:'M3 7h5m4 0h9M3 17h10m4 0h4M8 5h4v4H8Zm5 10h4v4h-4Z',
  Pick:'M3 6h3q3 0 6 6t6 6h3m-3-3 3 3-3 3M3 18h3l3-3m6-7 3-2h3l-3-3m3 3-3 3'
 }
 function icon(name){
   const s=document.createElementNS('http://www.w3.org/2000/svg','svg')
   s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true')
   s.setAttribute('class','phoneIcon')
   s.innerHTML='<path d="'+paths[name]+'"/>'
   return s
 }
 const topbar=$('#shell>header')
 const logo=$('#brand')
 topbar.prepend(logo)
 logo.onclick=()=>go('Discover')
 logo.title=logo.ariaLabel='Discover'
 logo.removeAttribute('aria-controls');logo.removeAttribute('aria-expanded')
 $('#find i').replaceWith(icon('Search'))
 $('#pick i').replaceWith(icon('Pick'))
 $('#back').textContent='‹ Back'
 const panel=el('dialog','sheet')
 panel.setAttribute('aria-label','Menu')
 const sections=el('div','sheetItems')
 const caption=el('h2')
 const done=button('Done',()=>panel.close())
 const row=el('div','sheetHeading')
 row.append(caption,done)
 panel.append(row,sections)
 const dock=el('div','dock')
 dock.setAttribute('role','navigation')
 dock.setAttribute('aria-label','Phone navigation')
 const categories=el('div','categories')
 tools.prepend(categories)
 const go=name=>{panel.close();navigate(name)}
 const libraryPages=labels.slice(6)
 function sheet(name){
   caption.textContent=name
   sections.replaceChildren()
   if(name==='Library')for(const p of libraryPages)sections.append(button(p,()=>go(p)))
   else for(const id of ['open','siteDirectory','appearance','shieldButton','updatesButton']){
     const original=$('#'+id)
     const b=button(original.querySelector('span').textContent,()=>{panel.close();original.click()})
     if(original.classList.contains('available'))b.className='available'
     sections.append(b)
   }
   panel.showModal()
 }
 for(const name of labels.slice(0,6)){
   const b=button(name==='Discover'?'All':name,()=>go(name))
   b.dataset.page=name
   categories.append(b)
 }
 for(const name of ['Discover','Search','Library','More']){
   const b=button('',()=>{
     if(name==='Discover')go(name)
     else if(name==='Search'){
       if(!info.hidden)closeInfo()
       query.focus();query.select()
     }else sheet(name)
   })
   b.append(icon(name),el('span','',name));dock.append(b)
 }
 document.body.append(panel,dock)
 const reflect=()=>{
   for(const b of categories.children)b.classList.toggle('active',page===b.dataset.page)
   dock.children[0].classList.toggle('active',!libraryPages.includes(page))
   dock.children[2].classList.toggle('active',libraryPages.includes(page))
   dock.lastChild.classList.toggle('available',$('#updatesButton').classList.contains('available'))
 }
 new MutationObserver(reflect).observe(rail,{attributes:true,subtree:true,attributeFilter:['class']})
 reflect()
 const filterToggle=button('Filters',()=>{
   const show=bar.hidden
   bar.hidden=!show
   advanced.hidden=!show||!expanded
   filterToggle.setAttribute('aria-expanded',show)
 },'phoneFilters')
 filterToggle.prepend(icon('Filter'))
 filterToggle.setAttribute('aria-expanded','false')
 bar.hidden=true
 heading.insertAdjacentElement('afterend',filterToggle)
 const playable=$('#filter')
 bar.prepend(playable)
 const controls=el('div','phoneControls')
 filterToggle.before(controls)
 controls.append(filterToggle,pickTitle,views)
 new MutationObserver(()=>{
   if(message.textContent==='Loading library…')message.textContent=''
   query.placeholder=page==='Discover'?'Search titles or IMDb ID':'Search '+page
   const n=Object.values(filters).filter(f=>f.value).length+Number(only.checked)
   filterToggle.lastChild.textContent=n?'Filters · '+n:'Filters'
 }).observe(counter,{childList:true})
 $('#shieldDialog small').textContent='Blocks known ad and tracking hosts. Pop-ups stay blocked. Embedded players may still show ads.'
 const pi=button('PiP',()=>send('pip'))
 pi.title='Picture in picture'
 $('#player header').append(pi)
 const native=button('Native player',()=>{
   const url=$('#add textarea').value.trim().split(/\s+/)[0]
   if(!/^https:\/\//i.test(url))return $('#add textarea').focus()
   send('native:'+url)
 })
 native.type='button'
 $('#add textarea').after(native)
 $('#add textarea').placeholder='Direct HTTPS links · one per line'
 $('#add small').textContent='Use Play for subtitles, files and backups. Native player opens the first HTTPS link with Android codec support.'
 new MutationObserver(()=>send('playing:'+!player.hidden)).observe(player,{attributes:true,attributeFilter:['hidden']})
 chrome.webview.addEventListener('message',({data})=>{
   if(data.update?.state==='ready')$('#updateDialog .primary').textContent='Install'
 })
 window.phoneBack=()=>{
   const modal=$('dialog[open]')
   if(modal)modal.close()
   else if($('#volumePanel').matches(':popover-open'))$('#volumePanel').hidePopover()
   else if(watch)back.click()
   else if(!info.hidden)closeInfo()
   else if(query.value){query.value='';query.oninput()}
   else if(page!=='Discover')go('Discover')
   else return false
   return true
 }
 let start,light=.55
 screenBox.addEventListener('touchstart',e=>{
   const video=$('#screen video')
   if(!video||e.touches.length!==1)return
   const t=e.touches[0],box=video.getBoundingClientRect()
   if(t.clientY>box.bottom-60)return
   start={video,x:t.clientX,y:t.clientY,light,time:video.currentTime}
 },{passive:true})
 screenBox.addEventListener('touchend',e=>{
   if(!start)return
   const t=e.changedTouches[0],dx=t.clientX-start.x,dy=start.y-t.clientY
   const v=start.video
   if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)&&Number.isFinite(v.duration))
     v.currentTime=Math.max(0,Math.min(v.duration,start.time+dx*60/innerWidth))
   else if(Math.abs(dy)>35){
     if(start.x<innerWidth/2){
       light=Math.min(1,Math.max(.04,start.light+dy/innerHeight))
       send('brightness:'+light)
     }else{
       const gain=$('#gain')
       gain.value=+gain.value+Math.round(dy*18/innerHeight)
       gain.oninput()
     }
   }
   start=null
 })
 screenBox.addEventListener('touchcancel',()=>start=null)
 message.textContent='Loading library…'
 init().catch(()=>message.textContent='Could not load the library. Restart FRAME to try again.')
})()
