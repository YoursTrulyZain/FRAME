;(() => {
 const caption = document.getElementById('caption')
 const maximize = document.getElementById('maximize')
 caption.addEventListener('click', event => {
   const command = {minimize:'minimize', maximize:'maximize', closeApp:'close'}[event.target.id]
   if(command) chrome.webview.postMessage('window:'+command)
 })
 chrome.webview.addEventListener('message', ({data}) => {
   if(typeof data?.maximized!=='boolean')return
   const label = data.maximized?'Restore down':'Maximize'
   maximize.classList.toggle('restored',data.maximized)
   maximize.title=label
   maximize.setAttribute('aria-label',label)
 })
})()
