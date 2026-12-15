/** Pure display mathematics. Does not infer physical ball movements. */
export function selectDisplayEdges(edges, visibleKeys, minimumObservedCandidateCount=1) {
  return edges.filter(edge => visibleKeys.has(edge.from) && visibleKeys.has(edge.to)
    && edge.weight >= minimumObservedCandidateCount);
}
function boxAt(id, x, baseline, width, font, anchor) {
  const left=anchor==='start' ? x : anchor==='end' ? x-width : x-width/2;
  return {id,x,y:baseline,anchor,left,right:left+width,top:baseline-font*.87,bottom:baseline+font*.2};
}
function overlap(a,b) {
  return Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))
       * Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));
}
export function planNodeLabels(nodes,{width=105,height=68,fontSize=2.2}={}) {
  const placed=[];
  const sorted=[...nodes].sort((a,b)=>b.r-a.r || String(a.id).localeCompare(String(b.id)));
  for (const n of sorted) {
    const label=String(n.name??'');
    const w=Math.max(fontSize,label.length*fontSize*.57);
    const r=n.r+.8;
    const p=fontSize*.4;
    const options=[
      [n.x+r,n.y+p,'start'],
      [n.x-r,n.y+p,'end'],
      [n.x,n.y-r,'middle'],
      [n.x,n.y+r+fontSize,'middle'],
      [n.x+r,n.y-r,'start'],
      [n.x-r,n.y-r,'end'],
      [n.x+r,n.y+r+fontSize,'start'],
      [n.x-r,n.y+r+fontSize,'end'],
      [n.x+r+4,n.y+p,'start'],
      [n.x-r-4,n.y+p,'end'],
      [n.x,n.y-r-4,'middle'],
      [n.x,n.y+r+fontSize+4,'middle']
    ];
    let best=null,bestScore=Infinity;
    for (let i=0;i<options.length;i++){
      const [x,y,anchor]=options[i];
      const box=boxAt(n.id,x,y,w,fontSize,anchor);
      const outX=Math.max(0,-7-box.left)+Math.max(0,box.right-(width+7));
      const outY=Math.max(0,-5-box.top)+Math.max(0,box.bottom-(height+5));
      const labelOver=placed.reduce((a,b)=>a+overlap(box,b),0);
      const circleOver=nodes.reduce((a,m)=>{
        if(m.id===n.id)return a;
        const nearestX=Math.max(box.left,Math.min(m.x,box.right));
        const nearestY=Math.max(box.top,Math.min(m.y,box.bottom));
        return a+(Math.hypot(nearestX-m.x,nearestY-m.y)<m.r+.2 ? 1:0);
      },0);
      const distance=Math.hypot(x-n.x,y-n.y);
      const score=labelOver*3000+circleOver*20+(outX+outY)*500+distance*.04+i*.001;
      if(score<bestScore) {bestScore=score;best=box;}
    }
    placed.push(best);
  }
  const byId=new Map(placed.map(x=>[x.id,x]));
  return nodes.map(n=>byId.get(n.id));
}
export function initialScrollOffset(scrollWidth, viewportWidth) {
  if (![scrollWidth, viewportWidth].every(Number.isFinite) || viewportWidth<=0) return 0;
  return Math.max(0, (scrollWidth-viewportWidth)/2);
}
