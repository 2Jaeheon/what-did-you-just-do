// 실행: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const { DeletedWords } = require('../src/detect.js');

// 두벌식 키보드처럼 자음과 모음을 하나씩 넣습니다. "볼"은 ㅂ, 보, 볼 순서로 들어갑니다.
function strokes(char) {
  if (!/[가-힣]/.test(char)) return [char];
  const jamo = char.normalize('NFD');
  const first = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'[jamo.charCodeAt(0) - 0x1100];
  return [first, jamo.slice(0, 2).normalize('NFC'), ...(jamo.length > 2 ? [char] : [])];
}

function keyboard() {
  const words = new DeletedWords();
  let text = '';
  const set = (next, type) => { text = next; words.input(text, type); };
  return {
    words,
    type(more) {
      for (const char of more) {
        const base = text;
        for (const stroke of strokes(char)) set(base + stroke, 'insertCompositionText');
      }
      return this;
    },
    back(count) { for (let i = 0; i < count; i++) set(text.slice(0, -1), 'deleteContentBackward'); return this; },
    clear() { set('', 'deleteContentBackward'); return this; },
    overwrite(next) { for (const stroke of strokes(next[0])) set(stroke, 'insertCompositionText'); return this.type(next.slice(1)); },
    paste(more) { set(text + more, 'insertFromPaste'); return this; },
    cut() { set('', 'deleteByCut'); return this; },
    best() { words.finish({ isPaused: true }); return words.best(); },
  };
}

const rewrite = (first, second) => keyboard().type(first).clear().type(second).best();

test('지운 말을 찾는다', () => {
  for (const [first, second] of [
    ['보고 싶었어', '뭐 해?'],
    ['오늘 면접 떨어졌어', '나 이제 집 가'],
    ['바보야', '그래, 알겠어'],
    ['오늘 회사 최종 면접 떨어졌어', '오늘 회사 최종 면접 봤어'],
    ['나 너 진짜 좋아해', '나 너 진짜 싫어해'],
    ['나 울었어', '나 먹었어'],
    ['보고 싶었어', '보고 싶은 영화 있어'],
  ]) assert.equal(rewrite(first, second), first, `${first} | ${second}`);
});

test('한 글자씩 지워도, 모두 고른 채로 새로 써도 찾는다', () => {
  assert.equal(keyboard().type('보고 싶었어').back(6).type('뭐 해?').best(), '보고 싶었어');
  assert.equal(keyboard().type('보고 싶었어').overwrite('뭐 해?').best(), '보고 싶었어');
});

test('일부만 지우면 낱말 전체를 찾는다', () => {
  assert.equal(keyboard().type('배고프다 사실 면접 떨어졌어').back(9).type('그래').best(), '사실 면접 떨어졌어');
});

test('오타를 고쳤거나 거의 같은 말은 뺀다', () => {
  for (const [first, second] of [
    ['보고 시퍼', '보고 싶어'],
    ['면접 떨어졋어', '면접 떨어졌어'],
    ['면접 떨어졌어', '면접 떨어졌다'],
    ['면접 떨어졌어', '나 오늘 면접 떨어졌어'],
    ['오늘 넘 힘들어', '오늘 너무 힘들어'],
    ['보고 싶었어', '보고 싶'],
  ]) assert.equal(rewrite(first, second), null, `${first} | ${second}`);
});

test('글자는 비슷해도 뜻이 반대면 찾는다', () => {
  assert.equal(rewrite('안 괜찮아', '괜찮아'), '안 괜찮아');
  assert.equal(rewrite('안녕 뭐 하니', '안뇽 뭐 하니'), null); // "안녕"의 "안"은 부정이 아닙니다.
  assert.equal(rewrite('안녕하세여', '안녕하세요'), null);
  assert.equal(rewrite('좋아해', '안 좋아해'), '좋아해');
  assert.equal(rewrite('좋아해', '안좋아해'), '좋아해');
  assert.equal(rewrite('나 너 좋아해', '나 너 좋아하지 않아'), '나 너 좋아해');
  assert.equal(rewrite('보고 시퍼', '보고 싶어 근데 못 가'), null); // "못"이 다른 낱말에 붙었습니다.
});

test('짧거나 내용이 없는 말은 뺀다', () => {
  for (const first of ['음', '근데', '있잖아 그냥', 'ㅋㅋㅋㅋ', '졸려']) assert.equal(rewrite(first, '뭐 해?'), null, first);
});

test('직접 쓰지 않은 글과 잘라낸 글은 뺀다', () => {
  assert.equal(keyboard().paste('붙여넣은 긴 글입니다').clear().type('뭐 해?').best(), null);
  assert.equal(keyboard().type('보고 싶었어').cut().type('뭐 해?').best(), null);
});

test('여러 번 지우면 가장 긴 말을 고르고, 빼면 이번에는 보내지 않는다', () => {
  const keys = keyboard().type('바보야').clear().type('오늘 면접 떨어졌어').clear().type('뭐 해?');
  assert.equal(keys.best(), '오늘 면접 떨어졌어');
  keys.words.dismiss();
  assert.equal(keys.type(' 나 심심해').clear().best(), null);
  keys.words.clear();
  assert.equal(keys.type('보고 싶었어').clear().best(), '보고 싶었어');
});

test('지문이 깨지지 않게 별표와 따옴표를 없앤다', () => {
  assert.equal(rewrite('*나는 "정말" 보고 싶었다*', '뭐 해?'), '나는 정말 보고 싶었다');
});

test('오타를 고친 말까지 지우면 고친 말을 고른다', () => {
  const key = keyboard().type('떡볶이 머꼬 시퍼').clear().type('떡볶이 먹고 싶어').clear().type('도서관 갈래');
  assert.equal(key.words.best(), '떡볶이 먹고 싶어');
});

test('앞부분만 다시 쓰다 지워도 처음에 지운 긴 말을 고른다', () => {
  const key = keyboard().type('나 어제 면접 떨어졌어').clear().type('나 어제').clear().type('뭐 해');
  assert.equal(key.words.best(), '나 어제 면접 떨어졌어');
});
