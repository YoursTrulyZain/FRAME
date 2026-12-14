;(() => {
 const control=button('Volume',null)
 control.id='volumeButton'
 control.setAttribute('aria-controls','volumePanel')
 control.title='Volume boost and audio settings'
 $('#youtube').before(control)
 const panel=el('div')
 panel.id='volumePanel'
 panel.popover='auto'
 panel.setAttribute('role','group')
 panel.setAttribute('aria-label','Playback audio')
 panel.innerHTML=`
  <div><label for="gain">Volume boost</label><output for="gain"></output></div>
  <input type="range" id="gain" min="-32" max="32" value="0">
  <div class="scale"><span>−32 dB</span><span>Original</span><span>+32 dB</span></div>
  <div class="modes"><button>Mute</button><button>Mono</button><button>Normalize</button></div>
  <p></p>
  <div><small>Alt + Shift + ↑ / ↓<br>U mute · M mono · 0 reset</small><button id="resetGain">Reset</button></div>`
 player.append(panel)
 const gain=$('#gain'), output=panel.querySelector('output'), note=panel.querySelector('p')
 const modes=[...panel.querySelectorAll('.modes button')]
 const keys=['muted','mono','normalizerEnabled']
 const defaults={dB:0,muted:false,mono:false,normalizerEnabled:false}
 const state={...defaults}
 let limited=false
 function render(){
   const level=(state.dB>0?'+':'')+state.dB+' dB'
   gain.value=state.dB
   gain.setAttribute('aria-valuetext',level)
   output.value=level
   control.textContent=state.muted?'Muted':state.dB?level:'Volume'
   control.classList.toggle('active',Object.values(state).some(Boolean))
   modes.forEach((b,i)=>b.setAttribute('aria-pressed',state[keys[i]]))
   note.textContent=limited?'Restricted audio detected. Boost, mono and normalization only apply to supported tracks.':
     state.dB>=6?'High boost can distort loud sounds. Increase gradually.':
     state.normalizerEnabled?'Normalize evens out changes in loudness.':'Adjusts FRAME playback until you quit the app.'
 }
 function update(){
   render()
   window.setFrameAudio({...state,enabled:!player.hidden})
 }
 function place(){
   const box=control.getBoundingClientRect()
   panel.style.top=box.bottom+8+'px'
   panel.style.right=Math.max(12,innerWidth-box.right)+'px'
 }
 panel.addEventListener('beforetoggle',e=>{
   const open=e.newState==='open'
   control.setAttribute('aria-expanded',open)
   if(open)place()
 })
 panel.addEventListener('toggle',()=>{if(panel.matches(':popover-open'))gain.focus()})
 window.addEventListener('resize',()=>{if(panel.matches(':popover-open'))place()})
 window.addEventListener('keydown',e=>{
   if(e.key==='Escape'&&panel.matches(':popover-open')){
     e.preventDefault();e.stopPropagation();panel.hidePopover();control.focus()
   }
 },true)
 control.popoverTargetElement=panel
 gain.oninput=()=>{state.dB=gain.valueAsNumber;state.muted=false;update()}
 modes.forEach((b,i)=>b.onclick=()=>{const key=keys[i];state[key]=!state[key];update()})
 $('#resetGain').onclick=()=>{Object.assign(state,defaults);update()}
 window.frameVolumeKey=key=>{
   if(player.hidden)return
   if(key==='Up'||key==='Down'){
     gain.value=state.dB+(key==='Up'?1:-1)
     gain.oninput()
   }else if(key==='D0')$('#resetGain').click()
   else if(key==='M')modes[1].click()
   else if(key==='U')modes[0].click()
 }
 window.addEventListener('frameAudioLimit',e=>{limited=e.detail;render()})
 new MutationObserver(()=>{
   if(player.hidden)panel.hidePopover()
   update()
 }).observe(player,{attributes:true,attributeFilter:['hidden']})
 render()
})()
