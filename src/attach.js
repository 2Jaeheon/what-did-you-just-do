// 지운 말을 지문으로 바꿔 메시지에 붙이고, 내 말풍선에서는 가립니다.
if (typeof require !== 'undefined') globalThis.CONFIG = require('./config.js').CONFIG;

const [DIRECTIVE_START, DIRECTIVE_END] = CONFIG.TEMPLATE.replace(/^\*|\*$/g, '').split('{말}');
// 지문의 첫 문장입니다. 뒤 문장을 고쳐도 예전에 보낸 지문까지 찾아서 가릴 수 있습니다.
const DIRECTIVE_MARK = DIRECTIVE_END.slice(0, DIRECTIVE_END.indexOf('.') + 1);
const HIDDEN = 'data-wdyjd-hidden'; // 말풍선에서 가린 지문에 붙이는 표시
const SENDING = 'data-wdyjd-sending'; // 전송되는 동안 입력창에 붙이는 표시

const isDirective = (text) => text.startsWith(DIRECTIVE_START) && text.includes(DIRECTIVE_MARK);
const addDirective = (text, words) => `${text.trimEnd()} *${DIRECTIVE_START}${words}${DIRECTIVE_END}*`;

// 붙인 지문만 떼어 냅니다. 지문이 없으면 글을 그대로 돌려줍니다.
function removeDirective(text) {
  const last = `${DIRECTIVE_END}*`;
  const end = text.lastIndexOf(last);
  const start = text.lastIndexOf(` *${DIRECTIVE_START}`, end);
  return end < 0 || start < 0 ? text : text.slice(0, start) + text.slice(end + last.length);
}

// 지문을 붙일 수 없으면 유저에게 알려 줄 이유를 돌려줍니다. 붙일 수 있으면 null입니다.
function reasonNotToAttach(text, words) {
  if (addDirective(text, words).length > CONFIG.MAX_MESSAGE) return '글이 길어서 지운 말은 뺐어요.';
  // 별표를 닫지 않은 글에 붙이면 제타가 지문을 나누지 못해서 지운 말이 말풍선에 보입니다.
  if (text.split('*').length % 2 === 0) return '별표(*)가 닫히지 않아서 지운 말은 뺐어요.';
  return null;
}

// 입력창의 글을 바꾸고 제타에 알립니다. input 이벤트가 없으면 제타는 바뀐 글을 모릅니다.
function setInputText(input, text) {
  input.value = text;
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

function attachWords(input, words) {
  input.setAttribute(SENDING, ''); // 전송되는 짧은 순간에 지문이 보이지 않게 합니다.
  setInputText(input, addDirective(input.value, words));
}

// 전송에 실패하면 지문이 입력창에 남습니다. 유저가 쓴 글만 남기고, 떼어 냈는지 알려 줍니다.
function restoreInput(input) {
  input.removeAttribute(SENDING);
  const text = removeDirective(input.value);
  if (text === input.value) return false;
  setInputText(input, text);
  return true;
}

// 제타는 별표로 감싼 글을 말풍선 안에서 따로 나뉜 칸에 그립니다. 그 칸만 찾아 가립니다.
function hideDirectives() {
  // 제타가 같은 칸에 다른 글을 그렸으면 가리기를 풉니다.
  for (const element of document.querySelectorAll(`[${HIDDEN}]`)) {
    if (!isDirective(element.textContent.trim())) element.removeAttribute(HIDDEN);
  }

  for (const list of document.querySelectorAll(CONFIG.SELECTORS.messages)) {
    const walker = document.createTreeWalker(list, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const element = walker.currentNode.parentElement;
      if (isDirective(element.textContent.trim())) element.setAttribute(HIDDEN, '');
    }
  }
}

if (typeof module !== 'undefined') module.exports = { addDirective, isDirective, reasonNotToAttach, removeDirective };
