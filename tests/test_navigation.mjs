import {test} from 'node:test';
import assert from 'node:assert/strict';
import {routeFor, hashFor} from '../web/static/navigation.js';

test('all legacy entry points resolve to a page in the new workbench', () => {
  for (const [path, kind] of [['/ai-workflow','ai'], ['/work','work'], ['/two-stage','two'], ['/abc','abc']]) {
    assert.deepEqual(routeFor(path, ''), {page:'dashboard', section:'tasks', kind});
    assert.equal(routeFor(path, '#settings').page, 'settings');
  }
  assert.equal(routeFor('/wechat2', '').page, 'accounts');
  assert.equal(routeFor('/accounts', '').page, 'accounts');
  assert.equal(routeFor('/', '#accounts').page, 'accounts');
});
test('task and conversation links survive refresh, hash changes and encoded IDs', () => {
  const id = 'ai:AIW-20261102-ABCD1234';
  assert.deepEqual(routeFor('/', hashFor('tasks', {task:id, kind:'ai'})), {page:'dashboard', section:'tasks', task:id, kind:'ai'});
  assert.equal(routeFor('/', hashFor('chat', {task:id})).task, id);
  assert.deepEqual(routeFor('/', '#tasks'), {page:'dashboard', section:'tasks', task:null, kind:'all'});
  for (const hash of ['#chat', '#chat?task=', '#chat?task=assistant']) {
    assert.deepEqual(routeFor('/', hash), {page:'dashboard', section:'tasks', kind:'all'});
  }
  assert.equal(routeFor('/', '#unknown').page, 'dashboard');
  assert.deepEqual(routeFor('/ai-workflow', '#message-preview'), {page:'dashboard', section:'tasks', kind:'ai'});
});
