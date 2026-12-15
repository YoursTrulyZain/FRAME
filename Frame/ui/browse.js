const labels=['Discover','Movies','TV Shows','Anime','Bollywood','Pakistani','Continue','Watchlist','History']
let page='Discover',chosen,activeEpisode,version=0,searchTimer,watch,yt,localUrls=[],pak=[],hot=[],latest=[],queryResults=[],infoToken=0
const feed=$('#feed'), info=$('#details'), only=$('#only'), query=$('#query'), main=$('main'),message=$('#message')
const unique=items=>[...new Map(items.filter(Boolean).map(m=>[m.id,m])).values()]
const yearOf=m=>parseInt(m.releaseInfo)||0
const score=m=>Number(m.imdbRating)||m.tmdb||0
const mins=m=>parseInt(m.runtime)||0
const genreList=m=>Array.isArray(m.genres)?m.genres:[]
const lastProgress=m=>db.progress[key(m,db.last[m.id])]
const display=new Intl.DisplayNames(['en'],{type:'language'})
const filters={}, tools=$('#tools')
let chart='Popular',layout=localStorage.layout||'list',slice=0,limit=Number(localStorage.limit)||48,results=[],library=[],expanded=false
const chartNames=['Popular','Latest','Top rated','Critics’ picks']
const heading=el('div','heading'),title=el('h2'),counter=el('small'),views=el('div','switch')
heading.append(title,counter,views)
const tabs=el('div','tabs'),bar=el('div','filters'),advanced=el('div','filters')
tools.append(heading,tabs,bar,advanced)
for(const mode of ['list','grid']){
 const b=button(mode==='list'?'☷  List':'▦  Grid',()=>{layout=localStorage.layout=mode;render();revealFeed()})
 b.dataset.mode=mode;views.append(b)
}
for(const name of chartNames)tabs.append(button(name,()=>{chart=name;filters.sort.value='';refresh()}))
let scan=0
function refresh(){scan=0;slice=0;main.scrollTop=0;render();revealFeed()}
function selectFilter(parent,key,label,items){
 const s=el('select');s.id='filter-'+key;s.ariaLabel=label;s.title=label
 s.add(new Option(label,''));for(const value of items)s.add(new Option(value,value))
 filters[key]=s;s.onchange=refresh;parent.append(s)
 return s
}
selectFilter(bar,'type','All types',['Film','Series'])
selectFilter(bar,'genre','All genres',[])
selectFilter(bar,'rating','Rating',['9+','8.5+','8+','7.5+','7+','6+','5+'])
selectFilter(bar,'quality','Quality',['4K','HD','SD','CAM','Unknown'])
selectFilter(bar,'sort','Sort by',['Rating ↓','Rating ↑','Newest','Oldest','Name A–Z','Name Z–A','Shortest','Longest','Most TMDB votes'])
const more=button('More filters',()=>{expanded=!expanded;advanced.hidden=!expanded;more.classList.toggle('on',expanded);more.setAttribute('aria-expanded',expanded)})
more.setAttribute('aria-expanded','false');advanced.id='advanced';more.setAttribute('aria-controls','advanced')
bar.append(more,button('Reset',reset,'reset'))
advanced.hidden=true
function numberField(key,label,max){
 const n=el('input');n.type='number';n.min=0;n.max=max;n.placeholder=label;n.ariaLabel=label;n.title=label;n.onchange=refresh
 filters[key]=n;advanced.append(n)
}
numberField('from','From year',2100);numberField('to','To year',2100)
numberField('duration','Max min',9999)
selectFilter(advanced,'state','Watch status',['Unwatched','In progress','Finished','Saved'])
selectFilter(advanced,'language','Language',[])
selectFilter(advanced,'route','Source',[...providerNames,'YouTube','Direct'])
const scale=el('input');scale.type='range';scale.min=105;scale.max=240;scale.value=localStorage.size||165;scale.title='Poster width';scale.ariaLabel=scale.title
scale.oninput=()=>{localStorage.size=scale.value;main.style.setProperty('--poster',scale.value+'px')};scale.oninput()
advanced.append(el('small','','Poster size'),scale)
const presets=read('filterSets',[]),presetMenu=el('select'),presetName=el('input')
presetName.placeholder='Preset name';presetName.maxLength=45;presetName.ariaLabel='Preset name'
presetMenu.ariaLabel='Saved filters'
function fillPresets(){
 presetMenu.replaceChildren(new Option('Saved filters',''))
 presets.forEach((item,i)=>presetMenu.add(new Option(item.name,i)))
 localStorage.filterSets=JSON.stringify(presets)
}
fillPresets()
presetMenu.onchange=()=>{
 const p=presets[presetMenu.value]
 if(!p){presetName.value='';return}
 navigate(p.page)
 chart=p.chart;only.checked=p.only;localStorage.only=only.checked
 for(const k in filters)filters[k].value=p.filters[k]||''
 presetName.value=p.name;refresh()
}
const savePreset=button('Save filters',()=>{
 const name=presetName.value.trim()
 if(!name){presetName.focus();presetName.setCustomValidity('Give this filter set a name');presetName.reportValidity();return}
 const item={name,page,chart,only:only.checked,filters:Object.fromEntries(Object.entries(filters).map(([k,v])=>[k,v.value]))}
 const i=presets.findIndex(x=>x.name===name)
 if(i<0)presets.push(item);else presets[i]=item
 fillPresets();presetMenu.value=presets.indexOf(item)
})
presetName.oninput=()=>presetName.setCustomValidity('')
advanced.append(presetMenu,presetName,savePreset,button('Remove',()=>{
 if(presetMenu.value==='')return
 presets.splice(+presetMenu.value,1);fillPresets();presetName.value=''
}))

only.checked=read('only',false)
only.onchange=()=>{localStorage.only=only.checked;refresh()}
const narrow=matchMedia('(max-width:1060px)')
function setRail(collapsed){
 document.body.classList.toggle('collapsed',collapsed)
 const label=collapsed?'Expand navigation':'Collapse navigation'
 $('#brand').title=label
 $('#brand').ariaLabel=label
 $('#brand').setAttribute('aria-expanded',String(!collapsed))
}
setRail(narrow.matches)
narrow.onchange=()=>setRail(narrow.matches)
$('#brand').onclick=()=>setRail(!document.body.classList.contains('collapsed'))
labels.forEach((name,i)=>{
 const b=button('',()=>navigate(name));b.title=name;b.ariaLabel=name
 b.append(el('i','',''[i]),el('span','',name));$('nav').append(b)
})
function reset(){
 presetName.value='';presetName.setCustomValidity('');presetMenu.value=''
 for(const input of Object.values(filters))input.value=''
 only.checked=false;localStorage.only='false';refresh()
}
function navigate(name){
 archiveWorker?.terminate();archiveWorker=null
 clearTimeout(searchTimer);version++;page=name;query.value='';queryResults=[];message.textContent='';closeInfo()
 chart='Popular';filters.type.value='';filters.language.value='';filters.sort.value=''
 if(['Continue','Watchlist','History'].includes(name)){for(const input of Object.values(filters))input.value='';presetMenu.value='';presetName.value=''}
 refresh()
}
function closeInfo(){
 const selected=$('.card.selected');main.inert=false
 if(info.contains(document.activeElement))selected?.focus({preventScroll:true})
 chosen=null;info.hidden=true;infoToken++;selected?.classList.remove('selected')
}
function image(box,url){
 if(typeof url!=='string'||!url.startsWith('https://'))return
 const img=el('img');img.alt='';img.loading='lazy';img.onerror=()=>img.remove();img.src=url;box.append(img)
}
const progress=(p)=>Object.assign(el('progress'),{max:p.total||1,value:p.pos||0})
function card(m){
 const v=db.last[m.id],p=lastProgress(m)
 const b=button('',()=>inspect(m),'card')
 b.dataset.id=m.id;b.title=m.name
 const art=el('div','art',m.name),desc=el('div','description')
 image(art,m.poster||'https://images.metahub.space/poster/small/'+m.id+'/img')
 desc.append(el('strong','',m.name),el('small','',[m.type==='movie'?'Film':'Series',m.langName||m.country,m.host||m.stars||genreList(m).slice(0,2).join(', ')].filter(Boolean).join('  ·  ')))
 if(p){desc.append(el('small','current',code(v)+(p.done?'   ✓ Finished':'   '+time(p.pos)+' / '+time(p.total))),progress(p))}
 const rate=el('span','rating',score(m)?'★ '+score(m).toFixed(1):'—')
 rate.title=m.imdbRating?'IMDb':m.tmdb?'TMDB':'Unrated'
 const badge=qualityBadge(m,v,currentSource(m,v))
 const year=el('span','year',String(yearOf(m)||'—'))
 const duration=el('span','duration',mins(m)?mins(m)+' min':'—')
 b.append(art,desc,year,rate,duration,badge)
 if(chosen===m)b.classList.add('selected')
 return b
}
// record() replaces the seen entry on playback, clearing a Continue dismissal.
const removalNotice=el('div','removalNotice')
removalNotice.hidden=true
removalNotice.setAttribute('role','status')
$('#split').append(removalNotice)
let removalTimer
function dismissRemoval(){
 clearTimeout(removalTimer)
 removalNotice.hidden=true
 removalNotice.replaceChildren()
}
function removeFromLibrary(m,control){
 const id=m.id,seen=db.seen[id],last=db.last[id]
 if(!seen)return
 const history=page==='History'
 const progress=history?Object.entries(db.progress).filter(([k])=>k.startsWith(id+':')):[]
 const dismissed=history?undefined:{...seen,hiddenFromContinue:true}
 const index=Array.from(feed.querySelectorAll('.libraryRemove')).indexOf(control)
 function remove(){
  if(history){
   delete db.seen[id];delete db.last[id]
   for(const [k] of progress)delete db.progress[k]
  }else db.seen[id]=dismissed
 }
 function restore(){
  db.seen[id]=seen
  if(history){
   db.last[id]=last
   for(const [k,value] of progress)db.progress[k]=value
  }
 }
 function persist(change,rollback){
  change()
  try{save();return true}catch{
   rollback()
   dismissRemoval()
   removalNotice.textContent='Could not save changes. Check local storage.'
   removalNotice.hidden=false
   removalTimer=setTimeout(dismissRemoval,6000)
   return false
  }
 }
 if(!persist(remove,restore))return
 if(chosen?.id===id)closeInfo()
 dismissRemoval()
 render()
 const remaining=feed.querySelectorAll('.libraryRemove')
 ;(remaining[index]||remaining[index-1]||feed.querySelector('button'))?.focus({preventScroll:true})
 const label=el('span','',m.name+(history?' removed from history and progress cleared.':' removed from Continue.'))
 label.title=label.textContent
 const undo=button('Undo',()=>{
  dismissRemoval()
  // Never overwrite newer progress if playback resumed during the undo window.
  if(db.seen[id]!==dismissed||!persist(restore,remove))return
  render()
  feed.querySelector('.card[data-id="'+CSS.escape(id)+'"]')?.focus({preventScroll:true})
 })
 removalNotice.replaceChildren(label,undo)
 removalNotice.hidden=false
 removalTimer=setTimeout(dismissRemoval,10000)
}
function libraryItem(m){
 const row=el('div','libraryItem')
 const remove=button('',()=>removeFromLibrary(m,remove),'libraryRemove')
 remove.title=page==='Continue'?'Remove from Continue and keep progress':'Remove from History and clear progress'
 remove.setAttribute('aria-label',remove.title+' · '+m.name)
 row.append(card(m),remove)
 return row
}
let catalogueCache
function population(){
 const history=Object.values(db.seen).sort((a,b)=>b.at-a.at).map(x=>entries.get(x.id)).filter(Boolean)
 if(page==='History')return history
 if(page==='Continue')return history.filter(m=>!db.seen[m.id].hiddenFromContinue&&!lastProgress(m)?.done)
 if(page==='Watchlist')return Object.keys(db.saved).reverse().map(id=>entries.get(id)).filter(Boolean)
 if(page==='Pakistani')return pak
 if(page==='Anime'||page==='Bollywood')return sections[page]
 const type=page==='Movies'?'movie':page==='TV Shows'?'series':''
 if(chart==='Critics’ picks'&&!query.value.trim())return sections[chart].filter(m=>!type||m.type===type)
 if(!catalogueCache||catalogueCache.hot!==hot||catalogueCache.latest!==latest||catalogueCache.library!==library){
  const all=unique([...hot,...latest,...sections['Top rated'],...library,...pak])
  catalogueCache={hot,latest,library,all,movie:all.filter(m=>m.type==='movie'),series:all.filter(m=>m.type==='series')}
 }
 return catalogueCache[type||'all']
}
const foldTitle=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’']/g,'').replace(/[\s\p{P}]+/gu,' ').trim()
function titleMatch(m,q){
 const name=m.folded??=foldTitle(m.name)
 return name.includes(q)||m.id===q||m.original&&foldTitle(m.original).includes(q)||
  (m.host||m.stars)&&foldTitle(m.name+' '+(m.host||m.stars)).includes(q)||
  m.id==='ary-Tamasha'&&'tamasha house tamasha ghar'.includes(q)
}
function relevance(m,q){
 const name=m.folded??=foldTitle(m.name)
 return m.id===q?-1:name===q?(m.host?0:1):name.startsWith(q)?2:name.includes(q)?3:4
}
function render(){
 guides.hidden=page!=='Anime'
 const scoped=['Anime','Bollywood','Pakistani','Watchlist','Continue','History'].includes(page)
 const q=foldTitle(query.value)
 title.textContent=page==='Bollywood'?'Bollywood · Hindi':page==='Pakistani'?'Pakistani shows':page==='Continue'?'Continue watching':page
 query.placeholder=scoped?'Search within '+page:'Search titles, original names or IMDb IDs'
 query.title=scoped?query.placeholder:'Search the local index and live catalogues. Enter two or more characters in Discover or Movies to include the extended film archive.'
 tabs.hidden=!!q||!['Discover','Movies','TV Shows','Anime','Bollywood'].includes(page)
 tabs.lastChild.hidden=scoped
 ;[...tabs.children].forEach(b=>{b.classList.toggle('on',b.textContent===chart);b.setAttribute('aria-pressed',b.textContent===chart)})
 ;[...views.children].forEach(b=>{b.classList.toggle('on',b.dataset.mode===layout);b.setAttribute('aria-pressed',b.dataset.mode===layout)})
 ;[...$('nav').children].forEach((b,i)=>{b.classList.toggle('active',page===labels[i]);b.setAttribute('aria-current',page===labels[i]?'page':'false')})
 const f=Object.fromEntries(Object.entries(filters).map(([k,v])=>[k,v.value]))
 let pool=population()
 if(q){
 const matches=pool.filter(m=>titleMatch(m,q))
 pool=unique([...matches,...queryResults.filter(m=>page==='Discover'||page==='Anime'||page==='Bollywood'||m.type===(page==='Movies'?'movie':'series'))])
 if(!f.sort)pool.sort((a,b)=>relevance(a,q)-relevance(b,q))
 }
 // All TV and film providers are determined by the available identifier types.
 // Cache eligibility by format instead of building every embed URL per card.
 const eligible=new Map()
 pool=pool.filter(m=>{
 if(f.type&&f.type!==(m.type==='movie'?'Film':'Series'))return false
 if(f.genre&&!genreList(m).includes(f.genre))return false
 if(f.rating&&score(m)<parseFloat(f.rating))return false
 if((f.from||f.to)&&(!yearOf(m)||yearOf(m)<+f.from||f.to&&yearOf(m)>+f.to))return false
 if(f.duration&&(!mins(m)||mins(m)>+f.duration))return false
 if(f.language&&m.langName!==f.language)return false
 if(f.state==='Saved'&&!db.saved[m.id]||f.state==='Unwatched'&&db.seen[m.id]||f.state==='In progress'&&(!lastProgress(m)||lastProgress(m).done)||f.state==='Finished'&&!lastProgress(m)?.done)return false
 const v=db.last[m.id]
 if(!tabs.hidden&&chart==='Top rated'&&(!score(m)||(!m.imdbRating&&m.votes<100)))return false
 if(f.route){
  const ary=m.id.startsWith('ary-')
 if(f.route==='Direct'){if(!directLinks.has(key(m,v)))return false}
 else if(f.route==='YouTube'){if(!ary)return false}
 else {
  if(ary)return false
  const format=m.type+!!tmdb(m)
  if(!eligible.has(format))eligible.set(format,availableSources(m,v).some(s=>s.label===f.route))
  if(!eligible.get(format))return false
 }
 }
 return true
 })
 const sort=f.sort||(tabs.hidden?'':chart==='Top rated'?'Rating ↓':chart==='Latest'?'Newest':'')
 const compare={'Rating ↓':(a,b)=>score(b)-score(a),'Rating ↑':(a,b)=>(score(a)||11)-(score(b)||11),'Newest':(a,b)=>yearOf(b)-yearOf(a),'Oldest':(a,b)=>(yearOf(a)||9999)-(yearOf(b)||9999),'Name A–Z':(a,b)=>a.name.localeCompare(b.name),'Name Z–A':(a,b)=>b.name.localeCompare(a.name),'Shortest':(a,b)=>(mins(a)||1e6)-(mins(b)||1e6),'Longest':(a,b)=>mins(b)-mins(a),'Most TMDB votes':(a,b)=>(b.votes||0)-(a.votes||0)}
 if(compare[sort])pool.sort(compare[sort])
 $('#scan')?.remove()
 if(only.checked||f.quality){
 const scanRow=el('div','scan');scanRow.id='scan'
 const batch=pool.slice(scan,scan+48)
 for(const m of batch){const v=db.last[m.id];checkQuality(m,v,currentSource(m,v))}
 scanRow.append(el('small','','Known quality only · '+Math.min(scan+48,pool.length)+' of '+pool.length+' requested'))
 if(scan+48<pool.length)scanRow.append(button('Check next 48',()=>{scan+=48;render()}))
 tools.append(scanRow)
 pool=pool.filter(m=>{
 const v=db.last[m.id],source=currentSource(m,v),quality=qualityOf(m,v,source)
 if(only.checked&&source!=='youtube'&&(qualityAvailable(m,v,source)===false||(!qualityAvailable(m,v,source)&&!db.seen[m.id])))return false
 return !f.quality||quality===f.quality
 })
 }
 results=pool
 const total=pool.length
 pickTitle.disabled=!total
 counter.textContent=total.toLocaleString()+(total===1?' title':' titles')+(!tabs.hidden&&chart==='Top rated'?' · IMDb or 100+ TMDB votes':'')
 const applied=Object.values(filters).filter(input=>advanced.contains(input)&&input.value).length
 more.textContent='More filters'+(applied?' ('+applied+')':'')
 slice=Math.max(0,Math.min(slice,Math.ceil(total/limit)-1))
 feed.replaceChildren()
 if(!total){
 feed.append(el('h2','','No matches'),el('p','',Object.values(f).some(Boolean)||q||only.checked?'Try another search or clear your filters.':page==='Watchlist'?'Save titles from the details panel.':page==='Continue'||page==='History'?'Play something to start your history.':'Try another search or clear your filters.'),button('Clear search and filters',()=>{query.value='';reset()},'more'))
 if(q)feed.append(button('Browse streaming sites',()=>openDirectory(),'more'))
 return
 }
 const box=el('div',layout==='list'?'results':'grid')
 if(layout==='list'){
 const head=el('div','columns')
 for(const [text,asc,desc,cls] of [['Title','Name A–Z','Name Z–A','name'],['Year','Newest','Oldest','year'],['Rating','Rating ↓','Rating ↑','rating'],['Runtime','Shortest','Longest','duration']]){
 const b=button(text+(sort===asc?' ▾':sort===desc?' ▴':''),()=>{filters.sort.value=sort===asc?desc:asc;refresh()},cls)
 head.append(b)
 }
 head.append(el('span','','Quality'));box.append(head)
 }
 const removable=page==='Continue'||page==='History'
 box.classList.toggle('removable',removable)
 for(const m of pool.slice(slice*limit,(slice+1)*limit))box.append(removable?libraryItem(m):card(m))
 const pager=el('div','pager')
 const prev=button('‹  Previous',()=>{slice--;main.scrollTop=0;render();revealFeed()}),next=button('Next  ›',()=>{slice++;main.scrollTop=0;render();revealFeed()})
 prev.disabled=slice===0;next.disabled=(slice+1)*limit>=total
 const jump=el('input');jump.type='number';jump.min=1;jump.max=Math.ceil(total/limit);jump.value=slice+1;jump.ariaLabel='Page';jump.onchange=()=>{slice=+jump.value-1;main.scrollTop=0;render()}
 const size=el('select');size.ariaLabel='Page size'
 for(const n of [24,48,96,192])size.add(new Option(n+' per page',n,false,n===limit))
 size.onchange=()=>{limit=+size.value;localStorage.limit=limit;refresh()}
 pager.append(prev,jump,el('small','','of '+jump.max),next,size)
 feed.append(box,pager)
}
window.addEventListener('qualitychange',()=>{
 if(!filters.quality.value&&!only.checked)return
 const active=document.activeElement.closest('.card')?.dataset.id,top=main.scrollTop
 render();main.scrollTop=top
 if(active)feed.querySelector('[data-id="'+CSS.escape(active)+'"]')?.focus({preventScroll:true})
})


const languageNames=new Map()
function indexed(m){
 if(entries.has(m.id)||m.id==='tt7914040'||m.id==='tt22493090')return store(m)
 entries.set(m.id,m)
 return m
}
function convert([id,name,lang,releaseInfo,genres,duration,tmdb,votes,original,moviedb_id]){
 if(!languageNames.has(lang))languageNames.set(lang,display.of(lang))
 return indexed({id,name,original,type:'movie',langName:languageNames.get(lang),releaseInfo,
  genres:genres.split(', ').filter(Boolean),runtime:duration?duration+' min':'',tmdb,votes,moviedb_id})
}
async function loadIndex(){
 const [films,series,world,tv,shows]=await Promise.all(['films','series','library','shows','tvmaze'].map(async name=>(await fetch(name+'.json')).json()))
 const special=films.map(convert)
 const extra=shows.map(([id,name,langName,releaseInfo,genres,minutes,mazeId,country])=>indexed({
  id,name,langName,releaseInfo,genres,runtime:minutes?minutes+' min':'',mazeId,country,type:'series'
 }))
 const animated=unique([...series.map(m=>store({...m,type:'series',langName:'Japanese'})),
  ...extra.filter(m=>m.langName==='Japanese'&&m.genres.some(g=>g==='Anime'||g==='Animation'))]).sort((a,b)=>score(b)-score(a))
 sections.Anime=unique([...sections.Anime,...mix(animated,special.filter(m=>m.langName==='Japanese'))])
 sections.Bollywood=unique([...special,...extra].filter(m=>m.langName==='Hindi'))
 for(const m of pak){m.langName='Urdu';m.genres=[m.name==='Tamasha'?'Reality':'Drama']}
 library=unique([...world.map(convert),...tv.map(m=>store({...m,type:'series'})),...sections.Anime,...sections.Bollywood,...sections['Critics’ picks'],...extra])
 const all=[...entries.values()]
 for(const genre of [...new Set(all.flatMap(genreList))].sort())filters.genre.add(new Option(genre,genre))
 for(const lang of [...new Set(all.map(m=>m.langName).filter(Boolean))].sort())filters.language.add(new Option(lang,lang))
}
function mazeResult({show:s}){
 const id=s?.externals?.imdb
 if(!/^tt\d+$/.test(id))return
 return store({id,name:s.name,mazeId:s.id,type:'series',langName:s.language,
  country:(s.network||s.webChannel)?.country?.name,poster:s.image?.medium,
  releaseInfo:s.premiered?.slice(0,4),genres:s.genres?.length?s.genres:[s.type],
  runtime:s.averageRuntime?s.averageRuntime+' min':''})
}
function suggestion(m){
 if(!/^tt\d+$/.test(m.id)||!m.l)return
 const type=['tvSeries','tvMiniSeries'].includes(m.qid)?'series':['movie','tvMovie','video','short'].includes(m.qid)?'movie':null
 if(!type)return
 return store({id:m.id,type,name:m.l,stars:m.s,releaseInfo:m.y&&String(m.y)})
}
let archiveWorker
function searchArchive(q){
 return new Promise((resolve,reject)=>{
  const worker=archiveWorker=new Worker('archive-worker.js')
  const done=()=>{worker.terminate();if(archiveWorker===worker)archiveWorker=null}
  worker.onerror=()=>{done();reject(Error('Archive unavailable'))}
  worker.onmessage=({data})=>{done();if(data.error)reject(Error('Archive unavailable'));else resolve(data)}
  worker.postMessage(q)
 })
}
query.oninput=()=>{
 const q=query.value.trim(),id=++version
 archiveWorker?.terminate();archiveWorker=null
 clearTimeout(searchTimer);closeInfo();queryResults=[];message.textContent='';refresh()
 if(!q||!['Discover','Movies','TV Shows','Anime','Bollywood'].includes(page))return
 message.textContent='Searching…'
 searchTimer=setTimeout(async()=>{
 const term=encodeURIComponent(q)
 if(page==='Anime'||page==='Bollywood'){
  try{
   const result=await request('maze/'+term)
   if(version!==id)return
   queryResults=result.filter(({show:s})=>page==='Bollywood'?s.language==='Hindi':
     s.language==='Japanese'&&['Anime','Animation'].includes(s.type)).map(mazeResult).filter(Boolean)
   render()
  }catch{}finally{if(version===id)message.textContent=''}
  return
 }
 const jobs=[catalogue('top/search='+term),
   request('suggest/'+term).then(x=>x.d.map(suggestion))]
 if(page!=='Movies')jobs.push(request('maze/'+term).then(x=>x.map(mazeResult)))
 if(/^tt\d{5,12}$/i.test(q))for(const type of ['movie','series'])
   jobs.push(request('meta/'+type+'/'+q.toLowerCase()+'.json').then(x=>[store(x.meta)]))
 let notice=''
 if(page!=='TV Shows'&&q.length>=2)jobs.push(searchArchive(q).then(({rows,truncated})=>{
   if(truncated)notice='Many archive matches · Refine your search'
   return rows.map(convert)
 }).catch(()=>{notice='Extended movie search unavailable';return []}))
 await Promise.allSettled(jobs.map(async job=>{
   const items=await job
   if(version!==id)return
   queryResults=unique([...queryResults,...items])
   render()
 }))
 if(version===id)message.textContent=notice
 },380)
}

