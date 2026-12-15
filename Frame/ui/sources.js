'use strict'

// Provider choice follows the title. Direct URLs may include credentials, so
// keep them in memory only and bind them to one episode and part.
const sourceChoices = new Map()
const directLinks = new Map()
const lastWorking = new Map()
const cineServers = new Set()
let cinePreferred=''

const imdbPlayers=['Screenscape','VidSrc PK','2Embed','VidAPI','SuperEmbed']
const providerNames=['VidSrc','AutoEmbed','Nxsha','BingeAPI','VidRock','Stellar','VidLink','VidNest','Vidora','NHD','EmbedWave','VidRift','CineSrc','YapGrid','VidFast','VidZee',...imdbPlayers]
function embedSource(label,host,route){
 const origin='https://'+host
 return {id:label.toLowerCase().replaceAll(' ',''),label,origin,embed:origin+'/'+route}
}
function imdbSources(m,v,slug){
 const episode=v?'&s='+Number(v.season)+'&e='+Number(v.episode):''
 const audio=m.langName==='Hindi'?'&lan=hindi':''
 return [
  embedSource('Screenscape','web.screenscape.fun','embed?imdb='+m.id+'&type='+(v?'tv':'movie')+episode+audio),
  embedSource('VidSrc PK','embed.vidsrc.pk',v?slug:'movies/'+m.id),
  embedSource('2Embed','www.2embed.cc',(v?'embedtv/':'embed/')+m.id+episode),
  embedSource('VidAPI','vidapi.site','embed/'+slug),
  embedSource('SuperEmbed','multiembed.mov','?video_id='+m.id+episode)
 ]
}
const bingeServers={80:'Sirius',85:'Markab',81:'Aldebaran',87:'Yildun',86:'Vega',95:'Regulus',84:'Wezen',93:'Mira',82:'Fomalhaut',94:'Tarazed',88:'Nashira',91:'Ogma',92:'Botein'}
const tmdbIds=JSON.parse(localStorage.tmdbIds||'{}')
const tmdb=m=>/^\d+$/.test(m.moviedb_id)?m.moviedb_id:tmdbIds[m.id]
function rememberId(m){
 if(!m.moviedb_id||!/^\d+$/.test(m.moviedb_id)||tmdbIds[m.id]===m.moviedb_id)return
 tmdbIds[m.id]=m.moviedb_id
 try{localStorage.tmdbIds=JSON.stringify(tmdbIds)}catch{}
}
function moreSources(m,v,pos){
 const accent=appearance.accent.slice(1)
 const id=tmdb(m)
 const imdbPath=v?'tv/'+m.id+'/'+v.season+'/'+v.episode:'movie/'+m.id
 const nxPath=id?(v?'tv/'+id+'/'+v.season+'/'+v.episode:'movie/'+id):imdbPath
 const params=new URLSearchParams({lang:m.langName==='Hindi'?'hi':m.langName==='Japanese'?'ja':'en',autoplay:'true',sub:'en',disable_dl_button:'true',disable_app_ad:'true'})
 if(nxChoice(m))params.set('server',nxChoice(m))
 const nexus={id:'nexus',label:'Nxsha',origin:'https://nxsha.space',embed:'https://nxsha.space/embed/'+nxPath+'?'+params}
 if(!id)return [nexus]
 const path=v?'tv/'+id+'/'+Number(v.season)+'/'+Number(v.episode):'movie/'+id
 const stellar=v?'tv/'+id+'-'+Number(v.season)+'-'+Number(v.episode):path
 const time=pos?'&startAt='+Math.floor(pos):''
 const server=bingeServers[localStorage.bingeFirst]?'&servers='+localStorage.bingeFirst:''
 const cine=v?'tv/'+id+'?s='+Number(v.season)+'&e='+Number(v.episode)+'&':'movie/'+id+'?'
 return [nexus,...[
 ['BingeAPI','bingeapi.st','embed/'+path+'?autoplay=0&episodes=0&autonext=0&next=0&color='+accent+server],
 ['VidRock','vidrock.net',path],
 ['Stellar','stellar.rip','en/watch/embed/'+stellar+'?autoPlay=false'+time],
 ['VidLink','vidlink.pro',path+'?autoplay=false&primaryColor='+accent+time],
 ['VidNest','vidnest.fun',path+'?autoplay=false'+time],
 ['Vidora','vidora.ac',path+'?autoplay=false'+time],
 ['NHD','nhdapi.com',path+'?autoPlay=false'],
 ['EmbedWave','embedwave.cc','embed/'+path],
 ['VidRift','embed.vidrift.net','embed/'+path+'?autoplay=0&brandColor='+accent],
 ['CineSrc','cinesrc.st','embed/'+cine+'autoplay=false&autonext=false&color=%23'+accent+(cinePreferred?'&prioritize=true&lastserver='+encodeURIComponent(cinePreferred):'')+(pos?'&t='+Math.floor(pos):'')],
 ['YapGrid','yapgrid.com','embed/'+path+'?autoplay=0'],
 ['VidFast','vidfast.vc',path],
 ['VidZee','player.vidzee.wtf','embed/'+path]
 ].map(args=>embedSource(...args))]
}
function availableSources(m,v) {
 const links = directLinks.get(key(m,v)) || []
 if (m.id.startsWith('ary-')) return [{id:'youtube',label:'ARY · YouTube'}, ...links]
 if (!/^tt\d+$/.test(m.id)) return links
 const episode = v && Number.isInteger(+v.season) && Number.isInteger(+v.episode)
 const slug = episode ? 'tv/'+m.id+'/'+Number(v.season)+'/'+Number(v.episode) : 'movie/'+m.id
 const alt = episode ? 'tv/imdb/'+m.id+'-'+Number(v.season)+'-'+Number(v.episode) : 'movie/imdb/'+m.id
 const p = db.progress[key(m,v)]
 const resume = p?.pos && !p.done ? '?resumeAt='+Math.floor(p.pos) : ''
 return [
  {id:'vidsrc',label:'VidSrc',origin:'https://vidsrc.sh',embed:'https://vidsrc.sh/embed/'+slug},
  {id:'autoembed',label:'AutoEmbed',origin:'https://autoembed.me',embed:'https://autoembed.me/'+alt+resume},
  ...moreSources(m,v,p&&!p.done?p.pos:0),
  ...imdbSources(m,episode?v:null,slug),
  ...links
 ]
}

function sourceSelection(m,v) {
 return sourceChoices.get(key(m,v)) || sourceChoices.get(m.id) || 'auto'
}

function chooseSource(m,v,id) {
 if (id.startsWith('direct-')) sourceChoices.set(key(m,v),id)
 else {
  sourceChoices.delete(key(m,v))
  if (id==='auto') sourceChoices.delete(m.id)
  else sourceChoices.set(m.id,id)
 }
}

function sourceOrder(m,v) {
 const list = availableSources(m,v)
 const selected = sourceSelection(m,v)
 if (selected!=='auto') {
  const manual = list.find(s=>s.id===selected)
  if (manual) return [manual]
 }
 const preferred = lastWorking.get(key(m,v))
 const known = list.findIndex(s=>s.id===preferred)
 if (known>0) list.unshift(...list.splice(known,1))
 if (list[0]?.id==='vidsrc' && typeof qualityAvailable==='function' && qualityAvailable(m,v,'vidsrc')===false) {
  list.push(list.shift())
 }
 return list
}

function currentSource(m,v) {
 if (watch?.provider && watch.m.id===m.id && code(watch.v)===code(v)) return watch.provider.id
 if (!sourceChoices.size && !lastWorking.size) {
  if (m.id.startsWith('ary-')) return 'youtube'
  return typeof qualityAvailable==='function' && qualityAvailable(m,v,'vidsrc')===false?'autoembed':'vidsrc'
 }
 return sourceOrder(m,v)[0]?.id || 'vidsrc'
}

function sourceSelect(m,v,onPick,active) {
 const select=el('select','source-select')
 select.setAttribute('aria-label','Playback source')
 const best=active||(sourceSelection(m,v)==='auto'?sourceOrder(m,v)[0]?.label:'')
 select.add(new Option('Auto'+(best?' · '+best:''),'auto'))
 for(const src of availableSources(m,v))select.add(new Option(src.label,src.id))
 select.value=sourceSelection(m,v)
 select.onchange=()=>{chooseSource(m,v,select.value);onPick()}
 return select
}

function mountSources(parent,m,getEpisode) {
 const root=el('div','source-tools')
 parent.append(root)
 const draw=()=>{
  const v=getEpisode()
  root.hidden=m.type==='series'&&!v
  if(root.hidden)return
  const row=el('div','source-row')
  const options=availableSources(m,v)
  const label=el('label','','Source · '+options.length+' options')
  const change=()=>{
   draw()
   root.dispatchEvent(new Event('sourcechange',{bubbles:true}))
   render()
  }
  label.append(sourceSelect(m,v,change))
  row.append(label,qualityControl(m,v,currentSource(m,v)))
  const selected=sourceSelection(m,v)
  if (selected==='auto' && currentSource(m,v)==='vidsrc' && typeof checkQuality==='function'
      && typeof qualityAvailable==='function' && qualityAvailable(m,v,'vidsrc')===null) {
   checkQuality(m,v,'vidsrc').then(available=>{
    if(available===false && row.isConnected && root.contains(row))draw()
   }).catch(()=>{})
  }
  const extra=el('details','source-extra')
  extra.append(el('summary','','Manage direct links'+(v?' · '+code(v):'')))
  const hint=el('small','','Use the same edition for accurate resume. Links last until you close FRAME.')
  const list=el('div')
  const links=directLinks.get(key(m,v))||[]
  for(const item of links) {
   const line=el('div','source-link')
   line.append(el('small','',item.label),button('Remove',()=>{
    directLinks.set(key(m,v),links.filter(x=>x.id!==item.id))
    if(sourceSelection(m,v)===item.id)chooseSource(m,v,'auto')
    change()
   }))
   list.append(line)
  }
  const input=el('input')
  input.type='url';input.placeholder='https://…/episode.mp4';input.autocomplete='off'
  input.setAttribute('aria-label','Direct HTTPS video link')
  const line=el('div','source-link')
  const add=()=>{
   let parsed
   try{parsed=new URL(input.value.trim())}catch{}
   if(parsed?.protocol!=='https:'||parsed.username||parsed.password||links.some(x=>x.url===parsed.href)){
    input.setCustomValidity('Enter a new direct HTTPS video link without embedded login details.')
    input.reportValidity()
    return
   }
   const id='direct-'+crypto.randomUUID()
   const label=parsed.hostname+' · '+(parsed.pathname.split('/').pop()||'Direct video').slice(-24)
   directLinks.set(key(m,v),[...links,{id,label,url:parsed.href}])
   chooseSource(m,v,id)
   change()
  }
  input.oninput=()=>input.setCustomValidity('')
  input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();add()}}
  line.append(input,button('Add',add))
  extra.append(hint,list,line)
  const chips=el('div','source-chips')
  for(const item of [{id:'auto',label:'Auto'},...options]){
   const chip=button(item.label+(item.id==='nexus'?' ▾':item.id==='bingeapi'?' ▾':''),()=>{chooseSource(m,v,item.id);change()})
   chip.setAttribute('aria-pressed',String(selected===item.id))
   chip.title=item.origin||item.label
   chips.append(chip)
  }
  const note=el('small','source-note')
  note.textContent=selected==='auto'?'Auto tries alternatives on reported failures. Use Next source if a player stalls.':'Manual selection · Choose Auto to restore fallback.'
  if(selected==='nexus')note.textContent='Choose a preferred server below or switch inside the player.'
  if(selected==='vidrift')note.textContent='Live servers and streams appear during playback when the player reports them.'
  if(selected==='cinesrc')note.textContent='Choose a server in the player. Reported server IDs become available in the playback toolbar.'
  root.replaceChildren(row,chips,note)
  if(selected==='bingeapi'||selected==='nexus')root.append(targetServers(m,v,change))
  if(!tmdb(m)&&!m.id.startsWith('ary-'))root.append(el('small','source-note',m.loaded?'No TMDB match for additional providers.':'Checking for additional providers…'))
  root.append(extra)
 }
 draw()
 return draw
}

function bingeSelect(onChange){
 const sel=el('select','binge-server')
 sel.ariaLabel='Preferred BingeAPI server'
 sel.add(new Option('Server · Auto',''))
 for(const [id,label] of Object.entries(bingeServers))sel.add(new Option('Try '+label+' first',id))
 sel.value=localStorage.bingeFirst||''
 sel.onchange=()=>{localStorage.bingeFirst=sel.value;onChange?.()}
 return sel
}
function play(m,v) {
 const [provider,...remaining]=sourceOrder(m,v)
 if (!provider) return
 return playBase(m,v,{...provider,auto:sourceSelection(m,v)==='auto',remaining})
}

function clearPlayerSources() {
 $('#playerSources')?.remove()
 if(watch?.provider && watch.started) lastWorking.set(key(watch.m,watch.v),watch.provider.id)
 if(watch?.directVideo){
  const video=watch.directVideo
  if(video.currentTime>0)record(video.currentTime,video.duration,video.ended)
 }
}

function setupPlayerSources(w) {
 const bar=el('div','source-row')
 bar.id='playerSources'
 const select=sourceSelect(w.m,w.v,()=>play(w.m,w.v),w.provider.auto?w.provider.label:'')
 bar.append(select,qualityBadge(w.m,w.v,w.provider.id),button('Retry',()=>play(w.m,w.v),'retry'))
 if(w.provider.id==='nexus')bar.append(nexusSelect(w.m,()=>play(w.m,w.v)))
 if(w.provider.id==='bingeapi')bar.append(bingeSelect(()=>play(w.m,w.v)))
 if(w.provider.id==='vidrift'||w.provider.id==='cinesrc')mountLiveServers(w,bar)
 if(availableSources(w.m,w.v).length>1){
  bar.append(button('Next source ›',()=>{
   if(w.provider.auto&&w.provider.remaining.length)return autoFallback(w,true)
   const list=availableSources(w.m,w.v)
   const next=list[(list.findIndex(p=>p.id===w.provider.id)+1)%list.length]
   if(w.provider.auto){
    const rest=list.filter(p=>p.id!==next.id)
    return playBase(w.m,w.v,{...next,auto:true,remaining:rest})
   }
   chooseSource(w.m,w.v,next.id);play(w.m,w.v)
  },'next-source'))
 }
 $('#player b').after(bar)
 if(!tmdb(w.m)&&/^tt\d+$/.test(w.m.id)&&!location.search){
  request('meta/'+(w.v?'series':'movie')+'/'+w.m.id+'.json').then(({meta})=>{
   if(w!==watch||meta?.id!==w.m.id||!/^\d+$/.test(meta.moviedb_id))return
   w.m.moviedb_id=meta.moviedb_id;rememberId(w.m)
   const added=availableSources(w.m,w.v).filter(p=>!Array.from(select.options).some(option=>option.value===p.id))
   for(const p of added)select.add(new Option(p.label,p.id))
   if(w.provider.auto)w.provider.remaining.push(...added)
  }).catch(()=>{})
 }
 if(w.provider.auto && w.provider.id==='vidsrc' && !location.search && typeof checkQuality==='function'){
  checkQuality(w.m,w.v,'vidsrc').then(available=>{
   if(available===false && watch===w && !w.started)autoFallback(w,true)
  }).catch(()=>{})
 }
}

// These providers publish live server choices, not a fixed list. Only send
// selections to the active document at the provider's expected origin.
function mountLiveServers(w,bar){
 const select=w.liveServers=el('select','binge-server')
 select.ariaLabel=w.provider.label+' server'
 select.hidden=true
 bar.append(select)
 if(w.provider.id==='cinesrc'){
  select.add(new Option('Server · Auto',''))
  for(const id of cineServers)select.add(new Option(id,id))
  select.value=cinePreferred
  select.hidden=!cineServers.size
  select.onchange=()=>{cinePreferred=select.value;play(w.m,w.v)}
  return
 }
 const send=data=>w.frame?.contentWindow?.postMessage(data,w.provider.origin)
 select.onchange=()=>{
  const [field,value]=JSON.parse(select.value)
  send({type:'vidrift:set',[field]:value})
 }
 // setupPlayerSources runs immediately before playBase attaches the iframe.
 queueMicrotask(()=>w.frame?.addEventListener('load',()=>{
  if(w!==watch)return
  send({type:'vidrift:get-state'})
  if(w.resume)send({type:'vidrift:resume',currentTime:w.resume})
 },{once:true}))
}

function fillRiftServers(w,data){
 const choices=[]
 for(const field of ['server','source']){
  const items=data[field+'s']
  if(!Array.isArray(items))continue
  for(const item of items.slice(0,80)){
   if(typeof item?.value!=='string'||typeof item.label!=='string'||item.value.length>96)continue
   choices.push([field,item.value,item.label.slice(0,65),item.value===data[field]])
  }
 }
 const signature=JSON.stringify(choices)
 if(signature===w.choiceSignature)return
 w.choiceSignature=signature
 const select=w.liveServers
 select.replaceChildren()
 for(const [field,value,label,active] of choices)
  select.add(new Option((field==='server'?'Server · ':'Stream · ')+label,JSON.stringify([field,value]),false,active))
 select.hidden=!choices.length
}

window.addEventListener('message',event=>{
 const w=watch,d=event.data
 if(!w?.liveServers||!w.frame||event.source!==w.frame.contentWindow||event.origin!==w.provider.origin||typeof d?.type!=='string')return
 const rift=w.provider.id==='vidrift'
 if(rift&&String(d.tmdbId)!==String(tmdb(w.m)))return
 if(w.v&&d.type===(rift?'vidrift:episode':'cinesrc:nextepisode')){
  const episode=w.m.videos?.find(v=>+v.season===+d.season&&+v.episode===+d.episode)
  if(episode&&code(w.v)!==code(episode)&&!future(episode))play(w.m,episode)
  return
 }
 if(rift&&w.v&&(+d.season!==+w.v.season||+d.episode!==+w.v.episode))return
 if(rift&&d.type==='vidrift:state')return fillRiftServers(w,d)
 if(rift&&d.type==='vidrift:wont-play')return autoFallback(w,true)
 if(!rift&&d.type==='cinesrc:sourceused'){
  const id=String(d.sourceId??'')
  if(!/^[\w. -]{1,64}$/.test(id))return
  if(!cineServers.has(id)&&cineServers.size<50){
   cineServers.add(id)
   w.liveServers.add(new Option(id,id))
  }
  w.liveServers.hidden=false
  w.liveServers.value=id
  return
 }
 if(d.type===(rift?'vidrift:progress':'cinesrc:timeupdate')&&Number.isFinite(d.currentTime)&&Number.isFinite(d.duration)&&d.currentTime>0&&d.duration>0){
  w.started=true
  w.duration=d.duration
  record(d.currentTime,d.duration)
 }
 if(d.type===(rift?'vidrift:ended':'cinesrc:ended')&&w.duration)record(w.duration,w.duration,true)
})

function autoFallback(w,failed=false) {
 if(watch!==w)return
 // Embed providers require an initial user click. Silence alone cannot
 // distinguish an idle player from a blocked frame.
 if(!failed){
  if(!w.loaded&&w.provider.auto)return autoFallback(w,true)
  if(w.provider.id!=='nexus')statusBox.textContent='If playback stalls, use Next source or choose a player above.'
  return
 }
 clearTimeout(w.timeout)
 const [next,...remaining]=w.provider.remaining
 if(!w.provider.auto||!next){
  statusBox.textContent='Unable to play '+w.provider.label+'. Retry or choose another source.'
  return
 }
 w.started=false
 lastWorking.delete(key(w.m,w.v))
 const fresh=availableSources(w.m,w.v).find(p=>p.id===next.id)||next
 return playBase(w.m,w.v,{...fresh,auto:true,remaining})
}

function playDirectSource(w) {
 const video=el('video')
 w.directVideo=video
 video.controls=true
 video.autoplay=true
 screenBox.replaceChildren(video)
 statusBox.textContent='Opening '+w.provider.label+'…'
 const arm=()=>{
  clearTimeout(w.timeout)
  w.timeout=setTimeout(()=>autoFallback(w,true),18000)
 }
 video.onerror=()=>autoFallback(w,true)
 video.onwaiting=()=>{if(watch===w&&!video.paused)arm()}
 video.onloadedmetadata=()=>{
  if(watch!==w)return
  if(w.resume && w.resume<video.duration)video.currentTime=w.resume
  if(video.videoHeight)recordQuality(w.m,w.v,w.provider.id,video.videoHeight+'p')
 }
 video.onplaying=()=>{
  if(watch!==w)return
  clearTimeout(w.timeout);w.started=true
  statusBox.textContent=w.provider.label+' · '+video.videoHeight+'p'
 }
 const checkpoint=()=>{
  if(watch===w&&video.currentTime>0)record(video.currentTime,video.duration,video.ended)
 }
 video.onpause=video.onended=()=>{clearTimeout(w.timeout);checkpoint()}
 w.timer=setInterval(checkpoint,4000)
 arm()
 attachSubtitleTools(video,w);video.src=w.provider.url
}

const fallbackServers=['Mahalala - [Multi-Lang]','Multi-bill-[Multi-Lang]','CastVid','Nitro - [Multi-Lang]','AwsPly-[Multi-Lang]','StremFx','PureWave','Vixo','Multi-blue-[Multi-Lang]','Stvvid','Ophm','Xuhd-[Multi-Lang]','ZokoAnime','VidHindi']
const serverLists=new Map()
const nxType=m=>m.type==='series'?'tv':'movie'
const nxNames=m=>serverLists.get(nxType(m))||fallbackServers
const nxChoice=m=>nxNames(m).includes(localStorage['nxFirst'+nxType(m)])?localStorage['nxFirst'+nxType(m)]:''
async function refreshServers(m){
 const type=nxType(m)
 if(serverLists.has(type))return
 try{
  const r=await request('servers/'+type)
  const names=[...new Set(r.servers.map(s=>s.name).filter(s=>typeof s==='string'&&s.length<=80&&s.trim()&&!/shownitro|febbox|cookie/i.test(s)))]
  if(names.length)serverLists.set(type,names)
 }catch{}
}
function nexusSelect(m,onChange){
 const select=el('select','nexus-select')
 select.ariaLabel='Preferred Nxsha server'
 function fill(){
  select.replaceChildren(new Option('Server · Auto',''))
  for(const name of nxNames(m))select.add(new Option(name,name))
  select.value=nxChoice(m)
 }
 fill()
 refreshServers(m).then(fill)
 select.onchange=()=>{localStorage['nxFirst'+nxType(m)]=select.value;onChange?.()}
 return select
}
function targetServers(m,v,rerender){
 const box=el('div','server-prefs')
 const nx=sourceSelection(m,v)==='nexus'
 const draw=()=>{
  const servers=nx?nxNames(m).map(n=>[n,n]):Object.entries(bingeServers)
  const pref=nx?nxChoice(m):localStorage.bingeFirst||''
  const grid=el('div','server-grid')
  for(const [id,name] of [['','Automatic'],...servers]){
   const b=button(name,()=>{
    localStorage[nx?'nxFirst'+nxType(m):'bingeFirst']=id
    rerender()
   })
   b.setAttribute('aria-pressed',String(pref===id))
   grid.append(b)
  }
  box.replaceChildren(el('strong','',(nx?'Nxsha':'BingeAPI')+' · '+servers.length+' server preferences'),grid,
   el('small','','The player tries your pick first and can switch if unavailable.'))
 }
 draw()
 if(nx)refreshServers(m).then(draw)
 return box
}
