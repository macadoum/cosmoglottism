// node scripts/export_jonathan.cjs WORKDIR [NNN-PP ORIGINAL [--reuse]]
// node scripts/export_jonathan.cjs WORKDIR NNN-PP EARLIER-KEY --share
// Requires Sharp. Originals and manifest stay outside the published project.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const sharp=require('sharp'),assert=require('node:assert/strict')
const root=path.resolve(__dirname,'..')
const [dir,key,original,mode]=process.argv.slice(2)
const work=path.resolve(dir)
const manifest=path.join(work,'manifest.json')
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'))
const hash=buf=>crypto.createHash('sha256').update(buf).digest('hex')
const book=read(path.join(root,'data/jonathan.json'))
const scenes=read(path.join(work,'scenes.json'))
function save(file,buf){
  fs.mkdirSync(path.dirname(file),{recursive:true})
  fs.writeFileSync(file+'.tmp',buf)
  fs.renameSync(file+'.tmp',file)
}
function checkpoint(){
  save(manifest,JSON.stringify(index,null,2)+'\n')
}
// Different ImageGen calls may complete together. Serialize all read-modify-write cycles.
const lock=manifest+'.lock'
for(let i=0;;i++){
  try{
    fs.writeFileSync(lock,String(process.pid),{flag:'wx'})
    break
  }catch(e){
    if(e.code!=='EEXIST'||i>=600)throw e
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,100)
  }
}
process.on('exit',()=>fs.unlinkSync(lock))
const index=read(manifest)
function target(k,r){
  const [chapter,pos]=k.split('-')
  const pic=book[Number(chapter)-1].pictures[Number(pos)-1]
  assert.equal(pic.name,r.source,k)
  assert.equal(pic.sha256,r.sourceSha,k)
  assert(Number(chapter)>1 && (r.path==='/jonathan/dessins/'+chapter+'/'+pos+'.webp' ||
    r.path==='/jonathan/dessins/comun/di.webp' && pic.name==='Speech_bubble.svg' ||
    r.reuse && index[r.reuse].path===r.path && index[r.reuse].source===r.source),k)
  return path.join(root,'static',r.path)
}
async function inspect(file,sha){
  const buf=fs.readFileSync(file)
  if(sha)assert.equal(hash(buf),sha,file)
  const {format,width,height}=await sharp(buf).metadata()
  assert(format==='webp' && width>0 && height>0,file)
  return {sha256:hash(buf),width,height}
}
async function produce(k,file,reuse){
  const r=index[k],dest=target(k,r)
  assert(!r.reuse)
  const alt=reuse?'Un vacui bulle de parlada.':scenes[k][0]
  assert(alt.trim().length>4)
  Object.assign(r,{original:path.resolve(file),alt,status:'received',originalSha:hash(fs.readFileSync(file))})
  checkpoint()
  const buf=reuse?fs.readFileSync(file):await sharp(file).webp({quality:89,effort:5}).toBuffer()
  if(reuse)assert.equal(r.source,'Speech_bubble.svg')
  const license=fs.readFileSync(path.join(root,'static/jonathan/dessins/001/CC0.txt'),'utf8')
    .replace('Capitul 1',reuse?'Capitules 2, 3 e 4': 'Capitul '+Number(k.slice(0,3)))
    .replace('six original WebP illustrations',reuse?'original WebP illustration':'original WebP illustrations')
  save(path.join(path.dirname(dest),'CC0.txt'),license.replaceAll('\r\n','\n'))
  save(dest,buf)
  const info=await inspect(dest,hash(buf))
  for(const item of Object.values(index)) if(item.path===r.path)
    Object.assign(item,info,{original:r.original,originalSha:r.originalSha,alt,status:reuse?'verified':'review',anomalies:[]})
  checkpoint()
}
async function main(){
  if(mode==='--share'){
    const r=index[key],source=index[original]
    assert(original<key && ['review','verified'].includes(source.status))
    assert.equal(r.source,source.source)
    assert.equal(r.caption,source.caption)
    await inspect(target(original,source),source.sha256)
    Object.assign(r,{reuse:original,path:source.path,status:'review',anomalies:[]})
    for(const field of ['sha256','alt','width','height','original','originalSha'])r[field]=source[field]
    target(key,r)
    checkpoint()
    return
  }
  if(key) return produce(key,original,mode==='--reuse')
  for(const [k,r] of Object.entries(index)){
    if(r.status==='protected')continue
    const dest=target(k,r)
    try{
      if(!fs.existsSync(dest)){
        if(r.original && !r.reuse && fs.existsSync(r.original) && hash(fs.readFileSync(r.original))===r.originalSha)
          await produce(k,r.original,r.source==='Speech_bubble.svg')
        else if(r.status!=='pending')throw Error('Missing file '+dest)
        continue
      }
      const info=await inspect(dest,r.sha256)
      if(!r.sha256 || ['received','missing','pending'].includes(r.status))
        Object.assign(r,info,{alt:r.alt||scenes[k]?.[0],status:'review'})
    }catch(error){r.status='missing';r.anomalies=[String(error)]}
  }
  checkpoint()
  console.log(Object.keys(index).find(k=>['pending','missing'].includes(index[k].status))||'All files present')
}
main().catch(e=>{console.error(e);process.exitCode=1})
