'use strict'
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
function reveal(target){
 if(reduced.matches||!target)return
 target.animate([{opacity:.55,transform:'translateY(4px)'},{opacity:1,transform:'translateY(0)'}],{duration:175,easing:'ease-out'})
}
function revealFeed(){reveal(feed.firstElementChild)}
const pickTitle=button('',()=>{
 if(!results.length)return
 let idx=Math.floor(Math.random()*results.length)
 if(results.length>1&&chosen===results[idx])idx=(idx+1)%results.length
 slice=Math.floor(idx/limit)
 render()
 inspect(results[idx])
 $('.card.selected')?.scrollIntoView({block:'nearest'})
})
pickTitle.id='pick'
pickTitle.title='Pick a random title from the filtered results'
pickTitle.ariaLabel=pickTitle.title
pickTitle.append(el('i','','\uE8B1'),el('span','','Pick for me'))
views.before(pickTitle)
const scrim=button('',closeInfo)
scrim.id='scrim';scrim.ariaLabel='Close details';scrim.tabIndex=-1;info.before(scrim)
function drawerState(){
 main.inert=narrow.matches&&!info.hidden
}
narrow.addEventListener('change',drawerState)
const shell=$('#shell'),rail=$('aside'),back=$('#back')
back.replaceChildren(el('i','','\uE72B'),'Back')
let priorFocus
new MutationObserver(()=>{
 const active=!player.hidden
 if(active===shell.inert)return
 if(active)priorFocus=document.activeElement
 rail.inert=shell.inert=active
 if(active)back.focus({preventScroll:true})
 else if(priorFocus?.isConnected)priorFocus.focus({preventScroll:true})
 else if(chosen)info.querySelector('.primary,.close')?.focus({preventScroll:true})
}).observe(player,{attributeFilter:['hidden']})
const guides=el('div','guides')
guides.append(button('Sub & dub schedule ↗',()=>chrome.webview.postMessage('guide:schedule')),button('Anime filler guide ↗',()=>chrome.webview.postMessage('guide:filler')))
guides.hidden=true
tabs.after(guides)
const airDate=v=>Date.parse(v?.firstAired||v?.released||'')
const future=v=>airDate(v)>Date.now()
const dateLabel=v=>new Date(airDate(v)).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})
function episodeGuide(m,videos,body){
 const upcoming=videos.filter(future).sort((a,b)=>airDate(a)-airDate(b))[0]
 const row=el('div','guides')
 if(upcoming)row.append(el('small','','Next airing · '+code(upcoming)+' · '+dateLabel(upcoming)))
 if(['tt2560140','tt0388629','tt0877057','tt9335498','tt12343534','tt1355642','tt0988824'].includes(m.id))row.append(button('Filler episodes ↗',()=>chrome.webview.postMessage('guide:'+m.id)))
 if(row.childElementCount)body.querySelector('.source-tools').after(row)
}

// Parse text cues locally. Use the native text track so captions follow fullscreen and seeking.
function parseCaptions(raw){
 const cues=[]
 function seconds(text){
  return text.replace(',','.').split(':').reduce((sum,part)=>sum*60+Number(part),0)
 }
 const timing=/^(?:(?:\d+):)?\d{2}:\d{2}[.,]\d{1,3}$/
 for(const block of raw.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').split(/\n[ \t]*\n+/)){
  const lines=block.trim().split('\n')
  const at=lines.findIndex(x=>x.includes('-->'))
  if(at<0)continue
  const [start,end]=lines[at].trim().split(/\s*-->\s*|\s+/)
  const text=lines.slice(at+1).join('\n').trim()
  if(!text||!timing.test(start)||!timing.test(end)||seconds(end)<=seconds(start))continue
  cues.push({start:seconds(start),end:seconds(end),text})
 }
 return cues
}
function clearSubtitleTools(){
 $('#caption-tools')?.remove()
 const panel=$('#captions')
 if(panel){panel.close();panel.remove()}
}
function attachSubtitleTools(video,w){
 clearSubtitleTools()
 const panel=el('dialog');panel.id='captions';panel.ariaLabel='Subtitles'
 const trigger=button('Subtitles',()=>panel.showModal());trigger.id='caption-tools'
 $('#player header').append(trigger)
 document.body.append(panel)
 const file=el('input');file.type='file';file.accept='.srt,.vtt';file.ariaLabel='Choose subtitles'
 const note=el('small','','Select a UTF-8 SRT or WebVTT file. It stays on this computer.')
 note.setAttribute('role','status')
 const enabled=el('input');enabled.type='checkbox';enabled.disabled=true
 const toggle=el('label');toggle.append(enabled,' Show subtitles')
 const output=el('output'),adjust=el('div','adjust')
 let track
 function sync(){
  output.textContent=(w.offset>0?'+':'')+((w.offset||0)/1000).toFixed(2)+' s'
  if(!w.cues)return
  if(!track)track=video.addTextTrack('subtitles','FRAME subtitles')
  track.mode='hidden'
  for(const c of Array.from(track.cues))track.removeCue(c)
  for(const cue of w.cues){
   const start=Math.max(0,cue.start+w.offset/1000),end=cue.end+w.offset/1000
   if(end>start)track.addCue(new VTTCue(start,end,cue.text))
  }
  enabled.disabled=false
  enabled.checked=w.captionOn
  track.mode=w.captionOn?'showing':'disabled'
  trigger.textContent=w.captionOn?'Subtitles ✓':'Subtitles'
  note.textContent=w.captionName+' · '+w.cues.length+' cues'
 }
 enabled.onchange=()=>{w.captionOn=enabled.checked;track.mode=enabled.checked?'showing':'disabled';trigger.textContent=enabled.checked?'Subtitles ✓':'Subtitles'}
 file.onchange=async()=>{
  const f=file.files[0]
  if(!f)return
  try{
   if(f.size>8*1024*1024)throw Error('Choose a file under 8 MB.')
   const cues=parseCaptions(await f.text())
   if(!cues.length)throw Error('No readable SRT or VTT captions found.')
   if(watch!==w||!video.isConnected)return
   w.cues=cues;w.captionName=f.name;w.captionOn=true;w.offset=0;sync()
  }catch(e){note.textContent=e.message}
 }
 adjust.append(button('− 0.25 s',()=>{w.offset=(w.offset||0)-250;sync()}),output,button('+ 0.25 s',()=>{w.offset=(w.offset||0)+250;sync()}),button('Reset',()=>{w.offset=0;sync()}))
 const footer=el('footer');footer.append(button('Done',()=>panel.close(),'primary'))
 panel.append(el('h2','','Subtitles'),file,note,toggle,el('label','','Timing · positive values show captions later'),adjust,footer)
 sync()
}

