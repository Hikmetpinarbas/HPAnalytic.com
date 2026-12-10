import assert from 'node:assert/strict';
const endpoint = process.env.HPA_CDP_URL || 'http://127.0.0.1:9333';
const targets = await fetch(endpoint + '/json/list').then(response => response.json());
const tab = targets.find(target => target.type === 'page');
assert.ok(tab, 'Chromium needs an open page for the browser regression');
const socket = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  socket.addEventListener('open', resolve, { once: true });
  socket.addEventListener('error', reject, { once: true });
});
let id = 0;
const pending = new Map();
socket.addEventListener('message', ({ data }) => {
  const result = JSON.parse(data);
  if (pending.has(result.id)) {
    pending.get(result.id)(result);
    pending.delete(result.id);
  }
});
async function cdp(method, params = {}) {
  const key = ++id;
  const reply = new Promise(resolve => pending.set(key, resolve));
  socket.send(JSON.stringify({ id: key, method, params }));
  const response = await reply;
  if (response.error) throw Error(JSON.stringify(response.error));
  return response.result;
}
async function evaluate(expression) {
  const response = await cdp('Runtime.evaluate', {expression, returnByValue:true});
  if (response.exceptionDetails) throw Error(response.exceptionDetails.text + ' ' + response.exceptionDetails.exception?.description);
  return response.result.value;
}
async function waitFor(expression) {
  for (let i=0; i<100; i++) {
    if (await evaluate(expression)) return;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw Error('Timed out: ' + expression);
}
async function click(selector) {
  await waitFor(`(() => {
    const element = document.querySelector(${JSON.stringify(selector)});
    if (!element) return false;
    const r = element.getBoundingClientRect();
    return r.width && r.height && element.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
  })()`);
  const point = await evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)});
    el.scrollIntoView({block:'nearest'}); const r = el.getBoundingClientRect();
    return {x:r.x+r.width/2,y:r.y+r.height/2}; })()`);
  if (await evaluate('matchMedia("(pointer:coarse)").matches')) {
    await cdp('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
    await cdp('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  } else {
    for (const type of ['mousePressed','mouseReleased'])
      await cdp('Input.dispatchMouseEvent',{type, ...point, button:'left',clickCount:1});
  }
}
const base = process.env.HPA_BROWSER_URL || 'http://127.0.0.1:4206';
async function key(key, code, codeNumber) {
  for (const type of ['keyDown','keyUp']) {
    await cdp('Input.dispatchKeyEvent',{type,key,code,windowsVirtualKeyCode:codeNumber});
  }
}
async function activate(selector) {
  await evaluate(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({block:'center',behavior:'instant'})`);
  await click(selector);
}
const homeReady = "document.querySelector('#header')?.dataset.mastheadState && (!document.getElementById('preloader') || document.getElementById('preloader').style.display === 'none')";
try {
  await cdp('Page.enable');
  await cdp('Network.enable');
  await cdp('Network.setBlockedURLs',{urls:['https://*']});
  for (const width of [1440,390]) {
    const mobile = width === 390;
    const height = mobile ? 844 : 900;
    await cdp('Emulation.setDeviceMetricsOverride',{width,height,mobile,deviceScaleFactor:1,screenWidth:width,screenHeight:height});
    await cdp('Emulation.setTouchEmulationEnabled',{enabled:mobile});
    await cdp('Page.navigate',{url:base+'/?width='+width});
    await waitFor(homeReady);
    if (mobile) await cdp('Emulation.setPageScaleFactor',{pageScaleFactor:1});
    assert.equal(await evaluate("document.querySelectorAll('.nav-actions .index-btn').length"),1);
    await click('#index-btn');
    await waitFor("document.getElementById('site-menu').open");
    assert.equal(await evaluate("document.activeElement.getAttribute('aria-label')"),'Menüyü kapat');
    await click('#site-menu details:nth-of-type(2) summary');
    assert.ok(await evaluate("document.querySelector('#site-menu details:nth-of-type(2)').open"));
    await key('Escape','Escape',27);
    await waitFor("!document.getElementById('site-menu').open && document.activeElement.id === 'index-btn'");
    await click('#cmd-open');
    await waitFor("document.activeElement.id === 'cmd-input'");
    await cdp('Input.insertText',{text:'Data Lab'});
    await waitFor("document.querySelectorAll('#cmd-list .cmd-item').length === 1");
    await key('Escape','Escape',27);
    await waitFor("!document.getElementById('cmd-overlay').open");
    await activate('.editorial-marquee .hpa-ticker-toggle');
    await waitFor("document.querySelector('.editorial-marquee .hpa-ticker-toggle').getAttribute('aria-pressed') === 'true'");
    assert.equal(await evaluate("getComputedStyle(document.getElementById('editorial-marquee-track')).animationPlayState"),'paused');
    await cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    await waitFor("getComputedStyle(document.getElementById('editorial-marquee-track')).animationName === 'none'");
    await cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
    if (mobile) {
      await activate('.journal-controls button[data-dir="1"]');
      await waitFor("document.getElementById('explore-latest').scrollLeft > 10");
      assert.ok(await evaluate("document.documentElement.scrollWidth <= innerWidth + 1"));
    } else {
      await evaluate("document.querySelector('#explore-latest .explore-card').scrollIntoView({block:'center',behavior:'instant'}); document.querySelector('#explore-latest .explore-card').focus({preventScroll:true})");
      await waitFor("getComputedStyle(document.querySelector('#explore-latest .explore-card'),'::after').opacity === '1'");
      await evaluate("document.activeElement.blur()");
      const point = await evaluate(`(() => {
        const r = document.querySelector('#explore-latest .explore-card').getBoundingClientRect();
        return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
      })()`);
      await cdp('Input.dispatchMouseEvent',{type:'mouseMoved', ...point});
      await waitFor("getComputedStyle(document.querySelector('#explore-latest .explore-card'),'::after').opacity === '1'");
    }
    await cdp('Page.navigate',{url:base+'/lab.html'});
    await waitFor("document.querySelector('#shotmap-container.active svg')");
    if (mobile) {
      await click('#mobile-burger');
      await waitFor("document.getElementById('site-menu').open");
      await key('Escape','Escape',27);
      await waitFor("!document.getElementById('site-menu').open");
    }
    await evaluate("document.querySelector('.lab-tab[aria-selected=true]').focus()");
    await key('ArrowRight','ArrowRight',39);
    await waitFor("document.querySelector('[aria-controls=passnet-container]').getAttribute('aria-selected') === 'true' && document.querySelector('#passnet-container svg')");
    assert.ok(await evaluate("document.getElementById('shotmap-container').hidden"));
    await activate('.lab-back');
    await waitFor("location.pathname === '/'");
    console.log(`${width}px: menu/submenu, keyboard search, ticker pause/reduced motion, ${mobile?'carousel controls':'card focus'}, Data Lab keyboard tabs and return passed.`);
  }
} finally {
  socket.close();
}
