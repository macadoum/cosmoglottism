const prefix='victor-adventures:'
const version=prefix+'2c85a692e62d0f8426c1'
const files={"victor-01.zip":"9201500ea8ac7f6319070190062ce195217be33f78450850e1bd2dd92d538375","victor-02.zip":"86add818f88b69e9b536af92a99ce768174591224f9d973b169b54c05d740781","victor-03.zip":"99aecea14e1c52522b730ab83ec7ced777085b7c8bf78912d2056840bb4f768e","victor-04.zip":"a1673c26f92bc70509d2e634f883abe73eb5e2b68a853576e8d17b146090227a","./":"df87c2356d98fb0936f0318382d2745083cd8eebc54d258d91feed0e28b9dc66","victor.zip":"17037d3973cf15b10946cf9c6bbc6d777c2541f8018c15b8375f089f27444dcb","manifest.webmanifest":"7eea0c7222fe56f2f2bf12ddedc81812d1c08c72cac3963452299992e2f2e808"}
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
