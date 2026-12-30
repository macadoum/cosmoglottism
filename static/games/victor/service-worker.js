const prefix='victor-adventures:'
const version=prefix+'d36a7cbd104127220427'
const files={"./":"ad7664624d97dd6a09f0f262089e428571b3b2f5b5d7842b6dd2023597ea838c","victor.zip":"160b3fe7a16a47a01d99bd710e9f538e9a76f933177a74e251b2dec2962f7eb1","manifest.webmanifest":"7eea0c7222fe56f2f2bf12ddedc81812d1c08c72cac3963452299992e2f2e808"}
const url=path=>new URL(path,self.registration.scope).href
const digest=async response=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await response.arrayBuffer())),n=>n.toString(16).padStart(2,'0')).join('')
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(version)
  for(const [path,expected] of Object.entries(files)){
    const response=await fetch(url(path),{cache:'reload'})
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
