const test = require('node:test');
const assert = require('node:assert/strict');
const { addDirective, isDirective, reasonNotToAttach, removeDirective } = require('../src/attach.js');

test('지문을 붙였다가 떼면 원래 글이 된다', () => {
  for (const text of ['뭐 해?', '*웃는다* 뭐 해?', '첫 줄\n둘째 줄']) {
    const sent = addDirective(text, '보고 싶었어');
    assert.ok(sent.startsWith(`${text} *`) && sent.includes('"보고 싶었어"'));
    assert.equal(removeDirective(sent), text);
  }
  assert.equal(removeDirective('뭐 해?'), '뭐 해?');
});

test('붙인 지문만 지문으로 본다', () => {
  assert.ok(isDirective(addDirective('', '보고 싶었어').trim().replaceAll('*', '')));
  assert.ok(!isDirective('"안녕"이라고 말했다.'));
});

test('붙일 수 없으면 이유를 알려 준다', () => {
  assert.equal(reasonNotToAttach('*웃는다* 뭐 해?', '보고 싶었어'), null);
  assert.match(reasonNotToAttach('*웃는다 뭐 해?', '보고 싶었어'), /별표/);
  assert.match(reasonNotToAttach('가'.repeat(4950), '보고 싶었어'), /길어서/);
});
