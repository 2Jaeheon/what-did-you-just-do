// 유저가 썼다 지운 말을 찾습니다. 화면은 다루지 않습니다.
if (typeof require !== 'undefined') globalThis.CONFIG = require('./config.js').CONFIG;

const lettersOf = (text) => text.replace(/[^가-힣a-z0-9]/gi, '');
const wordsOf = (text) => text.split(/\s+/).map(lettersOf).filter(Boolean);
// 한글을 자음과 모음으로 풉니다. "보"를 "볼"로 쓰는 중인지, 지우는 중인지 구별할 때도 씁니다.
const toJamo = (text) => text.normalize('NFD');

// 앞뒤로 같은 부분을 빼고, before에서 사라진 자리를 찾습니다.
function findRemoved(before, after) {
  let start = 0;
  while (start < before.length && start < after.length && before[start] === after[start]) start++;
  let same = 0;
  while (same < before.length - start && same < after.length - start && before.at(-1 - same) === after.at(-1 - same)) same++;
  return { start, end: before.length - same };
}

// 낱말 중간부터 지웠으면 낱말 전체로 넓힙니다. "떨어졌어"에서 "졌어"만 지워도 "떨어졌어"로 봅니다.
function widenToWords(text, start, end) {
  while (start < end && /\s/.test(text[start])) start++;
  while (end > start && /\s/.test(text[end - 1])) end--;
  while (start > 0 && !/\s/.test(text[start - 1])) start--;
  while (end < text.length && !/\s/.test(text[end])) end++;
  return text.slice(start, end);
}

// piece를 text 안의 가장 비슷한 부분으로 바꾸려면 자음과 모음을 몇 개 고쳐야 하는지 셉니다.
function countEdits(piece, text) {
  const a = toJamo(lettersOf(piece));
  const b = toJamo(lettersOf(text));
  let row = Array(b.length + 1).fill(0); // 0으로 시작해서 text의 어느 자리부터든 비교할 수 있습니다.
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1), row[j] + 1, next[j - 1] + 1);
    }
    row = next;
  }
  return Math.min(...row);
}

// "안 괜찮아"를 "괜찮아"로 고치면 글자는 비슷해도 뜻이 반대입니다.
const isNegative = (text) => /(^|\s)(안(?!녕|아)|못)|않|없|싫/.test(text);

// 반대로 "좋아해"를 "안 좋아해"나 "좋아하지 않아"로 바꿨는지 봅니다. 앞뒤 낱말만 보므로 다른 문장의 "안"은 세지 않습니다.
function isNegatedIn(word, text) {
  const isLike = (other) => countEdits(word, other) <= toJamo(word).length * CONFIG.TYPO_RATIO;
  const words = wordsOf(text);
  return words.some((other, i) =>
    (/^(안|못)$/.test(words[i - 1]) && isLike(other)) ||
    (/^(안|못)/.test(other) && other.length > word.length && isLike(other.slice(1))) ||
    (/지$/.test(other) && /^(않|못)/.test(words[i + 1]) && isLike(other)));
}

// 지운 말이 지금 입력창에 이미 있거나, 오타를 고친 것인지 봅니다.
function isSame(words, current) {
  if (!lettersOf(current)) return false;
  if (toJamo(lettersOf(words)).startsWith(toJamo(lettersOf(current)))) return true; // 같은 말을 다시 쓰는 중
  if (isNegative(words) && !isNegative(current)) return false;
  if (!isNegative(words) && isNegatedIn(wordsOf(words).at(-1), current)) return false;
  const isClose = (piece, min) => countEdits(piece, current) <= Math.max(min, toJamo(piece).length * CONFIG.TYPO_RATIO);
  // 한국어는 마지막 낱말에서 뜻이 정해지므로 따로 한 번 더 봅니다. "면접 떨어졌어"와 "면접 봤어"는 다른 말입니다.
  return isClose(lettersOf(words), 0) && isClose(wordsOf(words).at(-1), 2);
}

// 입력창의 글이 바뀔 때마다 input()을 부르면, best()가 함께 보낼 지운 말 하나를 알려 줍니다.
class DeletedWords {
  constructor() {
    this.clear();
  }

  // 켜거나 끌 때, 메시지 하나를 보냈을 때 부릅니다.
  clear(text = '') {
    this.text = text;
    this.before = null; // 지우기 시작하기 직전의 글
    this.found = [];
    this.notTyped = []; // 붙여넣은 글처럼 유저가 직접 쓰지 않은 글
    this.isDismissed = false;
    if (lettersOf(text)) this.notTyped.push(lettersOf(text));
  }

  input(text, type = '') {
    if (type === 'deleteByCut' || type === 'deleteByDrag') {
      this.finish();
      this.text = text; // 다른 곳에 옮기려고 잘라낸 글은 지운 말이 아닙니다.
      return;
    }
    const { start, end } = findRemoved(this.text, text);
    const isErasing = toJamo(text).length < toJamo(this.text).length || end - start > 1;
    if (isErasing) this.before ??= this.text;
    else this.finish();

    if (type === 'insertFromPaste' || type === 'insertFromDrop') this.addNotTyped(text);
    this.text = text;
    if (!text) this.finish();
  }

  // 붙여넣기나 추천 답변처럼, 유저가 쓰지 않은 글이 들어왔을 때 부릅니다.
  addNotTyped(text) {
    const { start, end } = findRemoved(text, this.text);
    const added = lettersOf(text.slice(start, end));
    if (added) this.notTyped.push(added);
    this.text = text;
  }

  // 지우기가 끝났을 때, 사라진 말을 후보에 넣습니다.
  // 잠깐 멈춘 것이면(isPaused) 이어서 지울 수 있으므로 처음 글을 기억해 둡니다.
  finish({ isPaused = false } = {}) {
    if (this.before === null) return;
    const before = this.before;
    if (!isPaused) this.before = null;

    const { start, end } = findRemoved(before, this.text);
    // 지문이 깨지지 않게 별표, 따옴표, 줄바꿈을 없앱니다.
    const words = widenToWords(before, start, end).replace(/[*"“”\n]/g, ' ').replace(/\s+/g, ' ').trim();
    const isWhole = lettersOf(this.text).length <= 1; // 모두 고른 채로 새 글을 쓰면 첫 글자가 남아 있습니다.
    const minLength = isWhole ? CONFIG.MIN_LENGTH_WHOLE : CONFIG.MIN_LENGTH_PART;

    if (lettersOf(before.slice(start, end)).length < minLength) return;
    if (wordsOf(words).every((word) => CONFIG.FILLERS.includes(word))) return;
    if (this.notTyped.some((text) => lettersOf(words).includes(text) || text.includes(lettersOf(words)))) return;
    const short = words.slice(0, CONFIG.MAX_LENGTH);
    // 오타를 고친 말까지 지웠으면 고친 말만 남깁니다. 앞부분만 다시 쓰다 지운 짧은 말이 긴 말을 밀어내면 안 됩니다.
    this.found = this.found.filter((text) => !(isSame(text, short) && lettersOf(short).length >= lettersOf(text).length));
    this.found.push(short);
  }

  // 함께 보낼 말을 알려 줍니다. 여러 개면 가장 긴 말을 고르고, 없으면 null입니다.
  best(current = this.text) {
    if (this.isDismissed) return null;
    const words = this.found.filter((text) => !isSame(text, current));
    return words.sort((a, b) => lettersOf(b).length - lettersOf(a).length)[0] ?? null;
  }

  // 유저가 X를 눌렀을 때 부릅니다. 이번 메시지에는 아무 말도 붙이지 않습니다.
  dismiss() {
    this.isDismissed = true;
  }
}

if (typeof module !== 'undefined') module.exports = { DeletedWords, isSame };
