'use strict'
// Apply the saved color before the header paints. Keep the exact choice even
// when a lighter shade is needed for contrast on the dark controls.
const appearance=(()=>{
 const presets={Lime:'#c3ff53',Violet:'#a78bfa',Pink:'#ff509d',Coral:'#ff7968',Amber:'#ffbd55',Mint:'#4ee6b4',Sky:'#59caff',Blue:'#779bff'}
 const valid=s=>/^#[0-9a-f]{6}$/i.test(s)
 const key='frame.accent'
 const blackKey='frame.amoled'
 let savedBlack=localStorage.getItem(blackKey)==='true'
 const setBlack=enabled=>document.documentElement.classList.toggle('amoled',enabled)
 setBlack(savedBlack)
 let saved=localStorage.getItem(key)
 if(!valid(saved))saved=presets.Lime
 function readable(hex){
   const channels=hex.slice(1).match(/../g).map(c=>parseInt(c,16))
   for(let step=0;step<=100;step++){
     const values=channels.map(n=>Math.round(n+(255-n)*step/100))
     const [r,g,b]=values.map(n=>n<11?n/3294.6:((n/255+.055)/1.055)**2.4)
     if(.2126*r+.7152*g+.0722*b>=.245)return '#'+values.map(n=>n.toString(16).padStart(2,'0')).join('')
   }
 }
 function apply(color){
   document.documentElement.style.setProperty('--accent',readable(color))
 }
 apply(saved)
 document.addEventListener('DOMContentLoaded',()=>{
   const trigger=button('',show)
   trigger.id='appearance'
   trigger.title='Appearance'
   trigger.setAttribute('aria-label','Appearance')
   trigger.setAttribute('aria-haspopup','dialog')
   trigger.append(el('i','','\uE790'),el('span','','Appearance'))
   $('#updatesButton').before(trigger)
   const panel=el('dialog')
   panel.id='appearanceDialog'
   panel.setAttribute('aria-labelledby','appearanceTitle')
   panel.innerHTML=`<h2 id="appearanceTitle">Appearance</h2>
    <div class="brandPreview"></div>
    <label class="blackMode">
     <span>AMOLED mode<small id="blackHint">Use true black for app backgrounds</small></span>
     <input id="amoledToggle" type="checkbox" role="switch" aria-label="AMOLED mode" aria-describedby="blackHint">
    </label>
    <div class="accentLabel">Accent color <output id="accentName"></output></div>
    <div class="palette" role="group" aria-label="Accent presets"></div>
    <div class="customColor"><label for="accentPicker">Custom color</label>
    <input id="accentPicker" type="color" title="Choose a custom color">
    <input id="accentHex" maxlength="7" spellcheck="false" autocomplete="off" aria-label="Hex color"></div>
    <small role="status"></small>
    <footer><button id="accentReset">Reset</button><button id="accentCancel">Cancel</button><button class="primary" id="accentSave">Save</button></footer>`
   document.body.append(panel)
   const preview=panel.querySelector('.brandPreview')
   for(const svg of document.querySelectorAll('#brand svg'))preview.append(svg.cloneNode(true))
   const picker=$('#accentPicker'),hex=$('#accentHex'),saveColor=$('#accentSave')
   const status=panel.querySelector('[role=status]')
   const black=$('#amoledToggle')
   black.onchange=()=>setBlack(black.checked)
   const swatches=Object.entries(presets).map(([name,color])=>{
     const swatch=button('',()=>choose(color))
     swatch.title=name
     swatch.setAttribute('aria-label',name)
     swatch.style.setProperty('--swatch',color)
     panel.querySelector('.palette').append(swatch)
     return {swatch,color,name}
   })
   function choose(color,editing=false){
     color=color.toLowerCase()
     apply(color)
     picker.value=color
     if(!editing)hex.value=color.toUpperCase()
     saveColor.disabled=false
     hex.removeAttribute('aria-invalid')
     for(const item of swatches)item.swatch.setAttribute('aria-pressed',item.color===color)
     $('#accentName').textContent=swatches.find(item=>item.color===color)?.name||'Custom'
     status.textContent=readable(color)===color?'The Windows icon stays pink.':'This shade is lightened for contrast on dark backgrounds.'
   }
   function show(){black.checked=savedBlack;choose(saved);panel.showModal()}
   picker.oninput=()=>choose(picker.value)
   hex.oninput=()=>{
     const value='#'+hex.value.trim().replace(/^#/,'')
     if(valid(value))return choose(value,true)
     saveColor.disabled=true
     hex.setAttribute('aria-invalid','true')
     status.textContent='Enter six hex digits, for example #C3FF53.'
   }
   hex.onkeydown=e=>{if(e.key==='Enter')saveColor.click()}
   $('#accentReset').onclick=()=>{
     black.checked=false
     setBlack(false)
     choose(presets.Lime)
   }
   $('#accentCancel').onclick=()=>panel.close()
   panel.onclose=()=>{apply(saved);setBlack(savedBlack)}
   saveColor.onclick=()=>{
     try{
       localStorage.setItem(blackKey,String(black.checked))
       localStorage.setItem(key,picker.value)
     }
     catch{status.textContent='Could not save appearance. Check local storage.';return}
     savedBlack=black.checked
     saved=picker.value
     panel.close()
   }
 })
 return {
   get accent(){return document.documentElement.style.getPropertyValue('--accent')},
   get amoled(){return document.documentElement.classList.contains('amoled')}
 }
})()
