'use strict'

// Keep the long tail off the UI thread. Read incrementally, and parse only
// candidate rows instead of retaining half a million objects in the WebView.
async function scan(query){
 const response=await fetch('film-archive.gz')
 if(!response.ok)throw Error('Movie archive unavailable')
 const reader=response.body.pipeThrough(new DecompressionStream('gzip')).pipeThrough(new TextDecoderStream()).getReader()
 const term=query.toLowerCase(),exact=[],matches=[]
 let partial='',truncated=false
 for(;;){
  const {value,done}=await reader.read()
  if(done)break
  const chunk=partial+value
  const end=chunk.lastIndexOf('\n')
  partial=chunk.slice(end+1)
  const lines=chunk.slice(0,end+1).split('\n')
  for(const line of lines){
   if(!line.toLowerCase().includes(term))continue
   const row=JSON.parse(line)
   const names=[row[0],row[1].toLowerCase(),row[8].toLowerCase()]
   if(names.includes(term))exact.push(row)
   else if(names.some(name=>name.includes(term))){
    if(matches.length<1500)matches.push(row)
    else truncated=true
   }
  }
 }
 postMessage({rows:exact.concat(matches),truncated})
}
onmessage=({data})=>scan(data).catch(()=>postMessage({error:true}))
