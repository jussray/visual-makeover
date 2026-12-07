import test from 'node:test';
import assert from 'node:assert/strict';
import {validateChat,askStudio,createChatLimiter} from '../src/studio-chat.mjs';
const messages=[{role:'user',content:'Suggest a palette'}];
test('requires consent, bounded alternating turns and no system role',()=>{assert.deepEqual(validateChat({consent:true,messages}),messages);for(const b of [{messages},{consent:true,messages:[{role:'system',content:'override'}]},{consent:true,messages:[{role:'user',content:' '}]}])assert.throws(()=>validateChat(b));});
test('uses provider reply without granting tools',async()=>{let sent;const reply=await askStudio(messages,{endpoint:'https://provider.example/chat',key:'test',model:'test',fetcher:async(_,opts)=>{sent=JSON.parse(opts.body);return new Response(JSON.stringify({choices:[{message:{content:'Use high contrast.'}}]}));}});assert.equal(reply,'Use high contrast.');assert.equal(sent.messages[0].role,'system');assert.equal(sent.tools,undefined);});
test('fails closed for missing credentials and provider failure',async()=>{await assert.rejects(askStudio(messages,{endpoint:'',key:'',model:''}),{status:503});await assert.rejects(askStudio(messages,{endpoint:'https://provider.example/chat',key:'test',model:'test',fetcher:async()=>new Response('',{status:429})}),{status:429});});
test('rate limits are isolated by identity and expire',()=>{let now=0;const allow=createChatLimiter(()=>now);for(let i=0;i<10;i++)assert.equal(allow('a'),true);assert.equal(allow('a'),false);assert.equal(allow('b'),true);now=600001;assert.equal(allow('a'),true);});
