import { readdir,readFile,mkdir,writeFile,copyFile } from 'node:fs/promises'
import { extname,join,relative,resolve } from 'node:path'
const client=resolve('dist/client'),files={}
const mime={'.js':'text/javascript;charset=utf-8','.css':'text/css;charset=utf-8','.html':'text/html;charset=utf-8','.jpg':'image/jpeg','.svg':'image/svg+xml'}
async function collect(dir){
 for(const item of await readdir(dir,{withFileTypes:true})){
  const path=join(dir,item.name)
  if(item.isDirectory()){await collect(path);continue}
  const ext=extname(path);if(!mime[ext])throw Error('Unsupported asset: '+path)
  const binary=ext==='.jpg',bytes=await readFile(path)
  let data=bytes.toString(binary?'base64':'utf8')
  if(ext==='.html')data=data.replace('<head>','<head><script>window.__CAMPUS_LIVE__=true</script>')
  files['/'+relative(client,path).split('\\').join('/')]=[mime[ext],data,binary]
 }
}
await collect(client)
const entry=(await readFile('worker/entry.mjs','utf8')).replace("import {handleTrial} from './trial.mjs'",'')
const trial=(await readFile('worker/trial.mjs','utf8')).replace('export async function handleTrial','async function handleTrial')
await mkdir('dist/server',{recursive:true});await mkdir('dist/.openai',{recursive:true})
await writeFile('dist/server/index.js','const publicAssets='+JSON.stringify(files)+';\n'+trial+'\n'+entry)
await copyFile('.openai/hosting.json','dist/.openai/hosting.json')
