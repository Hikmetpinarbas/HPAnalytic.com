import {readFileSync,writeFileSync,renameSync,rmSync,existsSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {evaluateDirectory,parseArticle,sha256} from './publication-gate.mjs';

// Subject to the same production decisions as build-yazi, never a second allowlist.
export function buildSearchIndex(root='.',output=join(root,'public/search-index.json')){
 const {decisions}=evaluateDirectory(root,{mode:'production'});
 const rows=[];
 for(const d of decisions.filter(d=>d.publish)){
  const raw=readFileSync(join(root,'content/yazilar',d.file),'utf8');
  if(sha256(raw)!==d.sha256)throw new Error('SEARCH_SOURCE_CHANGED:'+d.slug);
  const {meta,body}=parseArticle(raw);
  if(/^true$/i.test(meta.noindex||'') || /(?:^|[\s,])noindex(?:$|[\s,])/i.test(meta.robots||''))continue;
  const excerpt=body.split('\n').map(s=>s.trim()).find(l=>l.length>40 && !/^[#<!]/.test(l))||'';
  rows.push({title:meta.title?.trim()||d.slug,slug:d.slug,url:'/yazi/'+d.slug+'.html',excerpt:excerpt.replace(/[*_`]/g,'').slice(0,160)});
 }
 rows.sort((a,b)=>a.slug.localeCompare(b.slug,'en'));
 const temp=output+'.'+randomUUID()+'.tmp';
 try{writeFileSync(temp,JSON.stringify(rows,null,2)+'\n',{flag:'wx'});renameSync(temp,output);}
 finally{if(existsSync(temp))rmSync(temp);}
 return rows;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const root=resolve(process.argv[2]||'.');
 console.log(JSON.stringify({indexed:buildSearchIndex(root,process.argv[3]||join(root,'public/search-index.json')).length,mode:'production'}));
}

