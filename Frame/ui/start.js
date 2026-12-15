if(location.search==='?test'){
 const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
 const log=[]
 const check=(ok,label)=>{if(!ok)throw Error(label);log.push(label)}
 ;(async()=>{
 try{
 $('#updatesButton').click()
 check($('#updateDialog').open,'Updates dialog')
 const preview=$('#updateDialog').previewUpdate
 const update={current:'1.1.2',latest:'1.1.3',state:'available',changes:['Read changes before downloading.','<img src=x>']}
 preview(update)
 const list=$('#updateDialog ul')
 check(list.offsetHeight&&list.children.length===2&&!list.querySelector('img')&&list.textContent.includes('<img src=x>'),'Release notes displayed as text')
 const item=list.firstChild
 preview({...update,state:'downloading',busy:true,percent:40})
 preview({...update,state:'ready'})
 check(list.firstChild===item&&list.offsetHeight&&$('#updateDialog .primary').dataset.action==='install','Notes remain through restart prompt')
 preview({...update,latest:'1.1.4',changes:[]})
 check(list.hidden&&$('#updateDialog .releaseNotes small').offsetHeight,'Missing notes fallback')
 $('#updateDialog').close()
 const shield=$('#shieldToggle')
 const ready=async()=>{
  for(let n=0;n<60&&shield.disabled;n++)await wait(50)
  if(shield.disabled)throw Error($('#shieldState').textContent)
 }
 const loads=host=>new Promise(resolve=>{
  const img=new Image()
  img.onload=()=>resolve(true)
  img.onerror=()=>resolve(false)
  img.src='https://'+host+'/cover.svg?'+Math.random()
 })
 await ready()
 $('#shieldButton').click()
 for(const enabled of [true,false,true]){
  if(shield.checked!==enabled){shield.click();await ready()}
  await wait(400)
  check(shield.checked===enabled&&await loads('control.example')&&
   (await loads('ad.doubleclick.net'))===!enabled,'Ad filtering '+(enabled?'on':'off'))
 }
 $('#shieldDone').click()
 for(const [m,v,path] of [
  [{id:'tt0816692',name:'Interstellar'},null,'movie/tt0816692'],
  [{id:'tt11280740',name:'Severance'},{season:1,episode:1},'tv/tt11280740/1/1']
 ]){
  await play(m,v)
  check(watch.frame.src==='https://vidsrc.sh/embed/'+path&&!watch.frame.hasAttribute('sandbox'),'Embed configuration '+path)
  stop()
 }
 await init()
 const original=appearance.accent
 const originalBlack=appearance.amoled
 const toggle=$('#amoledToggle')
 const isBlack=selector=>getComputedStyle($(selector)).backgroundColor==='rgb(0, 0, 0)'
 $('#appearance').click()
 if(!toggle.checked)toggle.click()
 await wait(250)
 check(['body','aside','#shell>header','#find','#appearanceDialog','.brandPreview'].every(isBlack)&&appearance.accent===original,'AMOLED preview and independent accent')
 $('#appearanceDialog [aria-label="Violet"]').click()
 check(appearance.accent==='#a78bfa'&&availableSources({id:'tt0816692',moviedb_id:157336}).some(s=>s.embed.includes('primaryColor=a78bfa')),'Violet preview and player accent')
 const hex=$('#accentHex')
 hex.value='abc';hex.oninput()
 check($('#accentSave').disabled,'Invalid accent blocked')
 hex.value='23FFAB';hex.oninput()
 $('#accentSave').click()
 await wait(50)
 check(localStorage.getItem('frame.accent')==='#23ffab'&&appearance.accent==='#23ffab','Save custom accent')
 check(localStorage.getItem('frame.amoled')==='true'&&appearance.amoled,'Save AMOLED mode')
 $('#appearance').click()
 $('#accentReset').click()
 check(appearance.accent==='#c3ff53'&&!appearance.amoled&&!isBlack('body'),'Reset to lime and standard dark')
 $('#accentCancel').click()
 await wait(50)
 check(appearance.accent==='#23ffab'&&appearance.amoled,'Cancel reverts appearance preview')
 $('#appearance').click()
 hex.value=original;hex.oninput()
 $('#accentSave').click()
 await wait(50)
 const floor=entries.get('tt7914040')
 check(floor?.host==='Rob Lowe'&&tmdb(floor)==231730,'The Floor · FOX · Rob Lowe')
 await openDirectory(floor)
 check(isBlack('#sites'),'AMOLED directory')
 const siteInput=$('#sites input')
 siteInput.value='m4uhd';siteInput.oninput()
 check($('#sites .site-launch strong')?.textContent==='M4uHD','Site directory search')
 const opened=new Promise(resolve=>{
   const listener=({data})=>{
     if(!Object.hasOwn(data,'siteTest'))return
     chrome.webview.removeEventListener('message',listener)
     resolve(data.siteTest)
   }
   chrome.webview.addEventListener('message',listener)
   setTimeout(()=>resolve(false),8000)
 })
 $('#sites .site-launch').click()
 check(await opened,'Separate site view without app bridge')
 $('#sites').close()
 const railWidth=rail.offsetWidth
 $('#brand').click();await wait(90)
 const part=rail.getBoundingClientRect().width
 await wait(220)
 check(rail.offsetWidth!==railWidth&&(reduced.matches||part>70&&part<189),'Animated navigation '+railWidth+' / '+Math.round(part)+' / '+rail.offsetWidth)
 $('#brand').click();await wait(300)
 check(rail.offsetWidth===railWidth,'Sidebar restored')
 log.push(document.title);log.push('Popular '+hot.length+' new '+latest.length)
 {
  const before=JSON.stringify(db),priorLayout=layout
  const demo={id:'removal-test',name:'Library test',type:'series'}
  const v={season:1,episode:2},other={season:1,episode:1}
  entries.set(demo.id,demo)
  try{
   only.checked=false
   db.saved[demo.id]=demo
   db.progress[key(demo,other)]={pos:30,total:30,done:true}
   watch={m:demo,v};record(10,40);watch=null
   layout='list';navigate('Continue')
   const remove=()=>feed.querySelector('[data-id="removal-test"] + .libraryRemove').click()
   remove()
   check(!results.includes(demo)&&lastProgress(demo).pos===10&&db.seen[demo.id],'Dismiss Continue without clearing progress')
   removalNotice.querySelector('button').click()
   check(results.includes(demo),'Undo Continue removal')
   remove()
   watch={m:demo,v};record(20,40);watch=null
   render()
   check(results.includes(demo),'Playback restores dismissed title')
   layout='grid';navigate('History');remove()
   const saved=JSON.parse(localStorage.library)
   check(!results.includes(demo)&&!saved.seen[demo.id]&&!(demo.id in saved.last)&&!saved.progress[key(demo,v)]&&!saved.progress[key(demo,other)]&&saved.saved[demo.id],'History removes all progress and preserves Watchlist')
   removalNotice.querySelector('button').click()
   check(results.includes(demo)&&lastProgress(demo).pos===20&&db.progress[key(demo,other)].done,'Undo History restores episode progress')
  }finally{
   watch=null;dismissRemoval();layout=priorLayout
   entries.delete(demo.id);Object.assign(db,JSON.parse(before));save()
  }
 }
 only.checked=false;navigate('Bollywood')
 check(results.length>3000&&results.every(x=>x.langName==='Hindi'),'Hindi '+results.length)
 filters.rating.value='8+';filters.from.value='2010';render()
 check(results.length>0&&results.every(m=>score(m)>=8&&yearOf(m)>=2010),'Rating and year filters')
 presetName.value='Test filters';savePreset.click();reset();presetMenu.value=presets.findIndex(p=>p.name==='Test filters');presetMenu.onchange()
 check(filters.from.value==='2010'&&filters.rating.value==='8+','Saved filters')
 reset();navigate('Anime');check(results.length>3500,'Anime '+results.length)
 const anime=entries.get('tt2560140')
 // A sliding inspector should never resize the catalogue on each frame.
 const widths=new Set(),motions=[]
 const trackMotion=e=>{if(e.target===info)motions.push(e.propertyName)}
 info.addEventListener('transitionstart',trackMotion)
 const measure=()=>widths.add(main.clientWidth)
 const sizing=new ResizeObserver(measure)
 sizing.observe(main)
 await inspect(anime)
 await wait(330)
 sizing.disconnect()
 info.removeEventListener('transitionstart',trackMotion)
 check(widths.size===1&&motions.length<=1&&motions.every(name=>name==='transform'),'Stable catalogue during details slide')
 const cross=$('.close'),bounds=cross.getBoundingClientRect()
 check(bounds.width===36&&bounds.height===36&&getComputedStyle(cross,'::after').width==='16px','Close icon geometry')
 info.scrollTop=380
 check(Math.abs(bounds.top-cross.getBoundingClientRect().top)<1,'Sticky close')
 check(![rail,main,info].some(x=>x.scrollWidth>x.clientWidth+2),'Panels fit at '+innerWidth)
 const origins=$('meta[http-equiv="Content-Security-Policy"]').content.match(/frame-src ([^;]+)/)[1].split(' ')
 for(const [title,ep] of [[anime,activeEpisode],[{id:'tt0816692',moviedb_id:157336}]]){
  const available=availableSources(title,ep)
  check(providerNames.length>=21&&providerNames.every(name=>available.some(x=>x.label===name&&origins.includes(new URL(x.embed).origin))),providerNames.length+(ep?' episode':' movie')+' provider routes')
 }
 const testSource={id:'vidsrc',label:'Failed test source',origin:location.origin,embed:location.origin+'/test-unavailable.html',remaining:[{id:'autoembed',origin:location.origin,label:'Test backup',embed:'about:blank'}],auto:true}
 await playBase(anime,activeEpisode,testSource)
 await wait(850)
 check(watch.provider.id==='autoembed','Automatic HTTP 404 fallback')
 stop()
 const src=$('.source-select')
 src.value='nexus';src.onchange()
 await refreshServers(anime)
 check(nxNames(anime).includes('CastVid')&&nxNames(anime).includes('VidHindi'),'Nxsha '+nxNames(anime).length+' servers · live '+serverLists.has('tv'))
 const nxButton=[...document.querySelectorAll('.server-grid button')].find(button=>button.textContent==='CastVid')
 nxButton.click()
 check(new URL(sourceOrder(anime,activeEpisode)[0].embed).searchParams.get('server')==='CastVid','Preferred server applied')
 delete localStorage.nxFirsttv
 const binge=[...document.querySelectorAll('.source-chips button')].find(b=>b.textContent.startsWith('BingeAPI'))
 binge.click()
 check(document.querySelectorAll('.server-grid button').length===14,'13 BingeAPI server choices')
 const sirius=[...document.querySelectorAll('.server-grid button')].find(b=>b.textContent==='Sirius')
 sirius.click()
 check(new URL(sourceOrder(anime,activeEpisode)[0].embed).searchParams.get('servers')==='80','BingeAPI preference applied')
 delete localStorage.bingeFirst
 const mock={id:'vidsrc',label:'Test',origin:location.origin,embed:'about:blank',auto:true,remaining:[{id:'test',label:'Backup',origin:location.origin,embed:'about:blank'}]}
 await playBase(anime,activeEpisode,mock)
 $('.next-source').click()
 check(watch.provider.id==='test','Next source')
 stop()
 chooseSource(anime,activeEpisode,'auto')
 const selectedSource=$('.source-select')
 selectedSource.value='autoembed';selectedSource.onchange()
 check(currentSource(anime,activeEpisode)==='autoembed','Manual source')
 check($('.ep.active .quality-badge').dataset.qualityKey.startsWith('autoembed:'),'Episode badge follows source')
 const control=$('.quality-control select')
 control.value='CAM';control.onchange()
 check($('.ep.active .quality-badge').textContent==='CAM','CAM label')
 control.value='';control.onchange()
 chooseSource(anime,activeEpisode,'auto')
 navigate('Pakistani')
 check($('.card')&&pak.length===6,'ARY titles')
 await inspect(pak[0])
 log.push('Season restored '+$('#season').value);$('#season').value='4';$('#season').onchange();check($('.ep').textContent.includes('S04 E01'),'S04 E01')
 $('#season').value='5';$('#season').onchange()
 check($('.ep').textContent.includes('Pt 1')&&document.querySelectorAll('.ep').length===65,'S05 split')
 log.push('Prior position '+db.progress[key(pak[0],activeEpisode)]?.pos);await play(pak[0],activeEpisode);check(nextEpisode().part===2,'Next part');await wait(5500)
 log.push('YT state '+yt?.getPlayerState?.());log.push('YT position '+yt?.getCurrentTime?.());log.push('YT ready '+watch.ready+' '+statusBox.textContent)
 stop()
 direct(['unavailable.mp4','flower.mp4'],'Test');$('video').muted=true
 await wait(1400)
 const rgb=appearance.accent.slice(1).match(/../g).map(n=>parseInt(n,16)).join(', ')
 check(getComputedStyle(back).backgroundColor==='rgb('+rgb+')'&&shell.inert,'Accent and player focus')
 $('#volumeButton').click()
 check($('#volumePanel').matches(':popover-open'),'Volume controls')
 check(['#player','#player header','#volumePanel','#details'].every(isBlack),'AMOLED player and details')
 const child=el('iframe')
 child.srcdoc='<audio></audio>'
 const loaded=new Promise(resolve=>child.onload=resolve)
 screenBox.append(child)
 await loaded
 await wait(150)
 let childGain
 child.contentWindow.addEventListener('message',e=>{
   if(e.data?.source==='volume-control-extension'&&e.data.command==='setState')childGain=e.data.dB
 })
 frameVolumeKey('Up')
 await wait(200)
 check($('#gain').value==='1'&&childGain===1,'Embedded audio boost')
 frameVolumeKey('U')
 check($('#volumeButton').textContent==='Muted','Audio mute')
 $('#resetGain').click()
 await wait(150)
 check(childGain===0&&$('#volumeButton').textContent==='Volume','Audio reset')
 child.remove()
 $('#volumePanel').hidePopover()
 const transfer=new DataTransfer()
 transfer.items.add(new File(['1\n00:00:01,000 --> 00:00:03,000\nCaption one\n\n2\n00:00:03,200 --> 00:00:04,000\nCaption two'], 'test.srt'))
 const sub=$('#captions input[type=file]')
 sub.files=transfer.files;await sub.onchange()
 const cues=$('video').textTracks[0].cues
 check(cues.length===2&&cues[0].startTime===1,'SRT file')
 $('#captions .adjust button').click()
 check(cues[0].startTime===0.75,'Subtitle sync')
 check(parseCaptions('WEBVTT\n\n00:01.400 --> 00:03.100 align:center\nText').length===1,'WebVTT')
 log.push('Video '+$('video')?.currentTime+' '+$('video')?.readyState+' '+statusBox.textContent)
 stop()
 if(hot.length)log.push('Poster '+$('.art img')?.naturalWidth)
 $('#appearance').click()
 if(toggle.checked!==originalBlack)toggle.click()
 $('#accentSave').click()
 await wait(50)
 check(appearance.amoled===originalBlack&&appearance.accent===original,'Restore appearance')
 const found=await catalogue('top/search=Severance');log.push('Search '+found[0]?.name);await inspect(entries.get('tt11280740'));log.push('Series '+chosen.videos?.length);navigate('Anime');await inspect(anime);await wait(2300);log.push('Badges '+[...document.querySelectorAll('.quality-badge')].slice(0,8).map(b=>b.textContent))
 }catch(e){log.push(e.stack)}
 chrome.webview.postMessage(log.join('\n'))
 })()
}else init()








