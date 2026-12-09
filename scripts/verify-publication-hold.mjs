import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { heldSlugs, assertNoHeldRoutes } from './publication-hold.mjs';
const dist=resolve(process.argv[2]||'dist'), held=heldSlugs(resolve('content/yazilar'));
if(!existsSync(dist)||!statSync(dist).isDirectory())throw new Error('DIST_REQUIRED_FOR_PUBLICATION_HOLD_CHECK');
assertNoHeldRoutes(dist,held,'HELD_ARTICLE_IN_DIST');
for(const rel of ['index.html','search-index.json','feed.xml','rss.xml','sitemap.xml']){
 const p=resolve(dist,rel);
 if(!existsSync(p))continue;
 const raw=readFileSync(p,'utf-8');
 for(const slug of held)if(new RegExp('(^|[^a-z0-9-])'+slug+'(?=$|[^a-z0-9-])','i').test(raw)){
  throw new Error('HELD_ARTICLE_IN_DIST: '+rel+' references '+slug);
 }
}
console.log('Publication HOLD audit passed: '+held.size+' restricted slug(s).');
