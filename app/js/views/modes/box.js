// 박스 나열하기: 섞인 조각을 본문 순서대로 누른다.
import { h, clear } from '../../dom.js';
import { shuffleBoxes } from '../../quiz.js';
import { sameText } from '../../grade.js';

const PASS_MS = 600;
const FAIL_MS = 1200; // 도전 실패 안내를 보여 주는 시간.

export function mount(root, { verse, after, onPass, onMistake, onFail }) {
  const done = h('p', { class: 'verse-done' });
  const ghost = h('span', { class: 'ghost', 'aria-hidden': 'true' });
  const placedText = h('span', { class: 'live' });
  const placed = h('p', { class: 'verse-text box-placed stack' }, ghost, placedText);
  const status = h('p', { class: 'status', 'aria-live': 'assertive' });
  const bank = h('div', { class: 'bank' });
  root.append(done, placed, status, bank);

  let lineIndex = 0;
  let position = 0;
  let locked = false;

  function count() {
    const line = verse.lines[lineIndex];
    const lineNote = verse.lines.length > 1 ? `${lineIndex + 1}/${verse.lines.length}번째 줄 · ` : '';
    status.textContent = `${lineNote}${position}/${line.length}`;
    status.className = 'status';
  }

  function drawPlaced() {
    const line = verse.lines[lineIndex];
    // 숨긴 본문 한 줄이 높이를 미리 잡는다. 채울 때마다 아래 박스가 밀리지 않게 한다.
    ghost.textContent = line.join(' ');
    clear(placedText);
    for (let i = 0; i < position; i++) {
      placedText.append(h('span', { class: 'chunk placed' }, line[i]), ' ');
    }
    if (position < line.length) {
      placedText.append(h('span', { class: 'chunk slot active', 'aria-label': '다음 조각 자리' }, ' '));
    }
  }

  function startLine() {
    const line = verse.lines[lineIndex];
    position = 0;
    locked = false;
    done.textContent = verse.lines.slice(0, lineIndex).map((l) => l.join(' ')).join(' ');
    done.hidden = lineIndex === 0;
    clear(bank);
    for (const chunk of shuffleBoxes(line)) {
      bank.append(h('button', { class: 'box', type: 'button', onClick: (e) => tap(chunk, e.currentTarget) }, chunk));
    }
    drawPlaced();
    count();
  }

  function tap(chunk, button) {
    if (locked || button.classList.contains('used')) return;
    const line = verse.lines[lineIndex];
    const expected = line[position];
    for (const other of bank.children) other.classList.remove('wrong');

    // 글자로 판정한다: 같은 글자의 박스는 어느 것을 눌러도 정답이다.
    if (sameText(chunk, expected)) {
      button.classList.add('used');
      button.disabled = true;
      position += 1;
      drawPlaced();
      count();
      if (position < line.length) return;

      locked = true;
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

    // 문제는 그대로 둔다. 방금 잘못 고른 박스만 빨갛게 표시하고, 다음에 누를 때 표시를 지운다.
    const failed = onMistake();
    void button.offsetWidth; // 같은 박스를 또 눌러도 흔들림이 다시 보이게 한다.
    button.classList.add('wrong');
    status.className = 'status bad';
    if (failed) {
      locked = true;
      status.textContent = '이 절에서 3번 틀려 도전이 끝났습니다';
      after(FAIL_MS, onFail);
      return;
    }
    status.textContent = `틀렸습니다 · ${position}/${line.length}`;
  }

  startLine();
}
