// Existing build-yazi directive grammar, with inert text fields and explicit
// registration of compiler-owned HTML. Only this module can emit block nodes.

const PRIVATE_SCENES = Object.freeze({
  'aek-gs': [
    '/__review/shot-anatomy/aek-gs/00_SHOT_ANATOMY.html',
    'Shot Anatomy sahnesini oynat',
    'Aynı maçın kaynak şutları. Sahne olayları canlandırır; topun fiziksel yörüngesini yeniden kurmaz.',
  ],
  'lask-fb': [
    '/__review/shot-anatomy/lask-fb/00_SHOT_ANATOMY.html',
    'Shot Anatomy sahnesini oynat',
    'Aynı maçın kaynak şutları. Sahne olayları canlandırır; topun fiziksel yörüngesini yeniden kurmaz.',
  ],
  'eyup-gs': [
    '/__review/isobar-editorial-026/eyupspor-gs-sanatsal-atlas.html',
    'İzobar Atlası · Zamanda ve sahada incele',
    'Devre ve dakika filtreleriyle aynı 32 olayı inceleyin. Kinetik katman veri anlatımıdır; top veya oyuncu tracking’i değildir.',
  ],
});

// The normal build-yazi caller omits context. Only a private review renderer
// may pass its own output route; Markdown cannot enable this context.
export function processBlocks(md, block, esc, usable, {privateReviewRoute} = {}) {
  const t = x => esc(x.trim());
  const stat=/^:::stat[ \t]+([^|\n]+)\|([^|\n]+)\|([^\n]+)$/;
  const renderStat = ([,v,l,s]) => '<div class="blk-stat-item"><div class="bs-val">'+t(v)+'</div><div class="bs-label">'+t(l)+'</div><div class="bs-sub">'+t(s)+'</div></div>';
  // Keep fenced examples inert and do not process directives across fences.
  const transform=part=>{
    let out=part.replace(/^:::stats[ \t]*\n([\s\S]*?)\n:::[ \t]*$/gm,(all,body)=>{
      const rows=body.split('\n').filter(l=>l.trim()).map(l=>l.match(stat));
      return rows.length&&rows.every(Boolean)?block('<div class="blk-stat">'+rows.map(renderStat).join('')+'</div>'):all;
    });
    out=out.replace(/^:::stat[ \t]+([^|\n]+)\|([^|\n]+)\|([^\n]+)$/gm,(...m)=>block(renderStat(m)));
    out=out.replace(/^:::quote\n([\s\S]*?)\n:::[ \t]*$/gm,(_,body)=>{
      const lines=body.split('\n'), i=lines.findIndex(l=>/^(?:—|--)/.test(l));
      return block('<blockquote class="blk-quote">'+t(i<0?body:lines.slice(0,i).join('\n'))+
       (i<0?'':'<cite>— '+t(lines.slice(i).join(' ').replace(/^[—-]+\s*/,''))+'</cite>')+'</blockquote>');
    });
    out=out.replace(/^:::(note|warn)[ \t]+([^\n]+)\n([\s\S]*?)\n:::[ \t]*$/gm,(_,kind,title,body)=>
      block('<div class="blk-callout'+(kind==='warn'?' warn':'')+'"><div class="bc-title">'+t(title)+'</div><div class="bc-body">'+t(body)+'</div></div>'));
    out=out.replace(/^:::chart[ \t]+([^|\n]+)\|([^|\n]+)\|([^\n]+)\n([\s\S]*?)\n:::[ \t]*$/gm,(_,type,title,note,body)=>
      block('<div class="blk-chart"><div class="bc-head"><span class="bc-type">'+t(type)+'</span><span class="bc-title">'+t(title)+'</span></div><div class="bc-body">'+t(body)+'</div><div class="bc-note">'+t(note)+'</div></div>'));
    out=out.replace(/^:::visual[ \t]*\[([a-z0-9-]+)\][ \t]*\|([^|\n]+)\|([^\n]+)\n:::[ \t]*$/gmi,(_,type,title,note)=>
      block('<figure class="blk-visual" data-visual="'+type+'"><figcaption class="bv-title">'+t(title)+'</figcaption><div class="bv-body" data-visual-body="'+type+'"></div><div class="bv-note">'+t(note)+'</div></figure>'));
    out=out.replace(/^:::image[ \t]+([^|\n]+)\|([^|\n]+)\|([^\n]+)(?:\n:::[ \t]*$)?/gm,(m,src,alt,cap)=>
      usable(src.trim())?block('<figure class="blk-image"><img src="'+t(src)+'" alt="'+t(alt)+'" loading="lazy"><figcaption>'+t(cap)+'</figcaption></figure>'):m);
    out=out.replace(/^:::review-scene[ \t]+([a-z0-9-]+)[ \t]*\n:::[ \t]*$/gm,(_,key)=>{
      if (!Object.hasOwn(PRIVATE_SCENES,key) || privateReviewRoute!==`/__review/articles/${key}.html`) return '';
      const [src,title,note]=PRIVATE_SCENES[key];
      return block('<details class="editorial-motion"><summary>'+esc(title)+'</summary><p class="motion-note">'+esc(note)+'</p>'+
        '<iframe title="'+esc(title)+'" src="'+esc(src)+'" data-scene="'+esc(src)+
        '" loading="lazy"></iframe></details>');
    });
    return out.replace(/^:::compare[ \t]+([^|\n]+)\|([^|\n]+)\|([^|\n]+)\|([^|\n]+)\|([^\n]+)(?:\n:::[ \t]*$)?/gm,(_,la,va,lb,vb,cap)=>
      block('<div class="blk-compare"><div class="c-col is-left"><div class="c-label">'+t(la)+'</div><div class="c-val">'+t(va)+'</div></div><div class="c-vs">vs</div><div class="c-col is-right"><div class="c-label">'+t(lb)+'</div><div class="c-val">'+t(vb)+'</div></div><div class="c-caption">'+t(cap)+'</div></div>'));
  };
  const lines=md.match(/[^\n]*\n|[^\n]+$/g) || [];
  const chunks=[];
  let prose='', fence=null;
  const flush=()=>{if(prose){chunks.push(transform(prose));prose='';}};
  for(const line of lines) {
    const match=/^ {0,3}(`{3,}|~{3,})([^\n]*)/.exec(line);
    if(fence) {
      chunks.push(line);
      if(match && match[1][0]===fence[0] && match[1].length>=fence.length && !match[2].trim()) fence=null;
    } else if(match) {flush();fence=match[1];chunks.push(line);}
    else prose+=line;
  }
  flush();return chunks.join('');
}

