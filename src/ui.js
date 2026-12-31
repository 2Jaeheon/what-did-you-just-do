// 토글, 첫 안내, 삼킨 말 표시를 그립니다. 무엇을 보여 줄지는 main.js가 정합니다.
function createUI({ onToggle, onAgree, onDismiss }) {
  const root = document.createElement('div');
  root.className = 'wdyjd';
  root.innerHTML = `
    <div class="wdyjd-card" data-part="notice" role="dialog" aria-labelledby="wdyjd-title" hidden>
      <strong id="wdyjd-title">지운 말이 캐릭터에게 전달돼요</strong>
      <p>썼다가 지운 말이 다음 메시지와 함께 제타로 전송되고 대화 기록에 남아요. 비밀이나 개인정보를 지웠다면 그 말도 전송될 수 있어요. 보내기 전에 ✕를 눌러 뺄 수 있어요.</p>
      <div class="wdyjd-actions">
        <button type="button" data-part="later">나중에</button>
        <button type="button" data-part="agree" class="wdyjd-primary">동의하고 켜기</button>
      </div>
    </div>
    <div class="wdyjd-bar">
      <button type="button" data-part="toggle" class="wdyjd-toggle" role="switch"><i></i>지운 말 눈치채기</button>
      <div class="wdyjd-chip" data-part="chip" hidden>
        <span data-part="words"></span>
        <button type="button" data-part="dismiss" aria-label="지운 말 빼기">✕</button>
      </div>
      <span class="wdyjd-status" data-part="status" role="status"></span>
    </div>`;
  const part = Object.fromEntries([...root.querySelectorAll('[data-part]')].map((element) => [element.dataset.part, element]));
  let statusTimer;

  // 버튼을 눌러도 입력창에서 쓰던 자리를 잃지 않게 합니다.
  root.addEventListener('mousedown', (event) => event.preventDefault());
  part.toggle.addEventListener('click', onToggle);
  part.agree.addEventListener('click', () => { part.notice.hidden = true; onAgree(); });
  part.later.addEventListener('click', () => { part.notice.hidden = true; });
  part.dismiss.addEventListener('click', onDismiss);
  document.body.append(root);

  return {
    askToAgree: () => { part.notice.hidden = false; },

    render({ isOn, words }) {
      part.toggle.setAttribute('aria-checked', String(isOn));
      part.chip.hidden = !words;
      part.words.textContent = words ? `👁 삼킨 말: ${words}` : '';
      part.words.title = words ?? '';
      if (words) part.status.textContent = '';
    },

    say(message) {
      clearTimeout(statusTimer);
      part.status.textContent = message;
      statusTimer = setTimeout(() => { part.status.textContent = ''; }, 3000);
    },

    // 제타 입력창 바로 위에 놓습니다. 입력창이 없으면 숨깁니다.
    place(box) {
      const rect = box?.getBoundingClientRect();
      root.hidden = !rect?.width;
      if (root.hidden) return;
      root.style.left = `${rect.left}px`;
      root.style.width = `${rect.width}px`;
      root.style.bottom = `${window.innerHeight - rect.top + 6}px`;
    },
  };
}
