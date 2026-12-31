// 바꿀 수 있는 값은 모두 이 파일에 있습니다.
const CONFIG = {
  // 캐릭터에게 전달하는 지문. {말} 자리에 지운 말이 들어갑니다.
  TEMPLATE:
    '*속으로는 "{말}"라고 생각하지만 말하지 않는다. 상대는 그 마음을 알아채지만 모른 척한다. 이 속마음도, 알아챘다는 사실도 대사와 서술에 적지 않는다. 진심이면 평소처럼 굴면서 행동 하나로 챙겨 주고, 장난이면 방금 들은 말에만 짓궂게 받아친다.*',

  // 지운 말로 볼 최소 글자 수. 띄어쓰기, 문장부호, ㅋㅋ 같은 낱자는 세지 않습니다.
  MIN_LENGTH_WHOLE: 3, // 입력창을 모두 비웠을 때
  MIN_LENGTH_PART: 5, // 일부만 지웠을 때
  MAX_LENGTH: 200, // 이보다 길면 앞부분만 전달합니다.

  // 자음과 모음이 이 비율까지만 다르면 오타를 고친 말로 봅니다. (0~1)
  TYPO_RATIO: 0.35,

  // 이 낱말만 있으면 내용이 없는 말로 봅니다.
  FILLERS: ['사실', '근데', '있잖아', '있지', '아니', '그냥', '그게', '혹시', '저기', '음', '어', '아', '응', '야', '뭐', '그', '나', '너', '저', '그리고', '그래서', '그러니까', '잠깐만', '글쎄', '흠'],

  PAUSE_MS: 500, // 지우다가 이만큼 멈추면 다 지운 것으로 봅니다.
  MIN_SHOWN_MS: 600, // 화면에 이보다 짧게 보인 말은 보내지 않습니다.
  SEND_CHECK_MS: 1000, // 이 시간 안에 전송되지 않으면 붙인 지문을 떼어 냅니다.

  // 제타 화면에서 찾을 곳. 제타의 화면이 바뀌면 여기를 고칩니다.
  SELECTORS: {
    box: '[data-testid="composer-input-box"]',
    input: '[data-testid="composer-input-box"] textarea[name="message"]',
    send: '[data-testid="composer-input-box"] button[aria-label="Send"]',
    messages: '[role="log"]',
  },
  MAX_MESSAGE: 5000, // 제타 입력창의 최대 글자 수
};

if (typeof module !== 'undefined') module.exports = { CONFIG };
