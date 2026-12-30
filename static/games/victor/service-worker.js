const prefix='victor-adventures:'
const version=prefix+'d598f556e742c5f53e6f'
const files={"./":"4a17e640773b7868536844a0a5234a7f7828b021c8ceb9fdb9cfd686be9b6fc1","victor.zip":"1ccdecf5d595cafcdc1ee476a9d05df1c2a400f768f01a2d86a0567a8b146b68","manifest.webmanifest":"7eea0c7222fe56f2f2bf12ddedc81812d1c08c72cac3963452299992e2f2e808"}
const url=path=>new URL(path,self.registration.scope).href
const digest=async response=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await response.arrayBuffer())),n=>n.toString(16).padStart(2,'0')).join('')
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(version)
  for(const [path,expected] of Object.entries(files)){
    let response=await fetch(url(path),{cache:'reload'})
    // Some HTML responses include hosting annotations. Only cache our exact build.
    if(path==='./' && response.ok){
      const clean=(await response.text())
        .replace(/<!-- This site is hosted on Netlify\.[\s\S]*?-->\n?/,'')
        .replace(/<script async src="\/\.netlify\/scripts\/hud[^"]*"[^>]*><\/script>\s*$/,'')
      response=new Response(clean,{headers:{'Content-Type':'text/html; charset=utf-8'}})
    }
    if(!response.ok||await digest(response.clone())!==expected)throw Error(path)
    await cache.put(url(path),response)
  }
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const k of await caches.keys())if(k.startsWith(prefix)&&k!==version)await caches.delete(k)
  await self.clients.claim()
})()))
self.addEventListener('message',event=>{
  if(event.data==='check')event.waitUntil((async()=>{
    const cache=await caches.open(version)
    for(const path in files)if(!await cache.match(url(path)))return event.ports[0].postMessage('error')
    event.ports[0].postMessage('ready')
  })())
})
self.addEventListener('fetch',event=>{
  const u=new URL(event.request.url)
  if(event.request.method!=='GET'||!u.href.startsWith(self.registration.scope))return
  const relative=u.pathname.slice(new URL(self.registration.scope).pathname.length)
  const key=relative==='index.html'||relative===''?'./':relative
  if(Object.hasOwn(files,key))event.respondWith(caches.open(version).then(async cache=>
    (await cache.match(url(key)))||fetch(event.request)))
})
