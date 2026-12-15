import {readFileSync,readdirSync,lstatSync} from 'node:fs';
import {join,relative} from 'node:path';
import {createHash} from 'node:crypto';
const expected=JSON.parse(readFileSync('release-allowlist.json','utf8'));
const root='dist',actual={};
function walk(dir){for(const n of readdirSync(dir).sort()){const p=join(dir,n),s=lstatSync(p);if(s.isSymbolicLink())throw Error('Symlink in release: '+p);if(s.isDirectory())walk(p);else if(s.isFile())actual[relative(root,p)]=createHash('sha256').update(readFileSync(p)).digest('hex');else throw Error('Unsupported release entry: '+p)}}
walk(root);const expectedMap=Object.fromEntries(expected.files.map(x=>[x.path,x.sha256]));for(const p of new Set([...Object.keys(actual),...Object.keys(expectedMap)])){if(actual[p]!==expectedMap[p])throw Error('Release allowlist mismatch: '+p)}console.log('Exact release allowlist: '+Object.keys(actual).length+' PASS');
