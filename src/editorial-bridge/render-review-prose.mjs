import { Marked, Renderer } from 'marked';

const escape = x => String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const levels={DOĞRULANMIŞ:'confirmed',GÖZLENEN:'observed',TÜREV:'derived',HİPOTEZ:'hypothesis',MODEL:'model'};
const usable = value => {
  if (typeof value!=='string'||!value||/[\u0000-\u0020\u007f\\<>"']/.test(value)||value.startsWith('//')||/&(?:#|colon;)|%(?:0[0-9a-f]|1[0-9a-f]|3a|7f)/i.test(value)) return false;
  if (value.includes(':')&&!/^https?:\/\/[^/]/i.test(value)) return false;
  return true;
};

export function renderArticleProse(markdown, renderBlocks = (s)=>s) {
  const trusted=[];
  const renderer=new Renderer(); 
  const engine=new Marked().setOptions({renderer});
  const reserve=html=>'\n\n<!--hpa-compiled-'+(trusted.push(html)-1)+'-->\n\n';
  // Author-provided HTML cannot masquerade as an internal block.
  const safe=markdown.replace(/<!--\s*hpa-compiled-/gi,'&lt;!--hpa-compiled-');
  renderer.html=({text})=>{
    const hit=/^<!--hpa-compiled-(\d+)-->$/.exec(text.trim());
    return hit&&trusted[Number(hit[1])]!==undefined ? trusted[Number(hit[1])]+'\n' : escape(text);
  };
  const link=renderer.link, image=renderer.image, heading=renderer.heading;
  renderer.link=function(token) {return usable(token.href)?link.call(this,token):this.parser.parseInline(token.tokens);};
  renderer.image=function(token) {return usable(token.href)?image.call(this,token):escape(token.text);};
  const renderText=renderer.text;
  renderer.text=function(token) {
    const value=renderText.call(this,token);
    return token.tokens ? value : value.replace(/\[(DOĞRULANMIŞ|GÖZLENEN|TÜREV|HİPOTEZ|MODEL)\]/g,
      (_,k)=>'<span class="evidence-tag '+levels[k]+'">'+k+'</span>');
  };
  const src=renderBlocks(safe,reserve,escape,usable);
  const tokens=engine.lexer(src);
  const min=tokens.filter(x=>x.type==='heading'&&x.depth>=2).reduce((m,x)=>Math.min(m,x.depth),6);
  renderer.heading=function(token) {return heading.call(this,{...token,depth:Math.max(2,token.depth-(min<6?min-2:0))});};
  return engine.parser(tokens).replace(/<table>/g,'<div class="table-scroll"><table>').replace(/<\/table>/g,'</table></div>');
}

