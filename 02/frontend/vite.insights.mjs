import {fileURLToPath} from 'node:url'
import {defineConfig} from 'vite'
import vue from '@vitejs/plugin-vue'
const relative=(path)=>fileURLToPath(new URL(path,import.meta.url))
export default defineConfig({
 plugins:[vue()],publicDir:false,
 build:{
  outDir:relative('../logistics/static/insights/'),emptyOutDir:true,
  lib:{entry:relative('./staff-insights/native-entry.js'),formats:['es'],fileName:()=> 'insights.js',cssFileName:'insights'},
  cssCodeSplit:false
 },
 define:{'process.env.NODE_ENV':JSON.stringify('production')}
})
