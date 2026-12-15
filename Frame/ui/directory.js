'use strict'
const openDirectory=(()=>{
 const trigger=button('',()=>open())
 trigger.id='siteDirectory'
 trigger.title='Streaming sites'
 trigger.setAttribute('aria-label',trigger.title)
 trigger.setAttribute('aria-haspopup','dialog')
 trigger.append(el('i','','\uE774'),el('span','','Streaming sites'))
 $('#updatesButton').before(trigger)
 const panel=el('dialog')
 panel.id='sites'
 panel.setAttribute('aria-labelledby','siteTitle')
 panel.innerHTML='<div class="site-heading"><h2 id="siteTitle">Streaming sites</h2><button aria-label="Close streaming sites">×</button></div>'+
  '<div class="site-context"></div><div class="site-filters">'+
  '<input type="search" placeholder="Find a site or domain" aria-label="Find a site or domain" autofocus>'+
  '<select aria-label="Site category"><option value="">All categories</option></select>'+
  '<select aria-label="Site feature"><option value="">All features</option></select>'+
  '<button aria-pressed="false" title="Show favorites">★ Favorites</button></div>'+
  '<div class="site-status" role="status"></div><div class="site-grid"></div>'+
  '<small>FMHY directory · Opens third-party sites in FRAME. Features are site listings and may vary by title or region. Avoid entering sensitive information.</small>'
 document.body.append(panel)
 const search=panel.querySelector('input'),[group,tag]=panel.querySelectorAll('select')
 const favorites=panel.querySelector('.site-filters button'),grid=panel.querySelector('.site-grid')
 const status=panel.querySelector('.site-status'),context=panel.querySelector('.site-context')
 const stars=new Set(read('siteStars',[]))
 let sites,title='',saved=false
 panel.querySelector('.site-heading button').onclick=()=>panel.close()
 async function load(){
   if(sites)return
   const data=await (await fetch('sites.json')).json()
   if(sites)return
   sites=data.map((s,index)=>({...s,index,terms:[s.name,...s.tags,...s.groups,...s.urls].join(' ').toLowerCase()}))
   for(const g of new Set(sites.flatMap(s=>s.groups)))group.add(new Option(g,g))
   for(const t of [...new Set(sites.flatMap(s=>s.tags))].sort())tag.add(new Option(t,t))
 }
 function renderSites(){
   if(!sites)return
   const terms=search.value.toLowerCase().trim().split(/\s+/)
   const matches=sites.filter(s=>(!group.value||s.groups.includes(group.value))&&(!tag.value||s.tags.includes(tag.value))
      &&(!saved||stars.has(s.urls[0]))&&terms.every(word=>s.terms.includes(word)))
   grid.replaceChildren()
   grid.scrollTop=0
   status.textContent=matches.length+' of '+sites.length+' sites'
   if(!matches.length){
     status.textContent=saved&&!stars.size?'Use the star beside a site to save it here.':'No sites match these filters.'
     grid.append(button('Clear filters',reset))
     return
   }
   function more(start){
     const part=document.createDocumentFragment()
     for(const site of matches.slice(start,start+40)){
       const line=el('div','site-entry'),key=site.urls[0]
       const openAt=i=>chrome.webview.postMessage({site:{index:site.index,mirror:i,title,accent:appearance.accent,amoled:appearance.amoled}})
       const launch=button('',()=>openAt(0),'site-launch')
       launch.title='Open '+key
       launch.append(el('strong','',site.name),el('small','',new URL(key).hostname),el('small','site-tags',[site.groups[0],...site.tags].join(' · ')))
       const star=button('',()=>{
         if(stars.has(key))stars.delete(key);else stars.add(key)
         localStorage.setItem('siteStars',JSON.stringify([...stars]))
         if(saved)renderSites();else sync()
       },'site-star')
       function sync(){
         const on=stars.has(key)
         star.setAttribute('aria-pressed',on)
         star.textContent=on?'★':'☆'
         star.title=(on?'Remove from favorites · ':'Add to favorites · ')+site.name
         star.setAttribute('aria-label',star.title)
       }
       sync()
       line.append(launch,star)
       if(site.urls.length>1){
         const mirrors=el('div','mirror-links')
         site.urls.slice(1).forEach((url,i)=>{
           const b=button(new URL(url).hostname,()=>openAt(i+1))
           b.title='Open mirror · '+url
           mirrors.append(b)
         })
         line.append(mirrors)
       }
       part.append(line)
     }
     if(matches.length>start+40){
       const next=button('Show more sites',()=>{next.remove();more(start+40)},'site-next')
       part.append(next)
     }
     grid.append(part)
   }
   more(0)
 }
 function reset(){
   search.value=group.value=tag.value=''
   favorites.setAttribute('aria-pressed','false')
   saved=false
   renderSites()
 }
 favorites.onclick=()=>{saved=!saved;favorites.setAttribute('aria-pressed',saved);renderSites()}
 group.onchange=tag.onchange=search.oninput=renderSites
 async function open(m,v){
   title=String(m?.name||query.value.trim()).slice(0,200)
   context.textContent=title?[title,code(v),'Choose a site, then use “Fill search” or “Copy title”.'].filter(Boolean).join('  ·  '):'Browse sites with their own catalogs and players.'
   panel.showModal()
   status.textContent='Loading sites…'
   try{
     await load()
     reset()
     if(page==='Anime'||page==='Bollywood'){
       group.value=page==='Anime'?'Anime':'Indian languages'
       renderSites()
     }
   }catch{status.textContent='Couldn’t load the directory. Reopen to retry.'}
 }
 return open
})()
