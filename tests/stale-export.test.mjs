import test from 'node:test';
import assert from 'node:assert/strict';

test('new target with failed inspection cannot export an old proposal under new authority', async () => {
  const elements = new Map();
  let downloads=0, failed=false, grantId=0;
  const element = (selector) => {
    if (!elements.has(selector)) {
      const listeners={};
      elements.set(selector,{listeners, value:'', disabled:false, textContent:'', innerHTML:'',
        classList:{add(){},remove(){}},addEventListener(event,fn){listeners[event]=fn;},showModal(){},close(){}});
    }
    return elements.get(selector);
  };
  const saved = {document:globalThis.document, fetch:globalThis.fetch, alert:globalThis.alert, setTimeout:globalThis.setTimeout};
  globalThis.document={querySelector:element,querySelectorAll:()=>[{value:'scrape:public'}],createElement:()=>({click(){downloads++;}})};
  globalThis.alert=()=>{};
  globalThis.fetch=async (path,opts)=>{
    const body=opts?.body?JSON.parse(opts.body):{};
    let data={};
    if(path==='/api/auth/session') data={token:'s'};
    if(path==='/api/browser/grants') data={token:'g',grant:{id:String(++grantId),origin:new URL(body.targetUrl).origin,scopes:['scrape:public'],providers:[],expiresAt:Date.now()+100000}};
    if(path==='/api/scrape') { if(failed)return {ok:false,status:502,json:async()=>({error:'test scrape failure'})};data={signals:{url:body.url}}; }
    if(path==='/api/analyze')data={plan:{summary:'prior valid proposal', direction:'layout',recommendations:[]}};
    if(path==='/api/handoff/promptos')data={artifact:{executionAuthorized:false}};
    return {ok:true,status:200,json:async()=>data};
  };
  const click=async selector=>element(selector).listeners.click({preventDefault(){}});
  try {
    element('#url').value='https://example.com/a';
    await import('../public/app.js');
    // Avoid a real production-duration timer in this mock-only test.
    globalThis.setTimeout=()=>0;
    await click('#acceptGrant');
    await click('#startBtn');
    assert.equal(element('#exportBtn').disabled,false);
    await click('#exportBtn');
    assert.equal(downloads,1);
    element('#url').value='https://example.com/b';
    element('#url').listeners.input();
    assert.equal(element('#exportBtn').disabled,true);
    await click('#acceptGrant');
    failed=true;
    await click('#startBtn');
    assert.equal(element('#exportBtn').disabled,true);
    assert.match(element('#analysisState').textContent,/stale/);
    assert.match(element('#result').innerHTML,/prior valid proposal/);
    await click('#exportBtn');
    assert.equal(downloads,1);
  } finally {Object.assign(globalThis,saved);}
});
