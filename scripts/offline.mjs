import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
// Cache built assets only. API, account, and third-party requests stay on the network.
const files = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile() && f.name !== 'sw.js')
  .map((f) => (f.parentPath + '/' + f.name).replaceAll('\\', '/').slice(4))
  .sort()
const hash = createHash('sha256')
for (const f of files) hash.update(f).update(readFileSync('dist' + f))
const cache = 'trackit-shell-' + hash.digest('hex').slice(0, 16)
writeFileSync(
  'dist/sw.js',
  `
const cacheName=${JSON.stringify(cache)}
const assets=${JSON.stringify(files)}
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(cacheName)
  await cache.addAll(assets.map(path=>new Request(path,{cache:'reload'})))
  await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith('trackit-shell-')&&key!==cacheName)await caches.delete(key)
  await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url)
 if(url.origin!==self.location.origin||event.request.method!=='GET')return
 const path=url.pathname==='/'?'/index.html':url.pathname
 if(!assets.includes(path))return
 // Refresh unversioned files online. Keep the last complete build for offline use.
 if(!path.startsWith('/assets/')){
   event.respondWith((async()=>{
     try{
       const live=await fetch(event.request,{cache:'no-store'})
       if(live.ok)return live
     }catch{}
     return await (await caches.open(cacheName)).match(path)||Response.error()
   })())
   return
 }
 event.respondWith(caches.open(cacheName).then(async cache=>await cache.match(path)||fetch(event.request)))
})`,
)
