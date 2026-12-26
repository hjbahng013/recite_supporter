// 도전 화면: 세 모드가 함께 쓰는 틀. 진행, 실수, 시간, 포기, 저장을 맡는다.
import { h, clear } from '../dom.js';
import { newRun, toRecord, addMistake, passVerse, MAX_VERSE_MISTAKES } from '../record.js';
import { MODE_INFO, verseLabel, localDate } from '../labels.js';
import * as blank from './modes/blank.js';
import * as box from './modes/box.js';
import * as typing from './modes/typing.js';

const MODE_VIEWS = { blank, box, typing };
const TICK_MS = 1000;
const MAX_TICK_MS = 2000; // 폰이 잠들었다 깨어난 시간은 세지 않는다.
const VERSE_GUARD_MS = 300; // 새 절이 그려진 직후의 누르기는 버린다.

export function render(root, ctx, { mode }) {
  const verses = ctx.text.verses;
  const total = verses.length;
  const run = ctx.store.getRun(mode, total) || newRun(mode);
  let ended = false;
  let outcome = null; // 끝난 도전의 결과. 기록은 끝난 즉시 저장하고, 결과 화면은 나중에 열 수 있다.
  let timers = [];

  const progressText = h('span', { class: 'bar-title' });
  const progressFill = h('span', { class: 'progress-fill' });
  const mistakeText = h('span', { class: 'stat' });
  const verseMistakeText = h('span', { class: 'stat-verse' });
  const label = h('h1', { class: 'verse-label' });
  const stage = h('div', { class: 'stage' });
  const dialogHost = h('div');

  root.append(
    h('section', { class: 'screen run' },
      h('header', { class: 'bar' },
        h('span', { class: 'bar-mode' }, MODE_INFO[mode].name),
        progressText,
        h('button', { class: 'bar-btn danger', type: 'button', onClick: askGiveUp }, '포기'),
      ),
      h('div', { class: 'progress', role: 'presentation' }, progressFill),
      h('div', { class: 'run-head' }, label, h('div', { class: 'run-stats' }, mistakeText, verseMistakeText)),
      stage,
      dialogHost,
    ),
  );

  // ----- 시간 -----
  let lastTick = performance.now();
  function addElapsed() {
    const now = performance.now();
    if (document.visibilityState === 'visible') {
      run.elapsedMs = Math.round(run.elapsedMs + Math.min(now - lastTick, MAX_TICK_MS));
    }
    lastTick = now;
  }
  const ticker = setInterval(addElapsed, TICK_MS);
  function onVisibility() {
    if (document.visibilityState === 'hidden') {
      addElapsed();
      save();
    } else {
      lastTick = performance.now();
    }
  }
  function onPageHide() {
    save();
  }
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', onPageHide);

  function save() {
    if (!ended && !outcome) ctx.store.saveRun(run);
  }

  // ----- 모드가 쓰는 도우미 -----
  function after(ms, fn) {
    const id = setTimeout(() => {
      timers = timers.filter((t) => t !== id);
      if (!ended) fn();
    }, ms);
    timers.push(id);
  }
  function clearTimers() {
    timers.forEach(clearTimeout);
    timers = [];
  }

  function updateHead() {
    progressText.textContent = `${run.index + 1}/${total}절`;
    progressFill.style.width = `${(run.index / total) * 100}%`;
    label.textContent = verseLabel(ctx.text.title, verses[run.index].number);
    updateMistakes();
  }

  function updateMistakes() {
    mistakeText.textContent = `실수 ${run.mistakes}`;
    verseMistakeText.textContent = `이 절 ${run.verseMistakes}/${MAX_VERSE_MISTAKES}`;
    // 한 번만 더 틀리면 도전이 끝난다.
    verseMistakeText.classList.toggle('last', run.verseMistakes === MAX_VERSE_MISTAKES - 1);
  }

  function mountVerse() {
    clearTimers();
    clear(stage);
    updateHead();
    ctx.blockTaps(VERSE_GUARD_MS);
    MODE_VIEWS[mode].mount(stage, {
      verse: verses[run.index],
      allChunks: ctx.chunks,
      after,
      blockTaps: ctx.blockTaps,
      keyboard: ctx.env.platform === 'other', // PC. 전체 암송에서 엔터키로 확인한다.
      // 같은 절에서 3번 틀리면 true를 돌려준다: 도전이 실패로 끝났다. 모드는 onFail로 결과 화면을 연다.
      onMistake() {
        const failed = addMistake(run);
        updateMistakes();
        mistakeText.classList.remove('bump');
        void mistakeText.offsetWidth;
        mistakeText.classList.add('bump');
        // 실패는 바로 확정한다. 결과 화면을 열기 전에 앱을 닫아도 기회가 다시 생기지 않는다.
        if (failed) settle('failed');
        else save();
        return failed;
      },
      onFail: showResult,
      onPass() {
        addElapsed();
        passVerse(run);
        if (run.index >= total) {
          finish('finished');
        } else {
          save();
          mountVerse();
          window.scrollTo(0, 0);
        }
      },
    });
  }

  // reason: 'finished'(완주) | 'gaveup'(포기) | 'failed'(같은 절에서 3번 실수)
  function settle(reason) {
    addElapsed();
    const record = toRecord(run, total, localDate(new Date()));
    const previous = ctx.store.getBest(mode);
    const isBest = ctx.store.saveBestIfBetter(mode, record);
    ctx.store.clearRun(mode);
    const failedAt = reason === 'failed' ? verseLabel(ctx.text.title, verses[run.index].number) : '';
    outcome = { mode, record, isBest, reason, previous, failedAt };
  }

  function showResult() {
    if (ended || !outcome) return;
    ended = true;
    ctx.go('result', outcome);
  }

  function finish(reason) {
    settle(reason);
    showResult();
  }

  // ----- 포기 -----
  function askGiveUp() {
    if (outcome) return showResult(); // 이미 끝난 도전이다.
    if (dialogHost.firstChild) return;
    // 아이폰은 입력 칸에 커서가 남아 있으면 키보드가 창을 가린다.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    // 뒤로가기를 누르면 창만 닫힌다.
    const close = ctx.openLayer(() => clear(dialogHost));
    dialogHost.append(
      h('div', { class: 'overlay', onClick: (e) => e.target === e.currentTarget && close() },
        h('div', { class: 'dialog', role: 'alertdialog', 'aria-modal': 'true', 'aria-labelledby': 'giveup-title' },
          h('h2', { id: 'giveup-title', class: 'dialog-title' }, '도전을 끝낼까요?'),
          h('p', { class: 'muted' },
            run.index > 0
              ? `지금까지 통과한 ${run.index}절이 기록으로 남습니다.`
              : '아직 통과한 절이 없어 기록이 남지 않습니다.'),
          h('div', { class: 'dialog-actions' },
            h('button', { class: 'btn', type: 'button', onClick: close }, '계속하기'),
            h('button', { class: 'btn danger', type: 'button', onClick: () => finish('gaveup') }, '포기하기'),
          ),
        ),
      ),
    );
  }

  mountVerse();
  save();

  return () => {
    // 뒤로가기로 나가면 도전은 중단 상태로 남는다. 방금까지 쓴 시간을 저장한다.
    if (!ended && !outcome) {
      addElapsed();
      save();
    }
    ended = true;
    clearTimers();
    clearInterval(ticker);
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('pagehide', onPageHide);
  };
}
