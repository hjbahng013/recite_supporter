// 전체 암송: 절 번호만 보고 본문 전체를 입력한다.
import { h, clear } from '../../dom.js';
import { verseText } from '../../text.js';
import { gradeTyping } from '../../grade.js';

const PASS_MS = 600;
const ENTER_GUARD_MS = 300; // 채점 직후의 엔터는 버린다 (한 번 누른 엔터가 새 버튼까지 누르지 않게).

// keyboard: PC처럼 실제 키보드를 쓰는 기기. 엔터키가 "확인"이 되고, 다음에 누를 곳에 커서를 둔다.
// 폰에서는 켜지 않는다. 화면 키보드의 엔터를 잘못 눌러 오답이 되는 일을 막는다.
export function mount(root, { verse, after, onPass, onMistake, onFail, blockTaps, keyboard }) {
  const answer = verseText(verse);

  // 엔터로 낼 수 있는 때는 "확인" 버튼을 누를 수 있는 때와 같다.
  function submit() {
    if (check.disabled || form.hidden || input.readOnly) return;
    grade();
  }

  const input = h('textarea', {
    // 한글을 조합하는 중의 엔터는 글자를 확정하는 엔터다. 여기서는 넘기고 아래 beforeinput에서 받는다.
    onKeydown: (event) => {
      if (!keyboard || event.key !== 'Enter' || event.isComposing || event.keyCode === 229) return;
      event.preventDefault();
      if (!event.repeat) submit();
    },
    // 줄바꿈이 들어가려는 순간. 조합 중에 누른 엔터도 여기로 온다.
    onBeforeinput: (event) => {
      if (!keyboard || event.inputType !== 'insertLineBreak') return;
      event.preventDefault();
      submit();
    },
    class: 'typing-input',
    rows: '6',
    placeholder: '이 절의 본문을 입력하세요',
    'aria-label': '본문 입력',
    autocomplete: 'off',
    autocorrect: 'off',
    autocapitalize: 'off',
    spellcheck: 'false',
    onInput: () => { check.disabled = input.value.trim() === ''; },
  });
  const check = h('button', { class: 'btn primary', type: 'button', disabled: true, onClick: grade }, '확인');
  const form = h('div', { class: 'typing-form' }, input, check);
  const feedback = h('div', { class: 'feedback', 'aria-live': 'assertive' });
  root.append(form, feedback);
  if (keyboard) input.focus();

  // 채점 뒤에 나오는 버튼. 키보드를 쓰는 기기에서는 엔터로 바로 누를 수 있게 커서를 둔다.
  function nextButton(label, onClick) {
    const button = h('button', { class: 'btn primary', type: 'button', onClick }, label);
    if (keyboard) {
      blockTaps(ENTER_GUARD_MS);
      queueMicrotask(() => button.focus());
    }
    return button;
  }

  function answerView(words) {
    return h('p', { class: 'verse-text answer' },
      words.flatMap((w) => [h('span', { class: w.ok ? 'word' : 'word miss' }, w.text), ' ']),
    );
  }

  function typedView(typedWords) {
    if (typedWords.length === 0) return h('p', { class: 'typed' }, '(입력 없음)');
    return h('p', { class: 'typed' },
      typedWords.flatMap((w) => [h('span', { class: w.ok ? 'word' : 'word extra' }, w.text), ' ']),
    );
  }

  function grade() {
    const { verdict, words, typed } = gradeTyping(input.value, answer);
    clear(feedback);

    if (verdict === 'correct') {
      input.readOnly = true;
      check.disabled = true;
      feedback.append(h('p', { class: 'status good' }, '정답입니다'));
      after(PASS_MS, onPass);
      return;
    }

    form.hidden = true;

    if (verdict === 'spacing') {
      feedback.append(
        h('p', { class: 'status good' }, '정답입니다'),
        h('p', { class: 'note' }, '띄어쓰기가 다른 곳이 있습니다. 실수로 세지 않습니다.'),
        h('p', { class: 'feedback-label' }, '본문'),
        answerView(words),
        h('p', { class: 'feedback-label' }, '내가 쓴 글'),
        h('p', { class: 'typed' }, input.value.trim()),
        nextButton('다음 절', onPass),
      );
      return;
    }

    // 오답일 때는 본문을 보여 주지 않는다. 내가 쓴 글에서 본문에 없는 어절만 표시한다.
    const failed = onMistake();
    const hasExtra = typed.some((w) => !w.ok);
    const hasMissing = words.some((w) => !w.ok);
    const notes = [];
    if (hasExtra) notes.push('표시한 부분은 본문에 없습니다.');
    if (hasMissing) notes.push('빠뜨렸거나 다르게 쓴 부분이 있습니다.');
    feedback.append(
      h('p', { class: 'status bad' }, failed ? '이 절에서 3번 틀려 도전이 끝났습니다' : '틀렸습니다'),
      h('p', { class: 'note' }, notes.join(' ')),
      h('p', { class: 'feedback-label' }, '내가 쓴 글'),
      typedView(typed),
      failed ? nextButton('결과 보기', onFail) : nextButton('다시 입력', retry),
    );
  }

  // 입력했던 글은 지우지 않는다. 틀린 곳만 고쳐서 다시 낼 수 있다.
  function retry() {
    clear(feedback);
    check.disabled = input.value.trim() === '';
    form.hidden = false;
    input.focus();
    const end = input.value.length;
    input.setSelectionRange(end, end);
  }
}
