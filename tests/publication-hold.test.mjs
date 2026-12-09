import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,existsSync,cpSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname,resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
const source=process.env.HPA_TEST_SOURCE||resolve(dirname(fileURLToPath(import.meta.url)),'..');
const repo=process.env.HPA_TEST_RUNTIME||source;
const held='lask-hold-regression';
const live='keep-existing-live';
function fixture(){
 const d=mkdtempSync(join(tmpdir(),'hpa-publication-'));
 for(const p of ['content/yazilar','public/yazi','_hazine/veri_beyni/HP_SEMANTIC_DATA_INTELLIGENCE','src/js','dist/yazi'])mkdirSync(join(d,p),{recursive:true});
 cpSync(join(source,'scripts'),join(d,'scripts'),{recursive:true});symlinkSync(join(repo,'node_modules'),join(d,'node_modules'));
 const w=(p,t)=>writeFileSync(join(d,p),t);
 w('src/js/article-viz.js','export const fixture = true;');w('src/js/gsap-micro.js','globalThis.fixture = true;');
 w('index.html','<main><!-- HPA_LATEST_START --><!-- HPA_LATEST_END --></main>');
 w('content/yazilar/'+held+'.md','---\ntitle: "LASK hold fixture"\nslug: '+held+'\ndate: 2026-12-09\nstatus: review\npublication_authorized: false\n---\n\nFixture only.\n');
 w('content/yazilar/'+live+'.md','---\ntitle: "Existing approved baseline"\nslug: '+live+'\ndate: 2026-12-08\n---\n\nBaseline unaffected.\n');
 return {d,w};
}
function run(d,file){return spawnSync(process.execPath,[file],{cwd:d,encoding:'utf-8',env:process.env});}
test('held source never generates public article or home card; unflagged baseline remains',()=>{
 const {d}=fixture(),r=run(d,'scripts/build-yazi.mjs');assert.equal(r.status,0,r.stderr);
 assert.equal(existsSync(join(d,'public/yazi/'+held+'.html')),false,'held article HTML generated');
 assert.doesNotMatch(readFileSync(join(d,'index.html'),'utf-8'),new RegExp(held));
 assert.equal(existsSync(join(d,'public/yazi/'+live+'.html')),true);
});
test('search generation omits held content including a same-slug copy',()=>{
 const {d,w}=fixture();w('content/yazilar/alternate-copy.md','---\ntitle: "Duplicate with no marker"\nslug: '+held+'\ndate: 2026-12-09\n---\n\nFixture only.\n');
 const r=run(d,'scripts/build-search-index.mjs');assert.equal(r.status,0,r.stderr);const idx=readFileSync(join(d,'public/search-index.json'),'utf-8');
 assert.doesNotMatch(idx,new RegExp(held));assert.doesNotMatch(idx,/alternate-copy/);assert.match(idx,new RegExp(live));
});
test('stale public generated article must block instead of being copied or silently deleted',()=>{
 const {d,w}=fixture();w('public/yazi/'+held+'.html','historic stray');
 const r=run(d,'scripts/build-yazi.mjs');assert.notEqual(r.status,0);assert.match(r.stderr,/HELD_ARTICLE_STALE_OUTPUT/);
 assert.equal(readFileSync(join(d,'public/yazi/'+held+'.html'),'utf-8'),'historic stray');
});
test('post-build inspection blocks RSS, sitemap, search, homepage and directly hosted routes individually',()=>{
 for(const [file,value] of [['feed.xml','<link>/yazi/'+held+'.html</link>'],['sitemap.xml','<loc>https://example.test/yazi/'+held+'/</loc>'],['search-index.json','[{"slug":"'+held+'"}]'],['index.html','<a href="/yazi/'+held+'.html">link</a>'],['yazi/'+held+'.html','stray copy']]){
  const {d,w}=fixture();w('dist/'+file,value);
  const r=run(d,'scripts/verify-publication-hold.mjs');assert.notEqual(r.status,0);assert.match(r.stderr,/HELD_ARTICLE_IN_DIST/);
 }
 const {d,w}=fixture();w('dist/index.html','<a href="/yazi/'+live+'.html">safe card</a>');
 const ok=run(d,'scripts/verify-publication-hold.mjs');assert.equal(ok.status,0,ok.stderr);
});
