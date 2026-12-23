import test from 'node:test';
import assert from 'node:assert/strict';
import { captureBinding, matchesBinding } from '../public/result-binding.js';
const grant={id:'one',origin:'https://example.com',expiresAt:200};
test('exact successful target and grant are exportable until expiry',()=> {
 const binding=captureBinding('https://example.com/a', grant, 100);
 assert.equal(matchesBinding(binding,'https://example.com/a',grant,101),true);
 assert.equal(matchesBinding(binding,'https://example.com/a',grant,200),false);
});
test('same-origin different path or new grant cannot export previous result',()=> {
 const binding=captureBinding('https://example.com/a',grant,100);
 assert.equal(matchesBinding(binding,'https://example.com/b',grant,101),false);
 assert.equal(matchesBinding(binding,'https://example.com/a',{...grant,id:'two'},101),false);
 assert.equal(matchesBinding(null,'https://example.com/a',grant,101),false);
 assert.equal(captureBinding('https://wrong.com',grant,101),null);
});
