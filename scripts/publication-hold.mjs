import {existsSync,readdirSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
const accepted=new Set(['approved','published','yayinda','yayında']);
const valid=/^[a-z0-9-]+$/;
export function frontmatter(raw){
 const match=raw.replace(/^\uFEFF/,'').match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
 const out=new Map();
 if(!match)return out;
 for(const line of match[1].split(/\r?\n/)){
  const colon=line.indexOf(':');if(colon<0)continue;
  const k=line.slice(0,colon).trim().toLowerCase();
  const v=line.slice(colon+1).trim().replace(/\s+#.*$/,'').replace(/^["']|["']$/g,'').trim();
  const prior=out.get(k)||[];out.set(k,[...prior,v]);
 }
 return out;
}
export function heldSlugs(source){
 const held=new Set();
 for(const file of readdirSync(source).filter(x=>x.endsWith('.md'))){
  const meta=frontmatter(readFileSync(resolve(source,file),'utf8'));
  const has=(k,p)=>((meta.get(k)||[]).some(v=>p(v.toLowerCase())));
  if(has('publication_authorized',v=>v==='false')||has('review_required',v=>v==='true')||
    has('draft',v=>['true','yes','evet'].includes(v))||
    ['status','durum'].some(k=>has(k,v=>v&&!accepted.has(v)))){
   for(const slug of [file.slice(0,-3),...(meta.get('slug')||[])])if(valid.test(slug))held.add(slug);
  }
 }
 return held;
}
export function routeCandidates(slug){
 return ['yazi/'+slug+'.html','yazi/'+slug,'yazi/'+slug+'/index.html','yazi/'+slug+'/index.htm'];
}
export function assertNoHeldRoutes(root,held,label){
 for(const slug of held)for(const rel of routeCandidates(slug))if(existsSync(resolve(root,rel))){
  throw new Error(label+': '+rel);
 }
}
