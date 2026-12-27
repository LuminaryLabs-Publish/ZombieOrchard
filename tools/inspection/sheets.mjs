import {readFileSync,mkdirSync,existsSync,writeFileSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {angles} from './gate.mjs'
const [src,out,renderer,groups='.',quality='full']=process.argv.slice(2)
const {families}=JSON.parse(readFileSync('src/orchard/brief.json'))
mkdirSync(out,{recursive:true})
for(const family of Object.values(families))for(const [key,[,,,count]] of Object.entries(family)){
 if(!new RegExp(groups).test(key))continue
 const stem=out+'/'+key+(quality==='full'?'':'-'+quality)
 const names=Array.from({length:count},(_,j)=>key+j+(quality==='full'?'':'-'+quality))
 const paths=names.flatMap(name=>Object.keys(angles).map(k=>src+'/'+name+'-'+k+'.png'))
 if(!paths.every(p=>existsSync(p)))continue
 const cols=2, rows=Math.ceil(count/cols)
 const r=spawnSync(renderer,['64',cols,rows],{input:paths.join('\n'),maxBuffer:32*1024*1024})
 if(r.status!==0)throw Error('Invalid sheet '+key+' '+r.status)
 const magick=spawnSync('convert',['ppm:-','-quality','87',stem+'.webp'],{input:r.stdout})
 if(magick.status!==0)throw Error(String(magick.stderr))
 console.log(key,count)
}
