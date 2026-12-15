'use strict'
const $=s=>document.querySelector(s), el=(tag,cls='',text='')=>Object.assign(document.createElement(tag),{className:cls,textContent:text})
function button(label,action,cls=''){const b=el('button',cls,label);b.onclick=action;return b}
const read=(k,d)=>JSON.parse(localStorage.getItem(k)||'null')??d
const db=read('library',{saved:{},seen:{},last:{},progress:{}})
const save=()=>localStorage.setItem('library',JSON.stringify(db))
const thumb=id=>'https://i.ytimg.com/vi/'+id+'/mqdefault.jpg'
const code=v=>v?'S'+String(v.season).padStart(2,'0')+' E'+String(v.episode).padStart(2,'0')+(v.part?' · Pt '+v.part:''):''
const key=(m,v)=>m.id+':'+code(v)
const time=s=>new Date(s*1000).toISOString().slice(s>=3600?11:14,19)
const entries=new Map(),pending=new Map()
chrome.webview.addEventListener('message',({data})=>{
 if(data?.failedPlayer){if(watch?.frame?.name===data.failedPlayer&&!watch.started)autoFallback(watch,true);return}
 const item=pending.get(data.route)
 if(!item)return
 try{const value=JSON.parse(data.json);if(value)item.resolve(value);else item.reject(Error('Offline'))}catch(e){item.reject(e)}
})
function request(path){
 if(pending.has(path))return pending.get(path).promise
 const item=Promise.withResolvers()
 pending.set(path,item)
 chrome.webview.postMessage('meta:'+path)
 const timeout=setTimeout(()=>item.reject(Error('Timeout')),11000)
 return item.promise.finally(()=>{clearTimeout(timeout);pending.delete(path)})
}
function store(m){
 if(typeof m?.id!=='string')return
 if(m.id==='tt22493090')m={...m,id:'tt7914040'}
 if(!/^tt\d+$/.test(m.id)&&!m.id.startsWith('ary-'))return
 const old=entries.get(m.id)||{}
 const item=Object.assign(old,Object.fromEntries(Object.entries(m).filter(([,value])=>value!=null&&value!=='')),{poster:m.poster||old.poster||'https://images.metahub.space/poster/small/'+m.id+'/img',background:m.background||old.background||'https://images.metahub.space/background/medium/'+m.id+'/img'})
 // IMDb and TVmaze now use tt7914040 for FOX's US edition. Some catalogues
 // still index it as tt22493090 and omit its TMDB link from the current ID.
 if(m.id==='tt7914040')Object.assign(item,{host:'Rob Lowe',moviedb_id:231730,mazeId:69603,country:'United States',
   poster:'https://images.metahub.space/poster/small/tt22493090/img',
   background:'https://images.metahub.space/background/medium/tt22493090/img'})
 if(old.folded)delete old.folded
 entries.set(m.id,item)
 return item
}
const sections={
 'Top rated':[['0111161','The Shawshank Redemption',9.3],['0068646','The Godfather',9.2],['0903747','Breaking Bad',9.5,1],['0468569','The Dark Knight',9],['0108052','Schindler’s List',9],['0306414','The Wire',9.3,1],['0050083','12 Angry Men',9],['0944947','Game of Thrones',9.2,1],['7366338','Chernobyl',9.3,1],['0110912','Pulp Fiction',8.9],['0816692','Interstellar',8.7],['11280740','Severance',8.7,1]],
 'Critics’ picks':[['0033467','Citizen Kane'],['0046438','Tokyo Story'],['0052357','Vertigo'],['0078748','Alien'],['6751668','Parasite'],['0245429','Spirited Away'],['0180093','Requiem for a Dream'],['0367279','Arrested Development',0,1],['0141842','The Sopranos',0,1]],
 Anime:[['2560140','Attack on Titan',0,1],['0388629','One Piece',0,1],['0877057','Death Note',0,1],['9335498','Demon Slayer',0,1],['12343534','Jujutsu Kaisen',0,1],['1355642','Fullmetal Alchemist: Brotherhood',0,1],['0245429','Spirited Away'],['5311514','Your Name'],['0988824','Naruto Shippuden',0,1]],
 Bollywood:[['1187043','3 Idiots'],['5074352','Dangal'],['2338151','PK'],['3863552','Bajrangi Bhaijaan'],['2082197','Barfi!'],['0169102','Lagaan'],['0112870','Dilwale Dulhania Le Jayenge'],['8108198','Andhadhun'],['23849204','12th Fail']]
}
for(const [k,rows] of Object.entries(sections)){
 sections[k]=rows.map(([id,name,r,s])=>store({id:'tt'+id,name,type:s?'series':'movie',imdbRating:r||''}))
}
function mix(a,b){return a.flatMap((m,i)=>[m,b[i]]).concat(b.slice(a.length)).filter(Boolean)}
async function catalogue(path){
 const lists=await Promise.all(['movie','series'].map(async type=>{
 try{return (await request('catalog/'+type+'/'+path+'.json')).metas.map(store).filter(Boolean)}catch(e){if(location.search)document.title+=' '+e.message;return []}
 }))
 return mix(...lists)
}
function summary(m){
 const {id,name,type,poster,background,releaseInfo,imdbRating}=m
 return {id,name,type,poster,background,releaseInfo,imdbRating}
}
async function inspect(m,preferred){
 const id=++infoToken
 chosen=m;info.hidden=false;drawerState();info.scrollTop=0
 document.querySelectorAll('.card').forEach(b=>b.classList.toggle('selected',b.dataset.id===m.id))
 activeEpisode=preferred||db.last[m.id]
 const hero=el('div','hero')
 const close=button('×',closeInfo,'close')
 close.title='Close details (Esc)';close.ariaLabel='Close details'
 hero.append(el('h1','',m.name));image(hero,m.background||'https://images.metahub.space/background/medium/'+m.id+'/img')
 const body=el('div','info'),actions=el('div','row')
 const dock=el('div','close-dock');dock.append(close)
 info.replaceChildren(dock,hero,body)
 if(narrow.matches)close.focus({preventScroll:true})
 const saveBtn=button(db.saved[m.id]?'✓ Saved':'+ Save',()=>{
 if(db.saved[m.id])delete db.saved[m.id];else db.saved[m.id]=summary(m)
 saveBtn.textContent=db.saved[m.id]?'✓ Saved':'+ Save';save();render()
 })
 let redraw
 const start=button('▶  Play',()=>play(m,activeEpisode),'primary')
 function update(){
 redraw?.()
 start.disabled=future(activeEpisode)
 if(start.disabled){start.textContent='Airs '+dateLabel(activeEpisode);return}
 const p=db.progress[key(m,activeEpisode)]
 start.textContent=(p?.pos&&!p.done?'▶  Resume ':'▶  Play ')+code(activeEpisode)
 }
 update()
 if(m.type==='movie')actions.append(start)
 actions.append(saveBtn,button('More sites',()=>openDirectory(m,activeEpisode),'more-sites'))
 const meta=el('small'),desc=el('p','','Loading details…'),list=el('div')
 body.append(meta,desc,actions);redraw=mountSources(body,m,()=>activeEpisode);body.append(list)
 if(!m.id.startsWith('ary-')&&!m.loaded){
 try{
 const data=(await request('meta/'+m.type+'/'+m.id+'.json')).meta
 if(id!==infoToken)return
 if(data?.id===m.id){store(data);m.loaded=true;rememberId(m);if(m.type==='movie')redraw()}
 }catch{const note=body.querySelector('.source-note:last-of-type');if(note&&!tmdb(m))note.textContent='More providers require a catalogue match.';list.append(button('Reload details',()=>inspect(m),'more'))}
 }
 if(id!==infoToken)return
 if(m.mazeId&&!m.videos?.some(v=>v.season>0&&v.episode>0)){
   try{
     const episodes=await request('episodes/'+m.mazeId)
     if(id!==infoToken)return
     m.videos=episodes.filter(e=>e.season>0&&e.number>0).map(e=>({
       id:m.id+':'+e.season+':'+e.number,season:e.season,episode:e.number,name:e.name,
       released:e.airstamp||e.airdate,thumbnail:e.image?.medium
     }))
     if(m.videos.length)m.loaded=true
   }catch{}
 }
 if(id!==infoToken)return
 meta.textContent=[m.releaseInfo,m.runtime,m.langName,m.country,m.host&&'Hosted by '+m.host,m.imdbRating?'IMDb ★ '+m.imdbRating:m.tmdb?'TMDB ★ '+m.tmdb:''].filter(Boolean).join('   ·   ')
 if(m.mazeId)list.append(button('TVmaze ↗',()=>chrome.webview.postMessage('guide:tvmaze'),'more'))
 desc.textContent=m.description||'Details currently unavailable.'
 if(m.type==='movie')return
 const videos=(m.videos||[]).filter(v=>v.season>0&&v.episode>0).sort((a,b)=>a.season-b.season||a.episode-b.episode)
 if(!videos.length){list.append(el('p','','No numbered episodes available.'));return}
 episodeGuide(m,videos,body)
 actions.prepend(start)
 const seasons=[...new Set(videos.map(v=>v.season))]
 const bar=el('div','row'),select=el('select'),episodes=el('div'),count=el('small')
 select.ariaLabel='Season';select.id='season'
 for(const s of seasons)select.add(new Option('Season '+s,s))
 select.value=seasons.includes(activeEpisode?.season)?activeEpisode.season:seasons[0]
 bar.append(select,count);list.append(bar,episodes)
 function draw(){
 const items=videos.filter(v=>v.season==select.value)
 activeEpisode=items.find(v=>code(v)===code(activeEpisode))||items.find(v=>code(v)===code(db.last[m.id]))||items[0]
 update();episodes.replaceChildren();count.textContent=items.length+' videos'
 for(const v of items){
 const p=db.progress[key(m,v)]
 const b=button('',()=>{if(activeEpisode===v)return play(m,v);activeEpisode=v;update();episodes.querySelector('.active')?.classList.remove('active');b.classList.add('active');actions.scrollIntoView({block:'nearest'})},'ep'+(v===activeEpisode?' active':''))
 const art=el('div','thumb'),text=el('div')
 b.disabled=future(v)
 b.title='Select episode to change sources, or click the thumbnail to play'
 art.onclick=e=>{e.stopPropagation();if(!b.disabled){activeEpisode=v;play(m,v)}}
 image(art,v.yt?thumb(v.yt):v.thumbnail)
 text.append(el('small','',code(v)+(p?.done?'  ✓':p?'  ·  '+time(p.pos):'')),el('strong','',v.name||'Episode '+v.episode))
 if(b.disabled){b.title='Airs '+dateLabel(v);text.firstChild.append(' · '+dateLabel(v))}
 if(+v.rating>0&&+v.rating<=10)text.firstChild.append(el('span','episode-rating','  ★ '+Number(v.rating).toFixed(1)))
 if(p)text.append(progress(p))
 b.append(art,text,qualityBadge(m,v,currentSource(m,v)));episodes.append(b)
 }
 if(db.last[m.id]?.season==select.value)requestAnimationFrame(()=>{if(id===infoToken)info.scrollTop=Math.max(0,episodes.querySelector('.active').getBoundingClientRect().top-info.getBoundingClientRect().top-info.clientHeight*.65)})
 }
 body.addEventListener('sourcechange',()=>{
  const items=videos.filter(v=>v.season==select.value)
  episodes.querySelectorAll('.quality-badge').forEach((badge,i)=>badge.replaceWith(qualityBadge(m,items[i],currentSource(m,items[i]))))
 })
 select.onchange=()=>{draw();reveal(episodes)};draw()
}
const player=$('#player'),screenBox=$('#screen'),statusBox=$('#status')
function record(pos,total,ended=false){
 if(!watch||!Number.isFinite(pos)||!Number.isFinite(total)||total<=0||pos<0||pos>total+2)return
 const {m,v}=watch
 if(!m||(!ended&&pos===0))return
 db.seen[m.id]={...summary(m),at:Date.now()};db.last[m.id]=v?{season:v.season,episode:v.episode,part:v.part,yt:v.yt}:null
 db.progress[key(m,v)]={pos,total,done:ended||pos>=total*.98};save()
}
function stop(){
 clearSubtitleTools()
 clearPlayerSources()
 if(yt?.getCurrentTime&&watch?.ready)record(yt.getCurrentTime(),yt.getDuration())
 clearInterval(watch?.timer);clearTimeout(watch?.timeout)
 watch=null;yt?.destroy?.();yt=null
 screenBox.replaceChildren();player.hidden=true;statusBox.textContent=''
 localUrls.forEach(url=>URL.revokeObjectURL(url));localUrls=[]
}
$('#back').onclick=async()=>{
 const position=info.scrollTop,previous=watch
 stop();render()
 if(chosen){
  const target=chosen
  await inspect(target,previous?.m===target?previous.v:null)
  if(chosen===target)requestAnimationFrame(()=>{if(chosen===target){info.scrollTop=position;info.querySelector('.ep.active,.primary,.close')?.focus({preventScroll:true})}})
 }
}
function nextEpisode(){
 if(!watch?.v)return
 const {m,v}=watch
 const list=m.videos?.filter(x=>x.season>0&&x.episode>0).sort((a,b)=>a.season-b.season||a.episode-b.episode)||[]
 const idx=list.findIndex(x=>code(x)===code(v))
 return idx<0||future(list[idx+1])?null:list[idx+1]
}
$('#next').onclick=()=>{const n=nextEpisode();if(n)play(watch.m,n)}
$('#youtube').onclick=()=>{if(watch?.v?.yt)chrome.webview.postMessage('yt:'+watch.v.yt)}
let ytLoad
function loadYT(){
 if(!ytLoad)ytLoad=new Promise((resolve,reject)=>{
 window.onYouTubeIframeAPIReady=resolve
 const script=el('script');script.src='https://www.youtube.com/iframe_api';script.onerror=reject;document.head.append(script)
 })
 return ytLoad
}
async function playBase(m,v,provider){
 stop()
 const p=db.progress[key(m,v)],resume=p&&!p.done?Math.floor(p.pos):0
 const w=watch={m,v,resume,provider};player.hidden=false
 $('#player b').textContent=m.name+'   '+code(v)
 $('#next').hidden=!nextEpisode();$('#youtube').hidden=!v?.yt
 setupPlayerSources(w)
 if(provider.url){$("#youtube").hidden=true;return playDirectSource(w)}
 if(v?.yt){
 statusBox.textContent='ARY Digital HD   ·   YouTube'
 screenBox.append(el('div'));screenBox.firstChild.id='yt'
 try{
 await loadYT();if(w!==watch)return
 yt=new YT.Player('yt',{videoId:v.yt,width:'100%',height:'100%',playerVars:{autoplay:1,mute:location.search?1:0,start:resume,origin:location.origin},events:{
 onReady:()=>{if(w===watch)w.ready=true},
 onError:e=>{if(w===watch&&provider.auto&&provider.remaining.length)return autoFallback(w,true);if(w===watch)statusBox.textContent='YouTube error '+e.data+' · Use Open on YouTube to watch the official upload.'},
 onStateChange:e=>{if(w===watch&&[0,2].includes(e.data))record(e.target.getCurrentTime(),e.target.getDuration(),e.data===0)}
 }})
 w.timer=setInterval(()=>{if(w===watch&&w.ready&&yt.getPlayerState()===1)record(yt.getCurrentTime(),yt.getDuration())},4000)
 }catch{ytLoad=null;statusBox.textContent='Player unavailable. Use Open on YouTube.'}
 return
 }
 if(!/^tt\d+$/.test(m.id))return stop()
 const f=el('iframe')
 f.allow='autoplay; fullscreen; picture-in-picture'
 // VidSrc rejects sandboxed embeds. Keep the frame origin pinned by CSP
 // and leave navigation, downloads, permissions and popups blocked by WebView2.
 f.title=m.name+' '+code(v)
 f.referrerPolicy='strict-origin-when-cross-origin'
 f.name='frame-player-'+crypto.randomUUID()
 f.onload=()=>{w.loaded=true}
 f.src=provider.embed
 f.onerror=()=>autoFallback(w,true)
 w.frame=f;screenBox.append(f);statusBox.textContent=provider.id==='nexus'?'Nxsha · Select a preferred server above or open Server in the player.':provider.label+' · Availability and tracks vary'
 w.timeout=setTimeout(()=>{if(w===watch&&!w.started)autoFallback(w)},18000)
}
window.addEventListener('message',event=>{
 const w=watch
 if(!w?.frame||event.source!==w.frame.contentWindow||event.origin!==w.provider.origin)return
 if(w.provider.id==='bingeapi'&&event.data?.source==='bingeapi_player'){
  const {event:type,info}=event.data
  if(type==='duration'&&+info>0)w.duration=+info
  if(type==='serverchange'&&typeof info==='string')statusBox.textContent='BingeAPI · '+info.slice(0,60)
  if(type==='error'&&/all servers|no sources|no servers/i.test(String(info)))autoFallback(w,true)
  if(type==='time'&&+info>0&&w.duration){
   if(!w.started&&w.resume){w.started=true;event.source.postMessage({source:'bingeapi_player_command',command:'seek',value:w.resume},event.origin);return}
   w.started=true;record(+info,w.duration)
  }
  if(type==='ended'&&w.duration)record(w.duration,w.duration,true)
  return
 }
 if(event.data?.type!=='PLAYER_EVENT')return
 if(w.provider.id==='vidlink'){
  const data=event.data.data
  if(!data||String(data.mtmdbId??data.tmdbId)!==String(tmdb(w.m))||(w.v&&(+data.season!==+w.v.season||+data.episode!==+w.v.episode)))return
  if(data.event==='error')return autoFallback(w,true)
  if(data.currentTime>0){w.started=true;record(data.currentTime,data.duration,data.event==='ended')}
  return
 }
 const d=event.data.data,i=d?.player_info
 if(i?.imdb!==w.m.id||(w.v&&(Number(i.season)!==w.v.season||Number(i.episode)!==w.v.episode)))return
 if(['error','failed'].includes(d.player_status))return autoFallback(w,true)
 if(w.provider.id!=='vidsrc'&&typeof d.quality?.label==='string'&&d.quality.label.length<30)recordQuality(w.m,w.v,w.provider.id,d.quality.label)
 if(!w.started&&d.player_status==='playing'){
 w.started=true
 if(w.resume&&w.provider.id==='vidsrc'){event.source.postMessage({player:true,action:'seek'+w.resume},event.origin);return}
 }
 if(w.started)record(d.player_progress,d.player_duration,['ended','completed'].includes(d.player_status))
})


const dialog=$('#add')
$('#open').onclick=()=>dialog.showModal()
$('#cancel').onclick=()=>dialog.close()
$('#sample').onclick=()=>direct(['flower.mp4'],'Test clip')
$('form').onsubmit=e=>{
 e.preventDefault()
 const f=$('#file').files[0]
 const urls=$('textarea').value.trim().split(/\s+/).filter(Boolean)
 if(urls.some(x=>!/^https:\/\//i.test(x))||(!f&&!urls.length)){
 $('textarea').setCustomValidity('Choose a file or enter direct HTTPS links.');$('textarea').reportValidity();return
 }
 direct(urls,f?.name||'Direct video',f)
}
$('textarea').oninput=$('#file').onchange=()=>$('textarea').setCustomValidity('')
function direct(urls,name,file){
 stop();dialog.close();$('form').reset()
 if(file){localUrls.push(URL.createObjectURL(file));urls.unshift(localUrls[0])}
 player.hidden=false;$('#next').hidden=$('#youtube').hidden=true;$('#player b').textContent=name
 const id=file?'file-'+name+'-'+file.size+'-'+file.lastModified:''
 let pos=id?read(id,0):0
 const w=watch={}
 function attempt(){
 if(!urls.length){statusBox.textContent='No playable sources. Check the format or address.';return}
 const video=el('video');video.controls=true;video.muted=location.search==='?test';video.autoplay=true;screenBox.replaceChildren(video)
 statusBox.textContent='Opening media…'
 const fail=()=>{if(w!==watch||!video.isConnected)return;clearTimeout(w.timeout);video.remove();attempt()}
 w.timeout=setTimeout(fail,15000)
 video.onerror=fail
 video.onloadedmetadata=()=>{if(pos&&pos<video.duration)video.currentTime=pos}
 video.onplaying=()=>{clearTimeout(w.timeout);statusBox.textContent=''}
 video.ontimeupdate=()=>{if(video.currentTime>0){pos=video.currentTime;if(id)localStorage.setItem(id,JSON.stringify(video.ended?0:pos))}}
 attachSubtitleTools(video,w);video.src=urls.shift()
 }
 attempt()
}
document.onkeydown=e=>{
 if(e.key==='Escape'&&!document.fullscreenElement&&!$('dialog[open]')){if(watch)$('#back').click();else closeInfo()}
 if(e.ctrlKey&&e.key.toLowerCase()==='k'&&!watch&&!$('dialog[open]')){e.preventDefault();query.focus();query.select()}
}
async function init(){
 pak=(await (await fetch('ary.json')).json()).map(m=>{m.background=m.poster=thumb(m.videos[0].yt);return store(m)})
 await loadIndex()
 for(const m of [...Object.values(db.saved),...Object.values(db.seen)])if(!entries.has(m.id))store(m)
 hot=read('popular',[]).map(store);latest=read('new',[]).map(store)
 render()
 const year=new Date().getFullYear()
 const [a,b]=await Promise.all([catalogue('top'),catalogue('year/genre='+year)])
 if(a.length)hot=a
 if(b.length)latest=b.filter(m=>String(m.releaseInfo).startsWith(year)).sort((a,b)=>(Date.parse(b.released)||0)-(Date.parse(a.released)||0))
 localStorage.popular=JSON.stringify(hot.map(summary));localStorage.new=JSON.stringify(latest.map(summary))
 if(!a.length&&page==='Discover')message.textContent='Live catalogue unavailable · Showing saved collections'
 render()
}
