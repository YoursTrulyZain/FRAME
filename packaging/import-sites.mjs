// Offline snapshot of public site names, URLs and capabilities from https://github.com/fmhy/edit/tree/main/docs
// Usage: node packaging/import-sites.mjs <folder with video.md and non-english.md>
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
const read=file=>readFileSync(join(process.argv[2],file+'.md'),'utf8').replaceAll('\r','')
const sections=read('video').split('# ► Live TV')[0].split('## ▷ ').slice(1)
const india=read('non-english').split('# ► Indian Languages')[1].split('## ▷ Streaming')[1].split('## ▷')[0]
const sites=new Map()
const labels={'Stream Aggregators':'Aggregators','P-Stream Forks':'P-Stream','Dedicated-Server':'Dedicated servers','Multi-Server':'Multi-server','Stream Lounges':'Watch parties','Free w/ Ads':'Free with ads','Anime Streaming':'Anime','Cartoon Streaming':'Cartoons','TV Streaming':'TV','Drama Streaming':'Drama','Classics / Public Domain':'Classics','Film Archives':'Archives','Video Streaming':'Video'}
for(const section of [...sections,'Indian languages\n'+india]){
 const [title,...lines]=section.split('\n')
 const category=labels[title.trim()]||title.trim()
 let rows=0
 for(const line of lines){
  if(!line.startsWith('* ')||line.includes('**Note**'))continue
  const [names,description='']=line.replace(/[\u200B-\u200F\u2060\uFEFF]/g,'').split(' - ')
  const tags=['4K','1080p','720p','Dual Audio','External Subs','Sub','Dub','Auto-Next','Anime','TV','Movies','US Only','Requires Sign-Up','Hindi','Watch Parties'].filter(tag=>description.split(' / ').some(v=>v.trim()===tag))
  let site
  for(const [,label,address] of names.matchAll(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g)){
   const url=new URL(address)
   if(url.username||url.password||url.port||/^(?:www\.)?(?:discord\.(?:com|gg)|reddit\.com|t\.me|telegram\.me|github\.com|rentry\.co|cse\.google\.com|fmhy\.net)$/i.test(url.hostname))continue
   url.protocol='https:'
   const name=label.replaceAll('*','').trim()
   if(/^(Enhancement Extension|OnlineFMRadio|hungama|jiosaavn|Hayasaka|Swayam Central|GateSmashers|crickmail|GPTRTV|All In One Live TV)$/i.test(name))continue
   if(/^(\d+|mirror.*)$/i.test(name)&&site){
    if(!site.urls.includes(url.href))site.urls.push(url.href)
    continue
   }
   site=sites.get(url.href)||[...sites.values()].find(s=>s.urls.includes(url.href))
   if(!site){
    site={name,urls:[url.href],groups:[],tags:[]}
    sites.set(url.href,site)
   }
   if(!site.groups.includes(category))site.groups.push(category)
   site.tags=[...new Set([...site.tags,...tags])]
  }
  if(site)rows++
  else console.log('Skipped',category,names.slice(0,54))
 }
 console.log(category,rows)
}
for(const [name,url] of [['M4UHDNow','https://m4uhdnow.net/'],['Skyflix','https://skyflix.me/']]){
 if(!sites.has(url))sites.set(url,{name,urls:[url],groups:['More sites'],tags:[]})
}
const rows=[...sites.values()]
if(rows.length<300||!rows.some(s=>s.name==='M4uHD'))throw Error('Unexpected source format')
writeFileSync(new URL('../Frame/ui/sites.json',import.meta.url),'[\n'+rows.map(r=>JSON.stringify(r)).join(',\n')+'\n]\n')
console.log(rows.length,'sites,',rows.reduce((n,r)=>n+r.urls.length,0),'destinations')
