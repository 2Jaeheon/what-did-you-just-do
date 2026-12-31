// 제타 채팅창(frame.pingpong.ai) 안에서 실행되며, 나머지 파일을 연결합니다.
const { SELECTORS } = CONFIG;
const deleted = new DeletedWords();
let isOn = false;
let shown = null; // 지금 화면에 보이는 지운 말 { words, since }
let isAttaching = false;
let pauseTimer;

const findInput = () => document.querySelector(SELECTORS.input);
const ui = createUI({ onToggle: toggle, onAgree: agree, onDismiss: dismiss });

function update() {
  const words = isOn ? deleted.best() : null;
  if (words !== (shown?.words ?? null)) shown = words && { words, since: Date.now() };
  ui.render({ isOn, words });
}

// ---- 켜고 끄기 ----
// 켰는지는 크롬에 저장합니다. 대화방을 옮기면 채팅창이 새로 열리지만 저장한 값을 다시 읽습니다.

async function toggle() {
  const { hasAgreed } = await chrome.storage.local.get('hasAgreed');
  if (!isOn && !hasAgreed) return ui.askToAgree();
  chrome.storage.local.set({ isOn: !isOn });
}

function agree() {
  chrome.storage.local.set({ hasAgreed: true, isOn: true });
}

function setOn(value) {
  isOn = value;
  clearTimeout(pauseTimer);
  const input = findInput();
  if (input) restoreInput(input);
  deleted.clear(input?.value); // 켜기 전에 지운 말은 찾지 않고, 끄면 찾은 말을 버립니다.
  update();
}

chrome.storage.local.get('isOn').then(({ isOn = false }) => setOn(isOn));
chrome.storage.onChanged.addListener(({ isOn }) => { if (isOn) setOn(Boolean(isOn.newValue)); });

function dismiss() {
  deleted.dismiss();
  update();
  ui.say('이번에는 안 보내요.');
}

// ---- 입력창 지켜보기 ----

window.addEventListener('input', (event) => {
  const input = event.target;
  if (!isOn || isAttaching || !input.matches?.(SELECTORS.input)) return;

  if (event.isTrusted) {
    // 유저가 직접 쓰거나 지운 경우
    deleted.input(input.value, event.inputType);
    clearTimeout(pauseTimer);
    pauseTimer = setTimeout(() => { deleted.finish({ isPaused: true }); update(); }, CONFIG.PAUSE_MS);
  } else if (restoreInput(input)) {
    // 전송에 실패해서 제타가 글을 되돌려 놓은 경우
    failToSend(input);
  } else if (!input.value) {
    // 전송해서 제타가 입력창을 비운 경우
    deleted.clear();
  } else {
    // 추천 답변처럼 제타가 글을 넣은 경우
    deleted.addNotTyped(input.value);
  }
  update();
}, true);

// 전송이 끝나기 전에 유저가 글을 고치면, 숨겨 둔 지문이 깨지지 않게 먼저 떼어 냅니다.
window.addEventListener('beforeinput', (event) => {
  if (event.isTrusted && event.target.hasAttribute?.(SENDING)) restoreInput(event.target);
}, true);

// ---- 보내기 ----

// 제타가 전송하기 직전에 지문을 붙입니다. 전송은 제타가 원래 하던 대로 합니다.
function beforeSend() {
  const input = findInput();
  const button = document.querySelector(SELECTORS.send);
  if (!isOn || !input?.value.trim() || !button || button.disabled) return;

  // 지우자마자 보내도 마지막에 지운 말까지 봅니다.
  deleted.finish({ isPaused: true });
  update();
  if (!shown) return;
  if (Date.now() - shown.since < CONFIG.MIN_SHOWN_MS) return ui.say('확인할 틈이 없어서 지운 말은 뺐어요.');
  const problem = reasonNotToAttach(input.value, shown.words);
  if (problem) return ui.say(problem);

  isAttaching = true;
  attachWords(input, shown.words);
  isAttaching = false;
  setTimeout(() => { if (restoreInput(input)) failToSend(input); }, CONFIG.SEND_CHECK_MS);
}

function failToSend(input) {
  deleted.clear(input.value);
  update();
  ui.say('보내지 못했어요. 지운 말은 뺐어요.');
}

window.addEventListener('keydown', (event) => {
  // 한글을 조합하는 중에 누른 Enter는 제타도 전송으로 보지 않습니다.
  const isSending = event.key === 'Enter' && !event.shiftKey && !event.isComposing && event.keyCode !== 229;
  if (isSending && event.target.matches?.(SELECTORS.input)) beforeSend();
}, true);

window.addEventListener('click', (event) => {
  if (event.target.closest?.(SELECTORS.send)) beforeSend();
}, true);

// ---- 화면이 바뀔 때 ----

let isScheduled = false;
function refresh() {
  if (isScheduled) return;
  isScheduled = true;
  requestAnimationFrame(() => {
    isScheduled = false;
    hideDirectives();
    ui.place(document.querySelector(SELECTORS.box));
  });
}

new MutationObserver(refresh).observe(document.body, { childList: true, subtree: true, characterData: true });
window.addEventListener('resize', refresh);
window.addEventListener('hashchange', () => setOn(isOn)); // 대화방이 바뀌면 보내지 않은 말을 버립니다.
refresh();
