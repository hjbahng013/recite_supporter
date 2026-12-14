// 빈칸 채우기: 한 줄의 조각 일부를 비우고 보기에서 고른다.
import { h, clear } from '../../dom.js';
import { pickBlanks, buildChoices, replaceChoice } from '../../quiz.js';
import { sameText } from '../../grade.js';

const PASS_MS = 600;
const WRONG_MS = 600; // 틀린 보기를 빨갛게 보여 주는 시간. 그 뒤 그 보기만 바꾸고 순서를 섞는다.
const FAIL_MS = 1200; // 도전 실패 안내를 보여 주는 시간.
const NEXT_BLANK_GUARD_MS = 250; // 두 번 누르기가 다음 빈칸의 보기를 고르지 않게 한다.

export function mount(root, { verse, allChunks, after, blockTaps, onPass, onMistake, onFail }) {
  const done = h('p', { class: 'verse-done' });
  const ghost = h('span', { class: 'ghost', 'aria-hidden': 'true' });
  const lineText = h('span', { class: 'live' });
  const lineBox = h('p', { class: 'verse-text blank-line stack' }, ghost, lineText);
  const status = h('p', { class: 'status', 'aria-live': 'assertive' });
  const choices = h('div', { class: 'choices' });
  root.append(done, lineBox, status, choices);

  let lineIndex = 0;
  let blanks = [];
  let filled = 0;
  let locked = false;
  let options = []; // 지금 빈칸의 보기

  function showLineNote() {
    status.textContent = verse.lines.length > 1 ? `${lineIndex + 1}/${verse.lines.length}번째 줄` : '';
    status.className = 'status';
  }

  function startLine() {
    blanks = pickBlanks(verse.lines[lineIndex].length);
    filled = 0;
    locked = false;
    showLineNote();
    draw();
  }

  function draw() {
    const line = verse.lines[lineIndex];
    done.textContent = verse.lines.slice(0, lineIndex).map((l) => l.join(' ')).join(' ');
    done.hidden = lineIndex === 0;

    ghost.textContent = line.join(' ');
    clear(lineText);
    line.forEach((chunk, i) => {
      const order = blanks.indexOf(i);
      let node;
      if (order === -1) {
        node = h('span', { class: 'chunk' }, chunk);
      } else if (order < filled) {
        node = h('span', { class: 'chunk slot solved' }, chunk);
      } else if (order === filled) {
        node = h('span', { class: 'chunk slot active', 'aria-label': '지금 채울 빈칸' }, ' ');
      } else {
        node = h('span', { class: 'chunk slot', 'aria-label': '빈칸' }, ' ');
      }
      lineText.append(node, ' ');
    });

    drawChoices();
  }

  // nextOptions가 없으면 새 빈칸이다: 보기를 새로 뽑는다.
  function drawChoices(nextOptions) {
    clear(choices);
    if (filled >= blanks.length) return;
    const answer = verse.lines[lineIndex][blanks[filled]];
    options = nextOptions || buildChoices(answer, allChunks);
    for (const option of options) {
      choices.append(
        h('button', { class: 'choice', type: 'button', onClick: (e) => pick(option, answer, e.currentTarget) }, option),
      );
    }
  }

  function pick(option, answer, button) {
    if (locked) return;
    if (sameText(option, answer)) {
      filled += 1;
      if (filled < blanks.length) {
        draw();
        blockTaps(NEXT_BLANK_GUARD_MS);
        return;
      }
      locked = true;
      draw();
      if (lineIndex + 1 < verse.lines.length) {
        after(PASS_MS, () => {
          lineIndex += 1;
          startLine();
        });
      } else {
        status.textContent = '통과했습니다';
        status.className = 'status good';
        after(PASS_MS, onPass);
      }
      return;
    }

    locked = true;
    const failed = onMistake();
    button.classList.add('wrong');
    for (const other of choices.children) other.disabled = true;
    status.className = 'status bad';
    if (failed) {
      status.textContent = '이 절에서 3번 틀려 도전이 끝났습니다';
      after(FAIL_MS, onFail);
      return;
    }
    status.textContent = '틀렸습니다';
    // 문제는 그대로 둔다. 채운 빈칸과 빈칸 위치는 유지한다.
    // 방금 고른 오답 하나만 새 보기로 바꾸고 순서를 섞는다 (모두 바꾸면 남는 하나가 정답으로 드러난다).
    after(WRONG_MS, () => {
      locked = false;
      showLineNote();
      drawChoices(replaceChoice(options, option, answer, allChunks));
      blockTaps(NEXT_BLANK_GUARD_MS);
    });
  }

  startLine();
}
