
// Legacy science directives, retained without running their text as HTML.
// Ordinary prose uses the existing compiler/security path unchanged.
const esc = value => String(value).replace(/[&<>"']/g, ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch]);
const labels = { thesis:'Tez', method:'Yöntem', counter:'Karşı kanıt', sources:'Kaynaklar ve yöntem' };
const marker=/^:::(thesis|method|counter|sources)(?:[ \t]+(.+))?[ \t]*$/;
const foot=/^:::footnote[ \t]+([0-9]{1,6})\|(.+)$/;
const fence=/^[ \t]{0,3}([~]{3,}|\x60{3,})/;
const split=/\r?\n/;
const clean=x=>x.trim();
function block(type, heading, lines) {
  const label=labels[type];
  const body=lines.map(clean).filter(Boolean);
  if (type === 'sources') {
    return '<section class="blk-sources" aria-label="'+label+'"><strong>'+label+'</strong><ol>'+
      body.map(x=>'<li>'+esc(x.replace(/^[-•*]\s*/,'').trim())+'</li>').join('')+'</ol></section>';
  }
  const title=type==='method' && heading ? label+' · '+heading : label;
  const text=(type!=='method' && heading ? [heading,...body] : body).filter(Boolean);
  return '<section class="blk-'+type+'" aria-label="'+esc(title)+'"><strong>'+esc(title)+'</strong>'+
    text.map(x=>'<p>'+esc(x)+'</p>').join('')+'</section>';
}
export function renderWithLegacyEvidence(markdown, renderProse) {
  if (!/^:::(thesis|method|counter|sources|footnote)\b/m.test(markdown)) return renderProse(markdown);
  const lines=markdown.split(split);
  const parts=[], notes=new Map(), refs=new Map();
  let prose=[], codeFence=null;
  const flush=()=>{if(prose.length){parts.push(renderProse(prose.join('\n')));prose=[];}};
  for(let i=0;i<lines.length;i++){
    const line=lines[i], matchFence=line.match(fence);
    if (matchFence) {
      const run=matchFence[1];
      if (!codeFence) codeFence=run;
      else if (run[0]===codeFence[0] && run.length>=codeFence.length && !line.slice(matchFence[0].length).trim()) codeFence=null;
      prose.push(line);
      continue;
    }
    if(codeFence){prose.push(line);continue;}
    const note=line.match(foot);
    if(note){
      const id=String(Number(note[1]));
      if(!notes.has(id))notes.set(id,note[2].trim());
      else if(notes.get(id)!==note[2].trim()){prose.push(line);continue;}
      flush();
      const ref=(refs.get(id)||0)+1;refs.set(id,ref);
      parts.push('<sup id="hpa-fnref-'+id+'-'+ref+'"><a href="#hpa-fn-'+id+'">['+id+']</a></sup>');
      continue;
    }
    const m=line.match(marker);
    if(!m){prose.push(line);continue;}
    const type=m[1], heading=m[2]?.trim()||'';
    let end=i+1;
    while(end<lines.length && lines[end].trim()!==':::' && !marker.test(lines[end]) && !fence.test(lines[end]) && !foot.test(lines[end]))end++;
    if(lines[end]?.trim()===':::'){
      flush();parts.push(block(type,heading,lines.slice(i+1,end)));i=end;continue;
    }
    if((type==='thesis'||type==='counter') && heading){
      flush();parts.push(block(type,heading,[]));continue;
    }
    prose.push(line);
  }
  flush();
  if(notes.size)parts.push('<section aria-label="Dipnotlar"><strong>Dipnotlar</strong><ol>'+
    [...notes].map(([id,text])=>'<li id="hpa-fn-'+id+'">'+esc(text)+' <a href="#hpa-fnref-'+id+'-1" aria-label="Dipnot '+id+' referansına dön">↩</a></li>').join('')+'</ol></section>');
  return parts.join('\n');
}
