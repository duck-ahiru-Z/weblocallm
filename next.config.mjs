import {mkdirSync,copyFileSync} from 'node:fs'
mkdirSync('public',{recursive:true})
copyFileSync('node_modules/@wllama/wllama/esm/wasm/wllama.wasm','public/wllama.wasm')
export default {output:'export',trailingSlash:true,experimental:{cpus:2}}
